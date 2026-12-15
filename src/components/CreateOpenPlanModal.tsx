import React, { useState } from 'react';
import { Loader2, Users, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CATEGORY_LABELS,
  ENVIRONMENT_LABELS,
  TIME_LABELS,
  VIBE_LABELS,
  type EnvironmentType,
  type Plan,
  type PlanCategory,
  type TimeOfDay,
  type VibeType,
} from '../types/plan';
import { createOpenPlan } from '../firebase';

interface CreateOpenPlanModalProps {
  isOpen: boolean;
  seedPlan: Plan | null;
  currentUser: User | null;
  onClose: () => void;
  onCreated: () => void;
  onRequireSignIn: () => void;
}

export const CreateOpenPlanModal: React.FC<CreateOpenPlanModalProps> = ({
  isOpen,
  seedPlan,
  currentUser,
  onClose,
  onCreated,
  onRequireSignIn,
}) => {
  const [title, setTitle] = useState(seedPlan?.title || '');
  const [city, setCity] = useState(seedPlan?.city || 'Madrid');
  const [zone, setZone] = useState(seedPlan?.zone || 'Malasaña');
  const [category, setCategory] = useState<PlanCategory>(seedPlan?.category || 'rooftops');
  const [priceEur, setPriceEur] = useState<number>(seedPlan?.priceEur ?? 15);
  const [maxSpots, setMaxSpots] = useState<number>(6);
  const [scheduledDateLabel, setScheduledDateLabel] = useState('Este viernes · 20:00');
  const [meetupSpot, setMeetupSpot] = useState('Salida del metro / Plaza principal de la zona');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(seedPlan?.timeOfDay || 'sunset');
  const [vibe, setVibe] = useState<VibeType>(seedPlan?.vibe || 'social');
  const [environment, setEnvironment] = useState<EnvironmentType>(
    seedPlan?.environment || 'mixto'
  );
  const [description, setDescription] = useState(
    seedPlan?.description ||
      'Plan abierto para mayores de 18 años con ganas de conocer gente nueva de forma natural y sin presiones.'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (seedPlan) {
      setTitle(seedPlan.title);
      setCity(seedPlan.city);
      setZone(seedPlan.zone);
      setCategory(seedPlan.category);
      setPriceEur(seedPlan.priceEur);
      setTimeOfDay(seedPlan.timeOfDay);
      setVibe(seedPlan.vibe);
      setEnvironment(seedPlan.environment);
      setDescription(seedPlan.description);
    }
  }, [seedPlan]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    if (title.trim().length < 3 || description.trim().length < 10) {
      setError('Completa el título y una breve descripción del plan.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await createOpenPlan(currentUser, {
        title,
        category,
        zone,
        city,
        priceEur,
        priceLabel: priceEur === 0 ? 'Gratis' : `~${priceEur}€`,
        maxSpots,
        tempMinC: seedPlan?.tempMinC ?? 10,
        tempMaxC: seedPlan?.tempMaxC ?? 32,
        timeOfDay,
        durationLabel: seedPlan?.durationLabel || '2h 30m',
        vibe,
        environment,
        description,
        itinerary:
          seedPlan?.itinerary && seedPlan.itinerary.length > 0
            ? seedPlan.itinerary
            : [
                `${scheduledDateLabel} · Encuentro en ${meetupSpot}`,
                'Primera ronda y arranque del plan por la zona',
              ],
        meetupSpot,
        scheduledDateLabel,
        imageKey: category,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo publicar la quedada.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Crear quedada para gente nueva"
    >
      <div className="bg-white dark:bg-neutral-950 w-full sm:max-w-xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col">
        <div className="pt-2.5 sm:pt-4 px-5 pb-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between shrink-0">
          <div>
            <div className="w-10 h-1 bg-neutral-200 dark:bg-neutral-700 rounded-full mx-auto mb-2 sm:hidden" />
            <h2 className="font-display text-lg font-bold text-black dark:text-white inline-flex items-center gap-2">
              <Users className="w-5 h-5 text-black dark:text-white" />
              Abrir quedada (+18)
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Publica un plan en tu zona para que se apunte gente nueva
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[44px] min-h-[44px] rounded-xl text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Título del plan
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Vinos naturales & vinyl bar en Malasaña"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Ciudad
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Zona / Barrio
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Cuándo
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={scheduledDateLabel}
                onChange={(e) => setScheduledDateLabel(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Punto de encuentro
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={meetupSpot}
                onChange={(e) => setMeetupSpot(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PlanCategory)}
                className="w-full h-11 px-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs bg-white dark:bg-black text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              >
                {(Object.keys(CATEGORY_LABELS) as PlanCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Coste aprox (€)
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={priceEur}
                onChange={(e) => setPriceEur(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Plazas (2–20)
              </label>
              <input
                type="number"
                min={2}
                max={20}
                value={maxSpots}
                onChange={(e) => setMaxSpots(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Momento
              </label>
              <select
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
                className="w-full h-11 px-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs bg-white dark:bg-black text-black dark:text-white"
              >
                {(Object.keys(TIME_LABELS) as TimeOfDay[]).map((t) => (
                  <option key={t} value={t}>
                    {TIME_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Vibra
              </label>
              <select
                value={vibe}
                onChange={(e) => setVibe(e.target.value as VibeType)}
                className="w-full h-11 px-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs bg-white dark:bg-black text-black dark:text-white"
              >
                {(Object.keys(VIBE_LABELS) as VibeType[]).map((v) => (
                  <option key={v} value={v}>
                    {VIBE_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Entorno
              </label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as EnvironmentType)}
                className="w-full h-11 px-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs bg-white dark:bg-black text-black dark:text-white"
              >
                {(Object.keys(ENVIRONMENT_LABELS) as EnvironmentType[]).map((env) => (
                  <option key={env} value={env}>
                    {ENVIRONMENT_LABELS[env]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Descripción
            </label>
            <textarea
              rows={3}
              required
              maxLength={800}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Publicando quedada...
              </>
            ) : (
              'Publicar quedada (+18)'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
