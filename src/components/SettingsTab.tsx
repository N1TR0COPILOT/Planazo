import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  LocateFixed,
  Moon,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Thermometer,
  Trash2,
  Users,
} from 'lucide-react';
import {
  COMPANY_LABELS,
  type AiTone,
  type AppSettings,
  type CompanyMode,
  type GlassIntensity,
} from '../types/plan';

interface SettingsTabProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onResetDefaults: () => void;
  city: string;
  zone: string;
  tempC: number;
  onUpdateLocation: (city: string, zone: string) => void;
  onDetectGps: () => void;
  doneCount: number;
  onClearDoneHistory: () => void;
  weatherLoading: boolean;
  locationStatus: string | null;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  onChange,
  onResetDefaults,
  city,
  zone,
  tempC,
  onUpdateLocation,
  onDetectGps,
  doneCount,
  onClearDoneHistory,
  weatherLoading,
  locationStatus,
}) => {
  const [localCity, setLocalCity] = useState(city === 'Todas' ? 'Madrid' : city);
  const [localZone, setLocalZone] = useState(zone);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  useEffect(() => {
    setLocalCity(city === 'Todas' ? 'Madrid' : city);
  }, [city]);

  useEffect(() => {
    setLocalZone(zone);
  }, [zone]);

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const handleApplyZone = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateLocation(localCity.trim() || 'Madrid', localZone.trim());
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const formattedTemp =
    settings.tempUnit === 'F' ? `${Math.round((tempC * 9) / 5 + 32)}°F` : `${tempC}°C`;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-black dark:text-white">
          Ajustes de PLANAZO
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Personaliza la estética Liquid Glass, tu zona, clima, filtros y comportamiento de la IA
        </p>
      </div>

      {/* 1. Apariencia y Liquid Glass */}
      <section className="bg-white dark:bg-neutral-950 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 space-y-5">
        <h2 className="font-display text-base font-bold text-black dark:text-white">
          Apariencia y Liquid Glass
        </h2>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Tema visual</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Cambia entre fondo blanco luminoso o fondo negro puro
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => update('darkMode', false)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                !settings.darkMode
                  ? 'bg-black text-white shadow-xs'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Blanco
            </button>
            <button
              type="button"
              onClick={() => update('darkMode', true)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                settings.darkMode
                  ? 'bg-white text-black shadow-xs'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Negro
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Transparencia Liquid Glass
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 capitalize">
              {settings.glassIntensity}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'sutil', label: 'Sutil' },
                { id: 'clasico', label: 'Clásico' },
                { id: 'intenso', label: 'Intenso' },
              ] as Array<{ id: GlassIntensity; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update('glassIntensity', opt.id)}
                className={`min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
                  settings.glassIntensity === opt.id
                    ? 'bg-black dark:bg-white text-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 pt-2 border-t border-neutral-100 dark:border-neutral-800 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Animaciones reducidas
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Desactiva transiciones suaves para una respuesta más directa
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.reduceMotion}
            onChange={(e) => update('reduceMotion', e.target.checked)}
            className="w-5 h-5 rounded accent-black dark:accent-white shrink-0"
          />
        </label>
      </section>

      {/* 2. Zona y Temperatura */}
      <section className="bg-white dark:bg-neutral-950 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-black dark:text-white inline-flex items-center gap-2">
            <Thermometer className="w-4 h-4 text-black dark:text-white" />
            Tu zona y temperatura ({formattedTemp})
          </h2>
          <button
            type="button"
            onClick={onDetectGps}
            disabled={weatherLoading}
            className="min-h-[38px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            {weatherLoading ? 'Midiendo...' : 'Detectar GPS'}
          </button>
        </div>

        {locationStatus && (
          <p className="text-xs text-neutral-700 dark:text-neutral-300">{locationStatus}</p>
        )}

        <form onSubmit={handleApplyZone} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                Pueblo o ciudad donde vives
              </label>
              <input
                type="text"
                value={localCity}
                onChange={(e) => setLocalCity(e.target.value)}
                placeholder="Ej. Ronda, Chinchón, Cudillero, Madrid..."
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                Barrio, paraje o zona habitual
              </label>
              <input
                type="text"
                value={localZone}
                onChange={(e) => setLocalZone(e.target.value)}
                placeholder="Ej. Plaza Mayor, Mirador, Centro..."
                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Unidad:
              </span>
              <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl">
                {(['C', 'F'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => update('tempUnit', u)}
                    className={`min-w-[38px] min-h-[32px] rounded-lg text-xs font-bold font-mono-tabular ${
                      settings.tempUnit === u
                        ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    °{u}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {savedNotice && (
                <span className="text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Actualizado
                </span>
              )}
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-xs font-semibold"
              >
                Actualizar clima de mi zona
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 3. Búsqueda y Valores por Defecto */}
      <section className="bg-white dark:bg-neutral-950 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 space-y-5">
        <h2 className="font-display text-base font-bold text-black dark:text-white inline-flex items-center gap-2">
          <Sliders className="w-4 h-4 text-black dark:text-white" />
          Búsqueda y filtros por defecto
        </h2>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
            Compañía predeterminada al abrir la app
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['cualquiera', 'solo', 'amigos', 'gente_nueva'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => update('defaultCompanyMode', m)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                  settings.defaultCompanyMode === m
                    ? 'bg-black dark:bg-white text-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {m === 'cualquiera' ? 'Todos' : COMPANY_LABELS[m as CompanyMode]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-neutral-700 dark:text-neutral-300">Presupuesto máximo habitual</span>
            <span className="font-mono-tabular text-black dark:text-white">
              {settings.defaultMaxBudget === 0 ? 'Gratis (0€)' : `Hasta ${settings.defaultMaxBudget}€`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.defaultMaxBudget}
            onChange={(e) => update('defaultMaxBudget', Number(e.target.value))}
            className="w-full accent-black dark:accent-white h-2 bg-neutral-200 dark:bg-neutral-700 rounded-lg cursor-pointer"
          />
        </div>

        <label className="flex items-center justify-between gap-4 pt-2 border-t border-neutral-100 dark:border-neutral-800 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Frase dinámica cada 5s en el buscador
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Cambia el saludo según la hora del día y tu nombre
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.rotateSearchPrompt}
            onChange={(e) => update('rotateSearchPrompt', e.target.checked)}
            className="w-5 h-5 rounded accent-black dark:accent-white shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-4 pt-2 border-t border-neutral-100 dark:border-neutral-800 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Ocultar planes ya marcados como hechos
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Muestra solo planes nuevos que aún no has probado
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.defaultHideDone}
            onChange={(e) => update('defaultHideDone', e.target.checked)}
            className="w-5 h-5 rounded accent-black dark:accent-white shrink-0"
          />
        </label>
      </section>

      {/* 4. Generador IA */}
      <section className="bg-white dark:bg-neutral-950 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 space-y-5">
        <h2 className="font-display text-base font-bold text-black dark:text-white inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-black dark:text-white" />
          Personalidad del generador IA
        </h2>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
            Estilo de propuestas (+18, cero jinkanas)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'equilibrado', label: 'Equilibrado' },
                { id: 'underground', label: 'Alternativo / Indie' },
                { id: 'espontaneo', label: 'Espontáneo hoy' },
              ] as Array<{ id: AiTone; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => update('aiTone', t.id)}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold ${
                  settings.aiTone === t.id
                    ? 'bg-black dark:bg-white text-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
              Formato por defecto
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl">
              <button
                type="button"
                onClick={() => update('defaultAiRouteMode', false)}
                className={`min-h-[36px] rounded-lg text-xs font-semibold ${
                  !settings.defaultAiRouteMode
                    ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                Sueltos
              </button>
              <button
                type="button"
                onClick={() => update('defaultAiRouteMode', true)}
                className={`min-h-[36px] rounded-lg text-xs font-semibold ${
                  settings.defaultAiRouteMode
                    ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                Ruta
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
              Cantidad de ideas
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl">
              {([1, 2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => update('defaultAiCount', n)}
                  className={`min-h-[36px] rounded-lg text-xs font-bold font-mono-tabular ${
                    settings.defaultAiCount === n
                      ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Privacidad y Mantenimiento */}
      <section className="bg-white dark:bg-neutral-950 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 space-y-4">
        <h2 className="font-display text-base font-bold text-black dark:text-white">
          Privacidad y datos locales
        </h2>

        <label className="flex items-start gap-2.5 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.isAdultConfirmed}
            onChange={(e) => update('isAdultConfirmed', e.target.checked)}
            className="mt-0.5 rounded accent-black dark:accent-white w-4 h-4 shrink-0"
          />
          <span>
            Confirmo que soy mayor de 18 años (+18). PLANAZO muestra exclusivamente actividades pensadas para adultos jóvenes.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          {!confirmClearHistory ? (
            <button
              type="button"
              disabled={doneCount === 0}
              onClick={() => setConfirmClearHistory(true)}
              className="min-h-[42px] px-4 rounded-xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 disabled:opacity-50 text-black dark:text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar planes vividos ({doneCount})
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearDoneHistory();
                  setConfirmClearHistory(false);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-xs font-semibold"
              >
                Confirmar borrado
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearHistory(false)}
                className="min-h-[42px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-xs font-medium"
              >
                Cancelar
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onResetDefaults}
            className="min-h-[42px] px-4 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-300 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer ajustes
          </button>
        </div>
      </section>

      {/* 6. Créditos del proyecto */}
      <section className="bg-white dark:bg-neutral-950 rounded-3xl p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-black dark:text-white inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-black dark:text-white" />
            Créditos de la idea
          </h2>
          <span className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Zaraobe · Ikasenpresa
          </span>
        </div>
        <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200/80 dark:border-neutral-800 p-4 space-y-1.5">
          <p className="text-sm font-semibold text-black dark:text-white">
            Aimar Anda, Aner Aldama y Eneko Abasolo
          </p>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Creadores de la idea original de PLANAZO dentro del proyecto educativo de{' '}
            <strong className="font-semibold text-black dark:text-white">Zaraobe</strong> e{' '}
            <strong className="font-semibold text-black dark:text-white">Ikasenpresa</strong>.
          </p>
        </div>
      </section>
    </div>
  );
};
