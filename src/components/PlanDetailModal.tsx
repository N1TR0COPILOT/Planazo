import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Dices,
  MapPin,
  Share2,
  Thermometer,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CATEGORY_IMAGES,
  CATEGORY_LABELS,
  COMPANY_LABELS,
  ENVIRONMENT_LABELS,
  TIME_LABELS,
  VIBE_LABELS,
  type OpenPlan,
  type Plan,
} from '../types/plan';
import {
  closeOpenPlan,
  fetchOpenPlanAttendees,
  isUserJoinedOpenPlan,
  joinOpenPlan,
  leaveOpenPlan,
} from '../firebase';

interface PlanDetailModalProps {
  plan: Plan | null;
  openPlanMeta?: OpenPlan | null;
  isSaved: boolean;
  isDone?: boolean;
  currentUser: User | null;
  onClose: () => void;
  onToggleSave: (plan: Plan) => void;
  onToggleDone?: (planId: string) => void;
  onRerollSurprise?: () => void;
  onMakeOpenPlan: (plan: Plan) => void;
  onRequireSignIn: () => void;
}

export const PlanDetailModal: React.FC<PlanDetailModalProps> = ({
  plan,
  openPlanMeta,
  isSaved,
  isDone = false,
  currentUser,
  onClose,
  onToggleSave,
  onToggleDone,
  onRerollSurprise,
  onMakeOpenPlan,
  onRequireSignIn,
}) => {
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isJoined, setIsJoined] = useState(false);
  const [attendees, setAttendees] = useState<Array<{ uid: string; displayName: string }>>([]);
  const [busyAction, setBusyAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Interactive itinerary checklist + budget split simulator
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [splitPeople, setSplitPeople] = useState<number>(2);
  const [extraDrinkRound, setExtraDrinkRound] = useState(false);
  const [extraTaxi, setExtraTaxi] = useState(false);

  useEffect(() => {
    setImgError(false);
    setActionError(null);
    if (!plan) return;

    setSplitPeople(Math.max(1, Math.min(plan.maxGroup || 4, 2)));
    setExtraDrinkRound(false);
    setExtraTaxi(false);

    try {
      const saved = localStorage.getItem(`planazo_steps_${plan.id}`);
      setCheckedSteps(saved ? (JSON.parse(saved) as number[]) : []);
    } catch {
      setCheckedSteps([]);
    }

    if (!openPlanMeta || !currentUser) {
      setIsJoined(false);
      setAttendees([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const joined = await isUserJoinedOpenPlan(openPlanMeta.id, currentUser.uid);
        if (!cancelled) setIsJoined(joined);
        if (joined || openPlanMeta.creatorId === currentUser.uid) {
          const list = await fetchOpenPlanAttendees(openPlanMeta.id);
          if (!cancelled) setAttendees(list);
        }
      } catch {
        // Non-attendees only see count
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [plan, openPlanMeta, currentUser]);

  if (!plan) return null;

  const toggleStep = (idx: number) => {
    const next = checkedSteps.includes(idx)
      ? checkedSteps.filter((i) => i !== idx)
      : [...checkedSteps, idx];
    setCheckedSteps(next);
    try {
      localStorage.setItem(`planazo_steps_${plan.id}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const perPersonEstimated =
    plan.priceEur + (extraDrinkRound ? 8 : 0) + (extraTaxi ? Math.round(14 / splitPeople) : 0);
  const totalGroupEstimated = perPersonEstimated * splitPeople;

  const handleCopyShare = async () => {
    const shareText = `PLANAZO (+18): ${plan.title} en ${plan.zone}, ${plan.city} (~${perPersonEstimated}€/pers.)\n${plan.subtitle}\n\nItinerario:\n${plan.itinerary.map((s, i) => `${i + 1}. ${s}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleJoin = async () => {
    if (!openPlanMeta) return;
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    setBusyAction(true);
    setActionError(null);
    try {
      await joinOpenPlan(openPlanMeta, currentUser);
      setIsJoined(true);
      const list = await fetchOpenPlanAttendees(openPlanMeta.id);
      setAttendees(list);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No pudimos apuntarte al plan.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeave = async () => {
    if (!openPlanMeta || !currentUser) return;
    setBusyAction(true);
    setActionError(null);
    try {
      await leaveOpenPlan(openPlanMeta, currentUser);
      setIsJoined(false);
      setAttendees([]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No pudimos sacarte del plan.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteOpenPlan = async () => {
    if (!openPlanMeta || !currentUser) return;
    setBusyAction(true);
    try {
      await closeOpenPlan(openPlanMeta.id);
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al cerrar la quedada.');
    } finally {
      setBusyAction(false);
    }
  };

  const isCreator = Boolean(openPlanMeta && currentUser && openPlanMeta.creatorId === currentUser.uid);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={plan.title}
    >
      <div className="bg-white dark:bg-neutral-950 w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col">
        {/* Hero image header */}
        <div className="relative h-52 sm:h-60 bg-black shrink-0">
          {!imgError ? (
            <img
              src={CATEGORY_IMAGES[plan.imageKey]}
              alt={plan.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-neutral-800 to-black" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

          <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
            {onRerollSurprise && (
              <button
                type="button"
                onClick={onRerollSurprise}
                aria-label="Probar otro plan al azar"
                className="min-h-[44px] px-3.5 rounded-full bg-black/50 backdrop-blur-md border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-black/75"
              >
                <Dices className="w-4 h-4 text-white" />
                Otro
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyShare}
              aria-label="Copiar invitación del plan"
              className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 backdrop-blur-md border border-white/25 text-white flex items-center justify-center hover:bg-black/75"
            >
              {copied ? <Check className="w-4 h-4 text-white" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle"
              className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 backdrop-blur-md border border-white/25 text-white flex items-center justify-center hover:bg-black/75"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="absolute bottom-4 left-5 right-5">
            <p className="text-xs font-medium text-white/80">
              +18 · {CATEGORY_LABELS[plan.category]} · {VIBE_LABELS[plan.vibe]}
              {plan.isAiGenerated ? ' · Generado con IA' : ''}
            </p>
            <h2 className="font-display text-2xl font-bold text-white leading-tight mt-1">
              {plan.title}
            </h2>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          <p className="text-sm sm:text-base text-neutral-700 dark:text-neutral-300 leading-relaxed">
            {plan.description}
          </p>

          {/* Key facts grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Zona</p>
              <p className="text-xs font-semibold text-black dark:text-white mt-0.5 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
                <span className="truncate">{plan.zone}, {plan.city}</span>
              </p>
            </div>
            <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Presupuesto</p>
              <p className="text-xs font-bold font-mono-tabular text-black dark:text-white mt-0.5">
                {plan.priceLabel}
              </p>
            </div>
            <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Horario & Duración</p>
              <p className="text-xs font-semibold text-black dark:text-white mt-0.5 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
                <span>{TIME_LABELS[plan.timeOfDay]} · {plan.durationLabel}</span>
              </p>
            </div>
            <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Clima ideal</p>
              <p className="text-xs font-semibold font-mono-tabular text-black dark:text-white mt-0.5 inline-flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
                <span>{plan.tempMinC}–{plan.tempMaxC}°C · {ENVIRONMENT_LABELS[plan.environment]}</span>
              </p>
            </div>
          </div>

          {/* Open Meetup info if applicable */}
          {openPlanMeta && (
            <div className="bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-black dark:text-white inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-black dark:text-white" />
                  Quedada abierta (+18) · {openPlanMeta.attendeeCount}/{openPlanMeta.maxSpots} plazas
                </p>
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {openPlanMeta.scheduledDateLabel}
                </span>
              </div>
              <p className="text-xs text-neutral-700 dark:text-neutral-300">
                Punto de encuentro: <strong className="font-semibold">{openPlanMeta.meetupSpot}</strong> · Organiza {openPlanMeta.creatorName}
              </p>
              {attendees.length > 0 && (
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Asistentes confirmados: {attendees.map((a) => a.displayName).join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Interactive Itinerary Checklist */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-black dark:text-white">
                Itinerario interactivo
              </h3>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                {checkedSteps.length}/{plan.itinerary.length} hechos
              </span>
            </div>
            <ol className="space-y-2">
              {plan.itinerary.map((step, i) => {
                const checked = checkedSteps.includes(i);
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => toggleStep(i)}
                      className={`w-full text-left flex items-start gap-3 p-2.5 rounded-2xl border transition-colors min-h-[44px] ${
                        checked
                          ? 'bg-neutral-100 dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400'
                          : 'bg-neutral-50 dark:bg-neutral-900/60 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <span
                        className={`font-mono-tabular text-xs font-bold w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          checked
                            ? 'bg-black dark:bg-white text-white dark:text-black'
                            : 'bg-neutral-200 dark:bg-neutral-800 text-black dark:text-white'
                        }`}
                      >
                        {checked ? <Check className="w-3.5 h-3.5" /> : `0${i + 1}`}
                      </span>
                      <span className={`text-sm leading-relaxed ${checked ? 'line-through' : ''}`}>
                        {step}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Budget & Group Split Simulator */}
          <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200/80 dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-black dark:text-white" />
                Calculadora a escote
              </p>
              <span className="font-mono-tabular text-sm font-bold text-black dark:text-white">
                {perPersonEstimated}€/pers. · Total {totalGroupEstimated}€
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSplitPeople((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 rounded-lg bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 text-xs font-bold"
                >
                  −
                </button>
                <span className="text-xs font-mono-tabular font-semibold text-neutral-800 dark:text-neutral-200">
                  {splitPeople} {splitPeople === 1 ? 'persona' : 'personas'}
                </span>
                <button
                  type="button"
                  onClick={() => setSplitPeople((p) => Math.min(15, p + 1))}
                  className="w-8 h-8 rounded-lg bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 text-xs font-bold"
                >
                  +
                </button>
              </div>
              <button
                type="button"
                onClick={() => setExtraDrinkRound((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  extraDrinkRound
                    ? 'bg-black dark:bg-white text-white dark:text-black'
                    : 'bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                +1 ronda (+8€)
              </button>
              <button
                type="button"
                onClick={() => setExtraTaxi((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  extraTaxi
                    ? 'bg-black dark:bg-white text-white dark:text-black'
                    : 'bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                Taxi vuelta (+14€ grupo)
              </button>
            </div>
          </div>

          {/* Insider tip */}
          <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200/80 dark:border-neutral-800">
            <p className="text-xs font-semibold text-black dark:text-white">Clave local</p>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
              {plan.insiderTip}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">
              Modo recomendado: {COMPANY_LABELS[plan.companyMode]} · Grupo de {plan.minGroup} a {plan.maxGroup} personas
            </p>
          </div>

          {actionError && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
              {actionError}
            </p>
          )}
        </div>

        {/* Sticky bottom actions */}
        <div className="p-4 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-950 flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleSave(plan)}
            className={`min-h-[48px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 border transition-colors ${
              isSaved
                ? 'bg-black dark:bg-white border-black dark:border-white text-white dark:text-black'
                : 'bg-white dark:bg-black border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? 'Guardado' : 'Guardar'}
          </button>

          {onToggleDone && (
            <button
              type="button"
              onClick={() => onToggleDone(plan.id)}
              className={`min-h-[48px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${
                isDone
                  ? 'bg-black dark:bg-white border-black dark:border-white text-white dark:text-black'
                  : 'bg-white dark:bg-black border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isDone ? 'Hecho' : 'Lo hice'}
            </button>
          )}

          {openPlanMeta ? (
            isCreator ? (
              <button
                type="button"
                onClick={handleDeleteOpenPlan}
                disabled={busyAction}
                className="flex-1 min-h-[48px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                Cerrar mi quedada
              </button>
            ) : isJoined ? (
              <button
                type="button"
                onClick={handleLeave}
                disabled={busyAction}
                className="flex-1 min-h-[48px] px-5 rounded-2xl bg-neutral-900 dark:bg-neutral-800 hover:bg-neutral-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                Salir de la quedada
              </button>
            ) : (
              <button
                type="button"
                onClick={handleJoin}
                disabled={busyAction || openPlanMeta.status === 'full'}
                className="flex-1 min-h-[48px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                {openPlanMeta.status === 'full' ? 'Quedada completa' : 'Apuntarme con gente nueva'}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => onMakeOpenPlan(plan)}
              className="flex-1 min-h-[48px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Abrir quedada
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
