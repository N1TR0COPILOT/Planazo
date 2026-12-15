import React, { useState } from 'react';
import { ArrowRight, Compass, Music, Sparkles, Sun, Utensils, Wine } from 'lucide-react';
import { CATEGORY_IMAGES, type PlanCategory } from '../types/plan';

interface HeroCategoryCardsProps {
  onSelectCategory: (category: PlanCategory) => void;
}

const PRIMARY_CARDS: Array<{
  category: PlanCategory;
  title: string;
  subtitle: string;
  fallbackGradient: string;
}> = [
  {
    category: 'cerca',
    title: 'Planes cerca de ti',
    subtitle: 'Rutas urbanas, miradores y spots de tu barrio',
    fallbackGradient: 'from-neutral-900 via-neutral-800 to-black',
  },
  {
    category: 'eventos',
    title: 'Eventos',
    subtitle: 'Conciertos íntimos, sesiones DJ y cultura viva',
    fallbackGradient: 'from-neutral-950 via-neutral-800 to-black',
  },
  {
    category: 'gastronomia',
    title: 'Gastronomía',
    subtitle: 'Tapas modernas, vinos naturales y street food',
    fallbackGradient: 'from-neutral-900 via-neutral-700 to-black',
  },
];

const SECONDARY_TILES: Array<{
  category: PlanCategory;
  label: string;
  caption: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    category: 'rooftops',
    label: 'Rooftops & Noche',
    caption: 'Azoteas y golden hour',
    Icon: Wine,
  },
  {
    category: 'aire_libre',
    label: 'Aire libre',
    caption: 'Kayak, patines y rutas',
    Icon: Sun,
  },
  {
    category: 'cultura',
    label: 'Cultura & Vinilos',
    caption: 'Listening bars y arte',
    Icon: Music,
  },
];

export const HeroCategoryCards: React.FC<HeroCategoryCardsProps> = ({ onSelectCategory }) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section aria-label="Categorías principales" className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {PRIMARY_CARDS.map((card) => {
          const imgFailed = failedImages[card.category];
          return (
            <button
              key={card.category}
              type="button"
              onClick={() => onSelectCategory(card.category)}
              className="group relative w-full h-40 sm:h-48 lg:h-52 rounded-[22px] overflow-hidden text-left shadow-sm border border-neutral-200 dark:border-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white transition-transform duration-200 active:scale-[0.99]"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${card.fallbackGradient}`} />
              {!imgFailed && (
                <img
                  src={CATEGORY_IMAGES[card.category]}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [card.category]: true }))
                  }
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
              <div className="relative h-full p-5 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-xl sm:text-[22px] font-bold text-white tracking-tight leading-snug">
                    {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/80 mt-0.5 line-clamp-1">
                    {card.subtitle}
                  </p>
                </div>
                <span className="shrink-0 w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition-transform duration-200 group-hover:translate-x-1">
                  <ArrowRight className="w-5 h-5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Secondary dynamic categories */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {SECONDARY_TILES.map(({ category, label, caption, Icon }) => (
          <button
            key={category}
            type="button"
            onClick={() => onSelectCategory(category)}
            className="group bg-white dark:bg-neutral-950 hover:bg-neutral-50 dark:hover:bg-neutral-900 rounded-2xl p-3 sm:p-4 border border-neutral-200 dark:border-neutral-800 text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white min-h-[68px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="w-8 h-8 rounded-xl bg-black dark:bg-white text-white dark:text-black flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </span>
              <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0 hidden sm:block" />
            </div>
            <p className="font-display text-xs sm:text-sm font-semibold text-neutral-950 dark:text-white mt-2.5 truncate">
              {label}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate hidden sm:block mt-0.5">
              {caption}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
};

export const CategoryFallbackIcon: React.FC<{ category: PlanCategory; className?: string }> = ({
  category,
  className = 'w-6 h-6',
}) => {
  switch (category) {
    case 'eventos':
      return <Sparkles className={className} />;
    case 'gastronomia':
      return <Utensils className={className} />;
    case 'rooftops':
      return <Wine className={className} />;
    case 'aire_libre':
      return <Sun className={className} />;
    case 'cultura':
      return <Music className={className} />;
    default:
      return <Compass className={className} />;
  }
};
