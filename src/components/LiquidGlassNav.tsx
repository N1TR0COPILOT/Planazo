import React from 'react';
import { Bookmark, Compass, Home, Settings, User as UserIcon } from 'lucide-react';
import { motion } from 'motion/react';
import type { GlassIntensity, TabId } from '../types/plan';

interface LiquidGlassNavProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  savedCount: number;
  glassIntensity?: GlassIntensity;
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'inicio', label: 'Inicio', Icon: Home },
  { id: 'explorar', label: 'Explorar', Icon: Compass },
  { id: 'guardados', label: 'Guardados', Icon: Bookmark },
  { id: 'perfil', label: 'Perfil', Icon: UserIcon },
  { id: 'ajustes', label: 'Ajustes', Icon: Settings },
];

export const LiquidGlassNav: React.FC<LiquidGlassNavProps> = ({
  activeTab,
  onChangeTab,
  savedCount,
  glassIntensity = 'clasico',
}) => {
  const intensityStyle =
    glassIntensity === 'sutil'
      ? 'liquid-glass-dock--sutil'
      : glassIntensity === 'intenso'
        ? 'liquid-glass-dock--intenso'
        : '';

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-2.5 sm:px-6 pb-safe flex justify-center">
      <nav
        aria-label="Navegación principal"
        className={`pointer-events-auto liquid-glass-dock w-full max-w-lg rounded-[28px] p-1.5 grid grid-cols-5 items-center overflow-hidden ${intensityStyle}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/90 dark:via-white/50 to-transparent"
        />
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[54px] px-1 rounded-[22px] transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white ${
                isActive
                  ? 'text-black dark:text-white'
                  : 'text-neutral-900 dark:text-neutral-100 hover:text-black dark:hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="liquid-glass-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 z-0 rounded-[22px] liquid-glass-active-lens"
                />
              )}
              <span className="relative z-10 flex items-center justify-center liquid-glass-icon">
                <Icon
                  className="w-[20px] h-[20px]"
                  strokeWidth={isActive ? 2.4 : 1.95}
                />
                {id === 'guardados' && savedCount > 0 && (
                  <span className="ml-0.5 -mt-2.5 text-[10px] font-mono-tabular font-bold text-black dark:text-white liquid-glass-label">
                    {savedCount}
                  </span>
                )}
              </span>
              <span
                className={`relative z-10 text-[11px] sm:text-xs leading-tight mt-0.5 tracking-tight whitespace-nowrap shrink-0 liquid-glass-label ${
                  isActive ? 'font-bold' : 'font-semibold'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
