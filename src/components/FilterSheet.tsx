import React, { useEffect, useState } from 'react';
import {
  CloudRain,
  Compass,
  Loader2,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Thermometer,
  Users,
  X,
} from 'lucide-react';
import { getSuggestedZonesForCity } from '../data/presetPlans';
import {
  CATEGORY_LABELS,
  COMPANY_LABELS,
  ENVIRONMENT_LABELS,
  EXTRAS_OPTIONS,
  TIME_LABELS,
  VIBE_LABELS,
  type CompanyMode,
  type DurationFilter,
  type EnvironmentType,
  type PlanCategory,
  type PlanFilters,
  type TempUnit,
  type TimeOfDay,
  type VibeType,
  type WeatherCondition,
} from '../types/plan';

interface TownSearchResult {
  id: string | number;
  name: string;
  province: string;
  region: string;
  country: string;
  lat: number;
  lon: number;
  isSmallTown: boolean;
}

interface FilterSheetProps {
  isOpen: boolean;
  onClose: () => void;
  filters: PlanFilters;
  onChange: (next: PlanFilters) => void;
  onReset: () => void;
  onDetectLocation: () => void;
  onFetchLiveWeather: () => void;
  onSelectLocation?: (cityName: string, lat?: number, lon?: number) => void;
  onTriggerAi: () => void;
  weatherLoading: boolean;
  locationStatus: string | null;
  tempUnit?: TempUnit;
}

const CITIES = [
  'Todas',
  'Madrid',
  'Barcelona',
  'Valencia',
  'Sevilla',
  'Bilbao',
  'Málaga',
  'Granada',
  'San Sebastián',
  'Zaragoza',
  'Alicante',
  'Palma',
];

