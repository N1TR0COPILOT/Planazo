import React, { useEffect, useState } from 'react';
import { Loader2, Route, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  COMPANY_LABELS,
  TIME_LABELS,
  VIBE_LABELS,
  type AiTone,
  type Plan,
  type PlanCategory,
  type PlanFilters,
  type TempUnit,
} from '../types/plan';

interface AiGeneratorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  filters: PlanFilters;
  onOpenFilters: () => void;
  onPlansGenerated: (plans: Plan[]) => void;
  defaultRouteMode?: boolean;
  defaultCount?: 1 | 2 | 3;
  aiTone?: AiTone;
  tempUnit?: TempUnit;
}

const QUICK_PROMPTS = [
  'Algo distinto para esta noche por menos de 20€',
  'Plan chill para ir solo sin sentirme raro',
  'Plan social al aire libre para conocer gente nueva',
  'Alternativa si llueve o hace frío, con buen ambiente',
];

export const AiGeneratorSheet: React.FC<AiGeneratorSheetProps> = ({
  isOpen,
  onClose,
  filters,
  onOpenFilters,
  onPlansGenerated,
  defaultRouteMode = false,
  defaultCount = 2,
  aiTone = 'equilibrado',
  tempUnit = 'C',
}) => {
  const [customPrompt, setCustomPrompt] = useState(filters.query || '');
  const [count, setCount] = useState<1 | 2 | 3>(defaultCount);
  const [routeMode, setRouteMode] = useState(defaultRouteMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCount(defaultCount);
      setRouteMode(defaultRouteMode);
      setError(null);
    }
  }, [isOpen, defaultCount, defaultRouteMode]);

  if (!isOpen) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: customPrompt.trim() || filters.query,
          city: filters.city === 'Todas' ? 'Madrid' : filters.city,
          zone: filters.zone || 'Zona céntrica de moda',
          companyMode: filters.companyMode,
          groupSize: filters.groupSize,
          maxPriceEur: filters.maxPriceEur,
          tempC: filters.tempC,
          weatherCondition: filters.weatherCondition,
          timeOfDay: filters.timeOfDay,
          vibe: filters.vibe,
          environment: filters.environment,
          duration: filters.duration,
          extras: filters.extras,
          count: routeMode ? 1 : count,
          routeMode,
          aiTone,
        }),
      });

      const data = (await response.json()) as {
        plans?: Array<Omit<Plan, 'id' | 'imageKey'>>;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || 'No se pudieron generar planes.');
      }

      const validCategories: PlanCategory[] = [
        'cerca',
        'eventos',
        'gastronomia',
        'rooftops',
        'aire_libre',
        'cultura',
      ];

      const normalized: Plan[] = (data.plans || []).map((p, idx) => {
        const cat = validCategories.includes(p.category) ? p.category : 'cerca';
        return {
          ...p,
          id: `ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          category: cat,
          imageKey: cat,
          isAiGenerated: true,
        };
      });

      if (normalized.length === 0) {
        throw new Error('La IA no devolvió planes válidos. Prueba ajustando tu petición.');
      }

      onPlansGenerated(normalized);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al conectar con el generador.');
    } finally {
      setLoading(false);
    }
  };

  const formattedTemp =
    tempUnit === 'F' ? `${Math.round((filters.tempC * 9) / 5 + 32)}°F` : `${filters.tempC}°C`;

  const activeSummary = [
    filters.city === 'Todas' ? 'Madrid' : filters.city,
    filters.zone ? filters.zone : null,
    filters.companyMode === 'cualquiera'
      ? 'Cualquier compañía'
      : COMPANY_LABELS[filters.companyMode],
    `${filters.groupSize} pers.`,
    filters.maxPriceEur === 0 ? 'Gratis' : `Máx ${filters.maxPriceEur}€`,
    formattedTemp,
    filters.timeOfDay !== 'cualquiera' ? TIME_LABELS[filters.timeOfDay] : null,
    filters.vibe !== 'cualquiera' ? VIBE_LABELS[filters.vibe] : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Generar plan con IA"
    >
      <div className="bg-white dark:bg-neutral-950 w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-neutral-200 dark:border-neutral-800">
        <div className="pt-2.5 sm:pt-4 px-5 pb-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <div className="w-10 h-1 bg-neutral-200 dark:bg-neutral-700 rounded-full mx-auto mb-2 sm:hidden" />
            <h2 className="font-display text-lg font-bold text-black dark:text-white inline-flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-black dark:text-white" />
              Generar Planazo con IA
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Planes +18 jóvenes y dinámicos ajustados a tu momento (cero jinkanas ni juegos)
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

        <form onSubmit={handleGenerate} className="p-5 space-y-5 overflow-y-auto">
          {/* Active filter summary */}
          <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3.5 border border-neutral-200/80 dark:border-neutral-800 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Parámetros activos
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed font-mono-tabular">
                {activeSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFilters();
              }}
              className="shrink-0 min-h-[38px] px-3 rounded-xl bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Ajustar
            </button>
          </div>

          {/* Generation mode: Single ideas vs Chained 4-stop route */}
          <div className="space-y-2">
            <span className="text-sm font-semibold text-black dark:text-white block">
              Formato de salida
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-2xl">
              <button
                type="button"
                onClick={() => setRouteMode(false)}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  !routeMode
                    ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Opciones sueltas
              </button>
              <button
                type="button"
                onClick={() => setRouteMode(true)}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  routeMode
                    ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <Route className="w-3.5 h-3.5" />
                Ruta encadenada
              </button>
            </div>
          </div>

          {/* Prompt textarea */}
          <div className="space-y-2">
            <label
              htmlFor="ai-plan-prompt"
              className="text-sm font-semibold text-black dark:text-white block"
            >
              ¿Qué mood buscas exactamente?
            </label>
            <textarea
              id="ai-plan-prompt"
              rows={3}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Ej: Queremos empezar tomando unos vinos naturales en terraza y luego ir a un sitio con música electrónica suave sin pagar entrada cara..."
              className="w-full p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setCustomPrompt(q)}
                  className="text-left text-[11px] font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 px-3 py-1.5 rounded-xl transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Number of plans */}
          {!routeMode && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-black dark:text-white">
                Cuántas ideas generar
              </span>
              <div className="flex items-center gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    className={`min-w-[44px] min-h-[36px] rounded-lg text-xs font-bold font-mono-tabular transition-colors ${
                      count === n
                        ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[50px] rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Diseñando planazos a tu medida...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {routeMode ? 'Generar ruta encadenada' : 'Generar planes ahora'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
