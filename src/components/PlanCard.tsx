import React, { useState } from 'react';
import { ArrowUpRight, Bookmark, Check, Users } from 'lucide-react';
import {
  CATEGORY_IMAGES,
  CATEGORY_LABELS,
  COMPANY_LABELS,
  TIME_LABELS,
  type OpenPlan,
  type Plan,
  type TempUnit,
} from '../types/plan';
import { CategoryFallbackIcon } from './HeroCategoryCards';

interface PlanCardProps {
  plan: Plan;
  isSaved: boolean;
  isDone?: boolean;
  currentTempC?: number;
  tempUnit?: TempUnit;
  onToggleSave: (plan: Plan) => void;
  onSelect: (plan: Plan) => void;
  openPlanMeta?: OpenPlan;
}

export const PlanCard: React.FC<PlanCardProps> = ({
  plan,
  isSaved,
  isDone = false,
  currentTempC,
  tempUnit = 'C',
  onToggleSave,
  onSelect,
  openPlanMeta,
}) => {
  const [imgError, setImgError] = useState(false);

  const fmtDeg = (c: number) => (tempUnit === 'F' ? Math.round((c * 9) / 5 + 32) : c);

  const groupText = openPlanMeta
    ? `${openPlanMeta.attendeeCount}/${openPlanMeta.maxSpots} apuntados`
    : plan.minGroup === plan.maxGroup
      ? `${plan.minGroup} pers.`
      : `${plan.minGroup}–${plan.maxGroup} pers.`;

  const isTempIdeal =
    typeof currentTempC === 'number' &&
    currentTempC >= plan.tempMinC &&
    currentTempC <= plan.tempMaxC;

  return (
    <article className="group bg-white dark:bg-neutral-950 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs hover:shadow-md transition-shadow duration-200 flex flex-col">
      <div className="relative h-44 sm:h-48 overflow-hidden bg-black">
        <button
          type="button"
          onClick={() => onSelect(plan)}
          className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
          aria-label={`Ver detalles de ${plan.title}`}
        >
          {!imgError ? (
            <img
              src={CATEGORY_IMAGES[plan.imageKey]}
              alt={plan.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-neutral-800 to-black flex items-center justify-center text-white/60">
              <CategoryFallbackIcon category={plan.category} className="w-10 h-10" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

          <div className="absolute bottom-3.5 left-4 right-14">
            <p className="text-[11px] font-medium text-white/80 tracking-tight truncate">
              {CATEGORY_LABELS[plan.category]} · {TIME_LABELS[plan.timeOfDay]}
              {plan.isAiGenerated ? ' · Generado con IA' : ''}
              {isDone ? ' · Hecho' : ''}
            </p>
            <h3 className="font-display text-lg font-bold text-white leading-snug line-clamp-2 mt-0.5">
              {plan.title}
            </h3>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(plan);
          }}
          aria-label={isSaved ? 'Quitar de guardados' : 'Guardar plan'}
          className={`absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center backdrop-blur-md border transition-colors ${
            isSaved
              ? 'bg-white text-black border-white'
              : 'bg-black/45 text-white border-white/25 hover:bg-black/65'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(plan)}
        className="p-4 flex-1 flex flex-col justify-between text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
      >
        <div>
          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed line-clamp-2">
            {plan.subtitle}
          </p>

          {/* Zero-pill clean metadata row with typographic separators */}
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
            <span className="font-semibold text-neutral-950 dark:text-white">
              {plan.zone}, {plan.city}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-neutral-950 dark:text-white">
              {plan.priceLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{groupText}</span>
            <span aria-hidden="true">·</span>
            <span>
              {fmtDeg(plan.tempMinC)}–{fmtDeg(plan.tempMaxC)}°{tempUnit}
              {isTempIdeal ? ' (ideal hoy)' : ''}
            </span>
          </div>
        </div>

        <div className="mt-3.5 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
            {isDone ? (
              <Check className="w-3.5 h-3.5 text-black dark:text-white" />
            ) : (
              <Users className="w-3.5 h-3.5 text-neutral-700 dark:text-neutral-300" />
            )}
            {openPlanMeta
              ? `Quedada · Organiza ${openPlanMeta.creatorName}`
              : COMPANY_LABELS[plan.companyMode]}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-black dark:text-white group-hover:translate-x-0.5 transition-transform">
            Ver plan
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </button>
    </article>
  );
};