export const FilterSheet: React.FC<FilterSheetProps> = ({
  isOpen,
  onClose,
  filters,
  onChange,
  onReset,
  onDetectLocation,
  onFetchLiveWeather,
  onSelectLocation,
  onTriggerAi,
  weatherLoading,
  locationStatus,
  tempUnit = 'C',
}) => {
  const [townQuery, setTownQuery] = useState('');
  const [townResults, setTownResults] = useState<TownSearchResult[]>([]);
  const [townSearching, setTownSearching] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const q = townQuery.trim();
    if (q.length < 2) {
      setTownResults([]);
      setTownSearching(false);
      return;
    }

    let cancelled = false;
    setTownSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { results?: TownSearchResult[] };
        if (!cancelled) {
          setTownResults(data.results ?? []);
        }
      } catch {
        if (!cancelled) setTownResults([]);
      } finally {
        if (!cancelled) setTownSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [townQuery, isOpen]);

  if (!isOpen) return null;

  const formattedTemp =
    tempUnit === 'F' ? `${Math.round((filters.tempC * 9) / 5 + 32)}°F` : `${filters.tempC}°C`;

  const update = <K extends keyof PlanFilters>(key: K, value: PlanFilters[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const toggleExtra = (id: string) => {
    const exists = filters.extras.includes(id);
    update(
      'extras',
      exists ? filters.extras.filter((item) => item !== id) : [...filters.extras, id]
    );
  };

  const handleChooseTown = (name: string, lat?: number, lon?: number) => {
    if (onSelectLocation) {
      onSelectLocation(name, lat, lon);
    } else {
      onChange({ ...filters, city: name, zone: '' });
    }
    setTownQuery('');
    setTownResults([]);
  };

  const isCustomCitySelected =
    filters.city !== 'Todas' &&
    !CITIES.some((c) => c.toLowerCase() === filters.city.toLowerCase());

  const displayedCities = isCustomCitySelected ? [filters.city, ...CITIES] : CITIES;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Filtros ajustables de planes"
    >
      <div className="bg-white dark:bg-neutral-950 w-full sm:max-w-2xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden">
        {/* Grab handle & header */}
        <div className="pt-2.5 sm:pt-4 px-5 pb-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="w-10 h-1 bg-neutral-200 dark:bg-neutral-700 rounded-full mx-auto mb-2 sm:hidden" />
            <h2 className="font-display text-lg font-bold text-black dark:text-white">
              Ajustar búsqueda al detalle
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Filtra planes existentes o usa estos ajustes para generar uno con IA
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onReset}
              className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpiar
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar filtros"
              className="min-w-[44px] min-h-[44px] rounded-xl text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable filter controls */}
        <div className="p-5 overflow-y-auto space-y-6">
          {/* Pueblo, Ciudad & Zona */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-black dark:text-white" />
                Pueblo, ciudad y zona
              </label>
              <button
                type="button"
                onClick={onDetectLocation}
                className="text-xs font-semibold text-black dark:text-white hover:opacity-80 inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Mi pueblo / GPS
              </button>
            </div>
            {locationStatus && (
              <p className="text-xs text-neutral-700 dark:text-neutral-300">{locationStatus}</p>
            )}

            {/* Live small town / municipality search */}
            <div className="relative">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={townQuery}
                    onChange={(e) => setTownQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && townQuery.trim().length >= 2) {
                        e.preventDefault();
                        const first = townResults[0];
                        if (first) {
                          handleChooseTown(first.name, first.lat, first.lon);
                        } else {
                          handleChooseTown(townQuery.trim());
                        }
                      }
                    }}
                    placeholder="Busca cualquier pueblo o municipio (ej. Ronda, Chinchón, Cudillero...)"
                    className="w-full h-11 pl-10 pr-9 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-black text-sm text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                  />
                  {townSearching && (
                    <Loader2 className="w-4 h-4 animate-spin text-neutral-400 absolute right-3" />
                  )}
                </div>
                {townQuery.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => handleChooseTown(townQuery.trim())}
                    className="h-11 px-3.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Usar pueblo
                  </button>
                )}
              </div>

              {townResults.length > 0 && (
                <div className="mt-1.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-lg divide-y divide-neutral-100 dark:divide-neutral-900 overflow-hidden">
                  {townResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleChooseTown(item.name, item.lat, item.lon)}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-900 flex items-center justify-between gap-3 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
                        <span className="text-xs font-semibold text-black dark:text-white truncate">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {[item.province, item.country].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 shrink-0">
                        {item.isSmallTown ? 'Pueblo / Local' : 'Ciudad'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {displayedCities.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => handleChooseTown(city)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    filters.city.toLowerCase() === city.toLowerCase()
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={filters.zone}
              onChange={(e) => update('zone', e.target.value)}
              placeholder="Barrio, paraje o zona concreta (ej. Plaza Mayor, Mirador, Malasaña...)"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {getSuggestedZonesForCity(filters.city).map((z) => {
                const isActiveZone = filters.zone.trim().toLowerCase() === z.toLowerCase();
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => update('zone', isActiveZone ? '' : z)}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                      isActiveZone
                        ? 'bg-black dark:bg-white text-white dark:text-black'
                        : 'bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {z}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compañía */}
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-black dark:text-white" />
              ¿Con quién vas?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['cualquiera', 'solo', 'amigos', 'gente_nueva'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('companyMode', mode)}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    filters.companyMode === mode
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                  }`}
                >
                  {mode === 'cualquiera' ? 'Cualquiera' : COMPANY_LABELS[mode as CompanyMode]}
                </button>
              ))}
            </div>
          </div>

          {/* Precio & Tamaño grupo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2.5 bg-neutral-50 dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200/70 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <label htmlFor="price-range" className="text-sm font-semibold text-black dark:text-white">
                  Presupuesto máx.
                </label>
                <span className="font-mono-tabular text-sm font-bold text-black dark:text-white">
                  {filters.maxPriceEur === 0 ? 'Gratis (0€)' : `Hasta ${filters.maxPriceEur}€`}
                </span>
              </div>
              <input
                id="price-range"
                type="range"
                min={0}
                max={100}
                step={5}
                value={filters.maxPriceEur}
                onChange={(e) => update('maxPriceEur', Number(e.target.value))}
                className="w-full accent-black dark:accent-white h-2 bg-neutral-200 dark:bg-neutral-700 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                <button type="button" onClick={() => update('maxPriceEur', 0)} className="hover:text-black dark:hover:text-white">0€</button>
                <button type="button" onClick={() => update('maxPriceEur', 15)} className="hover:text-black dark:hover:text-white">15€</button>
                <button type="button" onClick={() => update('maxPriceEur', 30)} className="hover:text-black dark:hover:text-white">30€</button>
                <button type="button" onClick={() => update('maxPriceEur', 60)} className="hover:text-black dark:hover:text-white">60€</button>
                <button type="button" onClick={() => update('maxPriceEur', 100)} className="hover:text-black dark:hover:text-white">100€+</button>
              </div>
            </div>

            <div className="space-y-2.5 bg-neutral-50 dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200/70 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-black dark:text-white">
                  Tamaño del grupo
                </span>
                <span className="font-mono-tabular text-sm font-bold text-black dark:text-white">
                  {filters.groupSize} {filters.groupSize === 1 ? 'persona' : 'personas'}
                </span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => update('groupSize', Math.max(1, filters.groupSize - 1))}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 font-bold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  −
                </button>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={filters.groupSize}
                  onChange={(e) => update('groupSize', Number(e.target.value))}
                  aria-label="Tamaño del grupo"
                  className="flex-1 accent-black dark:accent-white h-2 bg-neutral-200 dark:bg-neutral-700 rounded-lg cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => update('groupSize', Math.min(15, filters.groupSize + 1))}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-black border border-neutral-200 dark:border-neutral-700 font-bold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Temperatura y Clima */}
          <div className="space-y-3 bg-neutral-50 dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200/70 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
                <Thermometer className="w-4 h-4 text-black dark:text-white" />
                Temperatura y clima ({formattedTemp})
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onFetchLiveWeather}
                  disabled={weatherLoading}
                  className="text-xs font-semibold text-black dark:text-white bg-white dark:bg-black border border-neutral-300 dark:border-neutral-700 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-60"
                >
                  {weatherLoading ? 'Consultando...' : 'Clima real ahora'}
                </button>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.useTempFilter}
                    onChange={(e) => update('useTempFilter', e.target.checked)}
                    className="rounded accent-black dark:accent-white w-4 h-4"
                  />
                  Filtrar por °{tempUnit}
                </label>
              </div>
            </div>
            <input
              type="range"
              min={-5}
              max={40}
              value={filters.tempC}
              onChange={(e) =>
                onChange({ ...filters, tempC: Number(e.target.value), useTempFilter: true })
              }
              aria-label="Temperatura en grados Celsius"
              className="w-full accent-black dark:accent-white h-2 bg-neutral-200 dark:bg-neutral-700 rounded-lg cursor-pointer"
            />
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'cualquiera', label: 'Cualquier clima' },
                  { id: 'soleado', label: 'Soleado / Calor' },
                  { id: 'templado', label: 'Templado' },
                  { id: 'frio', label: 'Frío' },
                  { id: 'lluvia', label: 'Lluvia (bajo techo)' },
                ] as Array<{ id: WeatherCondition; label: string }>
              ).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => update('weatherCondition', w.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                    filters.weatherCondition === w.id
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-white dark:bg-black text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {w.id === 'lluvia' && <CloudRain className="w-3.5 h-3.5" />}
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Categoría & Momento del día */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-black dark:text-white block">
              Categoría
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => update('category', 'todas')}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold ${
                  filters.category === 'todas'
                    ? 'bg-black dark:bg-white text-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                }`}
              >
                Todas
              </button>
              {(Object.keys(CATEGORY_LABELS) as PlanCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => update('category', cat)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    filters.category === cat
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-black dark:text-white block">
                Momento del día
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['cualquiera', 'manana', 'tarde', 'sunset', 'noche', 'madrugada'] as const).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => update('timeOfDay', t)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-medium ${
                        filters.timeOfDay === t
                          ? 'bg-black dark:bg-white text-white dark:text-black'
                          : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {t === 'cualquiera' ? 'Cualquiera' : TIME_LABELS[t as TimeOfDay]}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-black dark:text-white block">
                Vibra y energía
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['cualquiera', 'chill', 'social', 'intenso', 'creativo'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => update('vibe', v)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium ${
                      filters.vibe === v
                        ? 'bg-black dark:bg-white text-white dark:text-black'
                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {v === 'cualquiera' ? 'Cualquiera' : VIBE_LABELS[v as VibeType]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Entorno & Duración */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-black dark:text-white block">
                Entorno
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['cualquiera', 'interior', 'exterior', 'mixto'] as const).map((env) => (
                  <button
                    key={env}
                    type="button"
                    onClick={() => update('environment', env)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium ${
                      filters.environment === env
                        ? 'bg-black dark:bg-white text-white dark:text-black'
                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {env === 'cualquiera'
                      ? 'Cualquiera'
                      : ENVIRONMENT_LABELS[env as EnvironmentType]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-black dark:text-white block">
                Duración
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'cualquiera', label: 'Cualquiera' },
                    { id: 'express', label: 'Express (1–2h)' },
                    { id: 'media', label: 'Media (2–4h)' },
                    { id: 'largo', label: 'Largo (+4h)' },
                  ] as Array<{ id: DurationFilter; label: string }>
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => update('duration', d.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium ${
                      filters.duration === d.id
                        ? 'bg-black dark:bg-white text-white dark:text-black'
                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Extras */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-black dark:text-white block">
              Preferencias extra
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EXTRAS_OPTIONS.map((extra) => {
                const active = filters.extras.includes(extra.id);
                return (
                  <button
                    key={extra.id}
                    type="button"
                    onClick={() => toggleExtra(extra.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition-colors ${
                      active
                        ? 'bg-black dark:bg-white text-white dark:text-black'
                        : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {extra.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky footer actions */}
        <div className="p-4 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-950 flex flex-col sm:flex-row gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onTriggerAi();
            }}
            className="flex-1 min-h-[48px] px-4 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Generar con IA usando estos filtros
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-6 rounded-2xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 text-black dark:text-white border border-neutral-200 dark:border-neutral-800 text-sm font-semibold transition-colors"
          >
            Ver resultados
          </button>
        </div>
      </div>
    </div>
  );
};
