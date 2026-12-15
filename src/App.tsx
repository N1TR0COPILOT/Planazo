import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Bookmark,
  CheckCircle2,
  Compass,
  Dices,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Thermometer,
  Users,
} from 'lucide-react';
import {
  auth,
  fetchUserProfile,
  removeSavedPlanForUser,
  savePlanForUser,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
  subscribeOpenPlans,
  subscribeSavedPlans,
} from './firebase';
import { getPlansForLocation, getSuggestedZonesForCity } from './data/presetPlans';
import {
  CATEGORY_LABELS,
  COMPANY_LABELS,
  VIBE_LABELS,
  type AppSettings,
  type CompanyMode,
  type OpenPlan,
  type Plan,
  type PlanCategory,
  type PlanFilters,
  type TabId,
  type TempUnit,
  type UserProfile,
} from './types/plan';
import { BrandLogo } from './components/BrandLogo';
import { LiquidGlassNav } from './components/LiquidGlassNav';
import { HeroCategoryCards } from './components/HeroCategoryCards';
import { PlanCard } from './components/PlanCard';
import { FilterSheet } from './components/FilterSheet';
import { AiGeneratorSheet } from './components/AiGeneratorSheet';
import { PlanDetailModal } from './components/PlanDetailModal';
import { CreateOpenPlanModal } from './components/CreateOpenPlanModal';
import { SettingsTab } from './components/SettingsTab';

const DEFAULT_SETTINGS: AppSettings = {
  darkMode: false,
  glassIntensity: 'clasico',
  reduceMotion: false,
  tempUnit: 'C',
  rotateSearchPrompt: true,
  defaultCompanyMode: 'cualquiera',
  defaultMaxBudget: 50,
  defaultHideDone: false,
  defaultAiRouteMode: false,
  defaultAiCount: 2,
  aiTone: 'equilibrado',
  isAdultConfirmed: true,
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem('planazo_settings');
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    }
    const legacyDark = localStorage.getItem('planazo_theme') === 'dark';
    return { ...DEFAULT_SETTINGS, darkMode: legacyDark };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function formatTemp(tempC: number, unit: TempUnit): string {
  return unit === 'F' ? `${Math.round((tempC * 9) / 5 + 32)}°F` : `${tempC}°C`;
}

const DEFAULT_FILTERS: PlanFilters = {
  query: '',
  city: 'Todas',
  zone: '',
  category: 'todas',
  companyMode: 'cualquiera',
  groupSize: 2,
  maxPriceEur: 50,
  tempC: 21,
  useTempFilter: false,
  weatherCondition: 'cualquiera',
  timeOfDay: 'cualquiera',
  vibe: 'cualquiera',
  environment: 'cualquiera',
  duration: 'cualquiera',
  extras: [],
};

function openPlanToPlan(op: OpenPlan): Plan {
  return {
    id: op.id,
    title: op.title,
    subtitle: `${op.scheduledDateLabel} · Punto: ${op.meetupSpot}`,
    category: op.category,
    companyMode: 'gente_nueva',
    supportedModes: ['gente_nueva'],
    zone: op.zone,
    city: op.city,
    priceEur: op.priceEur,
    priceLabel: op.priceLabel,
    minGroup: 2,
    maxGroup: op.maxSpots,
    tempMinC: op.tempMinC,
    tempMaxC: op.tempMaxC,
    timeOfDay: op.timeOfDay,
    durationLabel: op.durationLabel,
    vibe: op.vibe,
    environment: op.environment,
    description: op.description,
    itinerary: op.itinerary,
    insiderTip: `Quedada abierta organizada por ${op.creatorName}. Punto de encuentro: ${op.meetupSpot}.`,
    imageKey: op.imageKey,
  };
}

function buildDynamicSearchPrompts(firstName: string): string[] {
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay();

  const greeting =
    hour >= 6 && hour < 13
      ? 'Buenos días'
      : hour >= 13 && hour < 20
        ? 'Buenas tardes'
        : 'Buenas noches';

  const momentPhrase =
    hour >= 6 && hour < 13
      ? 'esta mañana'
      : hour >= 13 && hour < 20
        ? 'esta tarde'
        : 'esta noche';

  const dayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const dayName = dayNames[day];
  const isWeekend = day === 0 || day === 5 || day === 6;

  const namePrefix = firstName ? `${greeting}, ${firstName}` : greeting;

  return [
    `${namePrefix}. ¿Qué te apetece hacer?`,
    firstName
      ? `${firstName}, ¿qué plan te apetece ${momentPhrase}?`
      : `¿Qué te apetece hacer ${momentPhrase}?`,
    isWeekend
      ? `${namePrefix}, este ${dayName} pide planazo por tu zona`
      : `${namePrefix}, rompe el ${dayName} con algo distinto`,
    hour >= 20 || hour < 5
      ? '¿Listening bar, cena rápida o sala con música?'
      : hour >= 13
        ? '¿Rooftop al atardecer, café o expo por tu zona?'
        : '¿Café de especialidad, aire libre o brunch?',
    firstName
      ? `${firstName}, ¿creamos un plan a tu medida con IA?`
      : '¿Te diseñamos un plan a medida con IA?',
  ];
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [filters, setFilters] = useState<PlanFilters>(() => ({
    ...DEFAULT_FILTERS,
    companyMode: loadInitialSettings().defaultCompanyMode,
    maxPriceEur: loadInitialSettings().defaultMaxBudget,
  }));
  const [hideDone, setHideDone] = useState<boolean>(() => loadInitialSettings().defaultHideDone);
  const [aiPlans, setAiPlans] = useState<Plan[]>([]);
  const [localSavedPlans, setLocalSavedPlans] = useState<Plan[]>(() => {
    try {
      const raw = localStorage.getItem('planazo_local_saved');
      return raw ? (JSON.parse(raw) as Plan[]) : [];
    } catch {
      return [];
    }
  });
  const [donePlanIds, setDonePlanIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('planazo_done_ids');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const darkMode = settings.darkMode;

  // Auth & Firestore state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSavedPlans, setCloudSavedPlans] = useState<Plan[]>([]);
  const [openPlans, setOpenPlans] = useState<OpenPlan[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileForm, setProfileForm] = useState({
    displayName: '',
    city: 'Madrid',
    preferredZone: 'Centro',
    defaultMaxBudget: 30,
    preferredVibes: ['social', 'chill'] as string[],
    isAdultConfirmed: true,
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedToast, setProfileSavedToast] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Modals & sheets
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isAiSheetOpen, setIsAiSheetOpen] = useState(false);
  const [isCreateOpenModal, setIsCreateOpenModal] = useState(false);
  const [openPlanSeed, setOpenPlanSeed] = useState<Plan | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<{
    plan: Plan;
    openMeta: OpenPlan | null;
    isSurprise?: boolean;
  } | null>(null);

  // Weather & Location helpers
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [localAreaLabel, setLocalAreaLabel] = useState<string>(() => {
    try {
      return localStorage.getItem('planazo_home_area') || '';
    } catch {
      return '';
    }
  });
  const [promptIndex, setPromptIndex] = useState(0);

  // Sync dark mode, reduced motion, and persisted settings
  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (settings.reduceMotion) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
    try {
      localStorage.setItem('planazo_theme', settings.darkMode ? 'dark' : 'light');
      localStorage.setItem('planazo_settings', JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings((prev) => {
      if (next.defaultHideDone !== prev.defaultHideDone) {
        setHideDone(next.defaultHideDone);
      }
      if (
        next.defaultCompanyMode !== prev.defaultCompanyMode ||
        next.defaultMaxBudget !== prev.defaultMaxBudget
      ) {
        setFilters((f) => ({
          ...f,
          companyMode: next.defaultCompanyMode,
          maxPriceEur: next.defaultMaxBudget,
        }));
      }
      return next;
    });
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setHideDone(DEFAULT_SETTINGS.defaultHideDone);
    setFilters((f) => ({
      ...f,
      companyMode: DEFAULT_SETTINGS.defaultCompanyMode,
      maxPriceEur: DEFAULT_SETTINGS.defaultMaxBudget,
    }));
  };

  useEffect(() => {
    try {
      localStorage.setItem('planazo_done_ids', JSON.stringify(donePlanIds));
    } catch {
      // ignore
    }
  }, [donePlanIds]);

  const firstName = useMemo(() => {
    const raw = profileForm.displayName.trim() || user?.displayName || '';
    return raw.split(' ')[0] || '';
  }, [profileForm.displayName, user?.displayName]);

  const dynamicPrompts = useMemo(
    () => buildDynamicSearchPrompts(firstName),
    [firstName]
  );

  useEffect(() => {
    if (!settings.rotateSearchPrompt) {
      setPromptIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setPromptIndex((prev) => (prev + 1) % dynamicPrompts.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [dynamicPrompts.length, settings.rotateSearchPrompt]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const syncWeatherForCoords = async (
    lat: number,
    lon: number,
    fallbackLabel?: string,
    options?: { applyToFilters?: boolean; enableTempFilter?: boolean }
  ) => {
    setWeatherLoading(true);
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      const w = (await res.json()) as {
        tempC: number;
        condition: PlanFilters['weatherCondition'];
        resolvedName?: string;
        locality?: string;
        subArea?: string;
        province?: string;
      };
      const resolvedLocality = w.locality?.trim() || '';
      const resolvedSubArea = w.subArea?.trim() || '';
      const resolvedDisplay =
        w.resolvedName?.trim() ||
        resolvedLocality ||
        fallbackLabel ||
        'Tu zona';

      setFilters((prev) => ({
        ...prev,
        tempC: w.tempC,
        weatherCondition: w.condition,
        ...(options?.applyToFilters && resolvedLocality
          ? { city: resolvedLocality, zone: resolvedSubArea }
          : {}),
        ...(options?.enableTempFilter ? { useTempFilter: true } : {}),
      }));

      setLocalAreaLabel(resolvedDisplay);
      if (resolvedLocality) {
        setLocationStatus(
          `Temperatura sincronizada en ${resolvedDisplay}${w.province && !resolvedDisplay.includes(w.province) ? ` (${w.province})` : ''}.`
        );
        try {
          localStorage.setItem('planazo_home_area', resolvedDisplay);
        } catch {
          // ignore
        }
      }
    } catch {
      // keep current fallback
    } finally {
      setWeatherLoading(false);
    }
  };

  const syncWeatherForZone = async (cityName: string, zoneName?: string) => {
    setWeatherLoading(true);
    try {
      const targetCity = cityName && cityName !== 'Todas' ? cityName : 'Madrid';
      const params = new URLSearchParams({ city: targetCity });
      if (zoneName?.trim()) params.set('zone', zoneName.trim());
      const res = await fetch(`/api/weather?${params.toString()}`);
      const w = (await res.json()) as {
        tempC: number;
        condition: PlanFilters['weatherCondition'];
        resolvedName?: string;
        locality?: string;
      };
      setFilters((prev) => ({
        ...prev,
        tempC: w.tempC,
        weatherCondition: w.condition,
      }));
      const displayArea = zoneName?.trim()
        ? `${zoneName.trim()}, ${w.locality || targetCity}`
        : w.resolvedName || targetCity;
      setLocalAreaLabel(displayArea);
    } catch {
      // keep current fallback
    } finally {
      setWeatherLoading(false);
    }
  };

  // On boot, automatically load live temperature and exact town/zone from saved coordinates or granted GPS
  useEffect(() => {
    try {
      const savedCoords = localStorage.getItem('planazo_home_coords');
      const savedArea = localStorage.getItem('planazo_home_area') || '';
      if (savedCoords) {
        const parsed = JSON.parse(savedCoords) as { lat: number; lon: number };
        if (Number.isFinite(parsed.lat) && Number.isFinite(parsed.lon)) {
          void syncWeatherForCoords(parsed.lat, parsed.lon, savedArea, {
            applyToFilters: true,
          });
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    if (navigator.permissions && navigator.geolocation) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (status.state === 'granted') {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                void syncWeatherForCoords(
                  pos.coords.latitude,
                  pos.coords.longitude,
                  'Tu zona',
                  { applyToFilters: true }
                );
              },
              () => {
                void syncWeatherForZone('Madrid', '');
              },
              { timeout: 4000 }
            );
          } else {
            void syncWeatherForZone('Madrid', '');
          }
        })
        .catch(() => {
          void syncWeatherForZone('Madrid', '');
        });
    } else {
      void syncWeatherForZone('Madrid', '');
    }
  }, []);

  // Load user profile and subscribe to saved plans + open plans when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setCloudSavedPlans([]);
      setOpenPlans([]);
      setProfile(null);
      return;
    }

    let cancelled = false;
    fetchUserProfile(user.uid)
      .then((prof) => {
        if (cancelled) return;
        if (prof) {
          setProfile(prof);
          setProfileForm({
            displayName: prof.displayName,
            city: prof.city,
            preferredZone: prof.preferredZone,
            defaultMaxBudget: prof.defaultMaxBudget,
            preferredVibes: prof.preferredVibes,
            isAdultConfirmed: prof.isAdultConfirmed,
          });
          setFilters((prev) => ({
            ...prev,
            city: prof.city || prev.city,
            zone: prof.preferredZone || prev.zone,
          }));
          void syncWeatherForZone(prof.city, prof.preferredZone);
        } else {
          setProfileForm((prev) => ({
            ...prev,
            displayName: user.displayName?.split(' ')[0] || 'Explorador',
          }));
        }
      })
      .catch(() => {
        // Profile creation happens on first save
      });

    const unsubSaved = subscribeSavedPlans(user.uid, setCloudSavedPlans);
    const unsubOpen = subscribeOpenPlans(setOpenPlans);

    return () => {
      cancelled = true;
      unsubSaved();
      unsubOpen();
    };
  }, [authReady, user]);

  useEffect(() => {
    try {
      localStorage.setItem('planazo_local_saved', JSON.stringify(localSavedPlans));
    } catch {
      // ignore quota errors
    }
  }, [localSavedPlans]);

  const savedPlans = user ? cloudSavedPlans : localSavedPlans;
  const savedIds = useMemo(() => new Set(savedPlans.map((p) => p.id)), [savedPlans]);
  const doneIdsSet = useMemo(() => new Set(donePlanIds), [donePlanIds]);

  const handleToggleSave = async (plan: Plan) => {
    if (user) {
      if (savedIds.has(plan.id)) {
        await removeSavedPlanForUser(user.uid, plan.id);
      } else {
        await savePlanForUser(user.uid, plan);
      }
      return;
    }

    setLocalSavedPlans((prev) =>
      prev.some((p) => p.id === plan.id)
        ? prev.filter((p) => p.id !== plan.id)
        : [plan, ...prev]
    );
  };

  const handleToggleDone = (planId: string) => {
    setDonePlanIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [planId, ...prev]
    );
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'No pudimos iniciar sesión con Google.'
      );
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileSaving(true);
    try {
      await saveUserProfile(user.uid, profileForm, Boolean(profile));
      setProfile({
        uid: user.uid,
        ...profileForm,
      });
      setFilters((prev) => ({
        ...prev,
        city: profileForm.city,
        zone: profileForm.preferredZone,
      }));
      void syncWeatherForZone(profileForm.city, profileForm.preferredZone);
      setProfileSavedToast(true);
      setTimeout(() => setProfileSavedToast(false), 2500);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Tu navegador no permite geolocalización; busca tu pueblo manualmente.');
      return;
    }
    setLocationStatus('Localizando tu pueblo o barrio exacto...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          localStorage.setItem(
            'planazo_home_coords',
            JSON.stringify({ lat: latitude, lon: longitude })
          );
        } catch {
          // ignore storage errors
        }
        await syncWeatherForCoords(latitude, longitude, 'Tu zona', {
          applyToFilters: true,
          enableTempFilter: true,
        });
      },
      () => {
        setLocationStatus('Permiso denegado. Busca tu pueblo o ciudad en el buscador superior.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleSelectCustomLocation = async (cityName: string, lat?: number, lon?: number) => {
    setFilters((prev) => ({ ...prev, city: cityName, zone: '' }));
    if (cityName === 'Todas') {
      setLocalAreaLabel('');
      try {
        localStorage.removeItem('planazo_home_coords');
        localStorage.removeItem('planazo_home_area');
      } catch {
        // ignore
      }
      await syncWeatherForZone('Madrid', '');
      return;
    }

    setLocalAreaLabel(cityName);
    setLocationStatus(`Ubicación fijada en ${cityName}.`);
    if (lat != null && lon != null) {
      try {
        localStorage.setItem('planazo_home_coords', JSON.stringify({ lat, lon }));
        localStorage.setItem('planazo_home_area', cityName);
      } catch {
        // ignore
      }
      await syncWeatherForCoords(lat, lon, cityName, {
        applyToFilters: false,
        enableTempFilter: false,
      });
    } else {
      try {
        localStorage.removeItem('planazo_home_coords');
        localStorage.setItem('planazo_home_area', cityName);
      } catch {
        // ignore
      }
      await syncWeatherForZone(cityName, '');
    }
  };

  const handleFetchLiveWeather = async () => {
    await syncWeatherForZone(filters.city, filters.zone);
    setFilters((prev) => ({ ...prev, useTempFilter: true }));
  };

  const handleSelectHeroCategory = (category: PlanCategory) => {
    setFilters((prev) => ({ ...prev, category }));
    setActiveTab('explorar');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveTab('explorar');
  };

  // Combine AI plans + Zone-aware Preset plans (works without AI for any city/zone)
  const zonePresetPlans = useMemo(
    () => getPlansForLocation(filters.city, filters.zone),
    [filters.city, filters.zone]
  );

  const allCatalogPlans = useMemo(
    () => [...aiPlans, ...zonePresetPlans],
    [aiPlans, zonePresetPlans]
  );

  const filteredPlans = useMemo(() => {
    return allCatalogPlans.filter((plan) => {
      if (hideDone && doneIdsSet.has(plan.id)) return false;
      if (filters.category !== 'todas' && plan.category !== filters.category) {
        return false;
      }
      if (filters.city !== 'Todas' && plan.city.toLowerCase() !== filters.city.toLowerCase()) {
        return false;
      }
      if (filters.zone.trim()) {
        const z = filters.zone.trim().toLowerCase();
        const hay = `${plan.zone} ${plan.city} ${plan.title}`.toLowerCase();
        if (!hay.includes(z)) return false;
      }
      if (filters.query.trim()) {
        const q = filters.query.trim().toLowerCase();
        const hay = `${plan.title} ${plan.subtitle} ${plan.description} ${plan.zone} ${plan.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.companyMode !== 'cualquiera') {
        const modes = plan.supportedModes ?? [plan.companyMode];
        if (!modes.includes(filters.companyMode)) return false;
      }
      if (plan.priceEur > filters.maxPriceEur) {
        return false;
      }
      if (filters.groupSize < plan.minGroup || filters.groupSize > plan.maxGroup) {
        return false;
      }
      if (filters.useTempFilter) {
        if (filters.tempC < plan.tempMinC || filters.tempC > plan.tempMaxC) {
          return false;
        }
      }
      if (filters.weatherCondition === 'lluvia' && plan.environment === 'exterior') {
        return false;
      }
      if (filters.weatherCondition === 'frio' && plan.tempMinC > 12) {
        return false;
      }
      if (filters.timeOfDay !== 'cualquiera' && plan.timeOfDay !== filters.timeOfDay) {
        return false;
      }
      if (filters.vibe !== 'cualquiera' && plan.vibe !== filters.vibe) {
        return false;
      }
      if (filters.environment !== 'cualquiera' && plan.environment !== filters.environment) {
        return false;
      }
      if (filters.duration !== 'cualquiera' && plan.durationMinutes) {
        if (filters.duration === 'express' && plan.durationMinutes > 120) return false;
        if (
          filters.duration === 'media' &&
          (plan.durationMinutes < 120 || plan.durationMinutes > 240)
        ) {
          return false;
        }
        if (filters.duration === 'largo' && plan.durationMinutes < 240) return false;
      }
      if (filters.extras.length > 0) {
        const planExtras = plan.extras ?? [];
        for (const reqExtra of filters.extras) {
          if (!planExtras.includes(reqExtra)) return false;
        }
      }
      return true;
    });
  }, [allCatalogPlans, filters, hideDone, doneIdsSet]);

  const filteredOpenPlans = useMemo(() => {
    return openPlans.filter((op) => {
      if (filters.category !== 'todas' && op.category !== filters.category) return false;
      if (filters.city !== 'Todas' && op.city.toLowerCase() !== filters.city.toLowerCase()) {
        return false;
      }
      if (op.priceEur > filters.maxPriceEur) return false;
      if (filters.companyMode !== 'cualquiera' && filters.companyMode !== 'gente_nueva') {
        return false;
      }
      return true;
    });
  }, [openPlans, filters]);

  const handleSurpriseMe = () => {
    const pool = filteredPlans.length > 0 ? filteredPlans : allCatalogPlans;
    const candidates =
      selectedPlan && pool.length > 1
        ? pool.filter((p) => p.id !== selectedPlan.plan.id)
        : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (pick) {
      setSelectedPlan({ plan: pick, openMeta: null, isSurprise: true });
    }
  };

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.city !== 'Todas') n++;
    if (filters.zone.trim()) n++;
    if (filters.category !== 'todas') n++;
    if (filters.companyMode !== 'cualquiera') n++;
    if (filters.maxPriceEur !== 50) n++;
    if (filters.groupSize !== 2) n++;
    if (filters.useTempFilter) n++;
    if (filters.weatherCondition !== 'cualquiera') n++;
    if (filters.timeOfDay !== 'cualquiera') n++;
    if (filters.vibe !== 'cualquiera') n++;
    if (filters.environment !== 'cualquiera') n++;
    if (filters.duration !== 'cualquiera') n++;
    if (filters.extras.length > 0) n++;
    return n;
  }, [filters]);

  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-black text-[#0A0A0A] dark:text-white pb-28 transition-colors duration-200">
      {/* Minimal centered logo matching mockup (navigation lives in the Liquid Glass bottom dock) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-1 flex items-center justify-center relative">
        <button
          type="button"
          onClick={() => setActiveTab('inicio')}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white rounded-lg"
          aria-label="Ir al inicio de PLANAZO"
        >
          <BrandLogo />
        </button>

        {/* Subtle theme switch (Blanco / Negro) */}
        <button
          type="button"
          onClick={() => handleUpdateSettings({ ...settings, darkMode: !darkMode })}
          aria-label={darkMode ? 'Cambiar a modo blanco' : 'Cambiar a modo negro'}
          className="absolute right-4 sm:right-6 min-w-[40px] min-h-[40px] rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4 text-white" /> : <Moon className="w-4 h-4 text-black" />}
        </button>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-4 space-y-6">
        {/* ======================== TAB: INICIO ======================== */}
        {activeTab === 'inicio' && (
          <div className="space-y-7">
            {/* Search bar matching mockup */}
            <section className="max-w-2xl mx-auto space-y-3">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <Search className="w-4 h-4 text-neutral-400 absolute left-4 pointer-events-none z-10" />
                {!filters.query && (
                  <div className="absolute left-11 right-24 pointer-events-none overflow-hidden h-6 flex items-center">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={dynamicPrompts[promptIndex % dynamicPrompts.length]}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        className="text-sm text-neutral-400 dark:text-neutral-500 truncate block w-full"
                      >
                        {dynamicPrompts[promptIndex % dynamicPrompts.length]}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                )}
                <input
                  type="search"
                  value={filters.query}
                  onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                  placeholder=""
                  aria-label={dynamicPrompts[promptIndex % dynamicPrompts.length]}
                  className="w-full h-12 pl-11 pr-24 rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 shadow-xs text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                />
                <div className="absolute right-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    aria-label="Abrir filtros"
                    className="min-w-[40px] min-h-[40px] rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAiSheetOpen(true)}
                    aria-label="Generar plan con IA"
                    className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">IA</span>
                  </button>
                </div>
              </form>

              {/* Quiet unboxed context & quick mode switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 px-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    className="inline-flex items-center gap-1.5 text-left hover:text-black dark:hover:text-white transition-colors min-h-[32px]"
                    title="Detectar tu pueblo o barrio exacto por GPS"
                  >
                    <MapPin className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
                    <span>
                      Planes +18 ·{' '}
                      {localAreaLabel ||
                        (filters.zone
                          ? `${filters.zone}, ${filters.city === 'Todas' ? 'Madrid' : filters.city}`
                          : filters.city === 'Todas'
                            ? 'Tu zona'
                            : filters.city)}{' '}
                      ·{' '}
                      <strong className="font-mono-tabular text-black dark:text-white">
                        {formatTemp(filters.tempC, settings.tempUnit)}
                      </strong>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 underline underline-offset-2 hover:text-black dark:hover:text-white"
                  >
                    Cambiar pueblo
                  </button>
                </div>
                <div className="flex items-center gap-1 p-1 bg-neutral-200/75 dark:bg-neutral-900 rounded-xl">
                  {(['cualquiera', 'solo', 'amigos', 'gente_nueva'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilters((p) => ({ ...p, companyMode: mode }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        filters.companyMode === mode
                          ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {mode === 'cualquiera' ? 'Todos' : COMPANY_LABELS[mode as CompanyMode]}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Hero Category Cards matching mockup */}
            <HeroCategoryCards onSelectCategory={handleSelectHeroCategory} />

            {/* AI Generator + Express Random Picker Banner */}
            <section className="bg-black dark:bg-neutral-950 border border-neutral-800 rounded-3xl p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-neutral-400">
                  Generador inteligente · +18 sin planes aburridos
                </p>
                <h2 className="font-display text-xl font-bold tracking-tight">
                  ¿No te decides? Crea tu plan con IA o elige al azar
                </h2>
                <p className="text-sm text-neutral-300 max-w-xl">
                  Ajusta zona, presupuesto, tamaño de grupo, temperatura y vibra. Monta una ruta completa o descubre uno al instante.
                </p>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  className="min-h-[48px] px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Dices className="w-4 h-4 text-white" />
                  Sorpréndeme
                </button>
                <button
                  type="button"
                  onClick={() => setIsAiSheetOpen(true)}
                  className="min-h-[48px] px-5 rounded-2xl bg-white hover:bg-neutral-200 text-black font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  Crear con IA
                </button>
              </div>
            </section>

            {/* Open meetups section ("Con gente nueva") */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-black dark:text-white">
                    Quedadas con gente nueva
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                    Planes abiertos publicados por usuarios (+18) para apuntarte directamente
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      setActiveTab('perfil');
                    } else {
                      setOpenPlanSeed(null);
                      setIsCreateOpenModal(true);
                    }
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 text-black dark:text-white" />
                  Abrir plan
                </button>
              </div>

              {!user ? (
                <div className="bg-white dark:bg-neutral-950 rounded-3xl p-5 border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-display text-base font-bold text-black dark:text-white">
                      Conecta con gente nueva en tu zona
                    </p>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">
                      Inicia sesión con Google para ver quedadas abiertas en directo, apuntarte o publicar tu propio plan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="shrink-0 min-h-[46px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4" />
                    Entrar con Google
                  </button>
                </div>
              ) : filteredOpenPlans.length === 0 ? (
                <div className="bg-white dark:bg-neutral-950 rounded-3xl p-6 border border-neutral-200 dark:border-neutral-800 text-center space-y-3">
                  <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                    Todavía no hay quedadas activas con estos filtros
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPlanSeed(null);
                      setIsCreateOpenModal(true);
                    }}
                    className="min-h-[44px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Sé el primero en abrir un plan
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredOpenPlans.slice(0, 6).map((op) => {
                    const asPlan = openPlanToPlan(op);
                    return (
                      <PlanCard
                        key={op.id}
                        plan={asPlan}
                        openPlanMeta={op}
                        currentTempC={filters.tempC}
                        tempUnit={settings.tempUnit}
                        isSaved={savedIds.has(asPlan.id)}
                        isDone={doneIdsSet.has(asPlan.id)}
                        onToggleSave={handleToggleSave}
                        onSelect={(p) => setSelectedPlan({ plan: p, openMeta: op })}
                      />
                    );
                  })}
                </div>
              )}
            </section>

            {/* Curated recommendations by zone (no AI needed) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-black dark:text-white">
                    {filters.zone.trim()
                      ? `Planes en ${filters.zone.trim()}`
                      : filters.city !== 'Todas'
                        ? `Planes en ${filters.city}`
                        : 'Planes destacados por zona'}
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                    Planes listos sin IA adaptados al barrio o ciudad que elijas
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('explorar')}
                  className="text-xs font-semibold text-black dark:text-white hover:opacity-70 min-h-[40px] px-2 whitespace-nowrap"
                >
                  Ver todos
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, zone: '' }))}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    !filters.zone.trim()
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  {filters.city === 'Todas' ? 'Todas las zonas' : `Todo ${filters.city}`}
                </button>
                {getSuggestedZonesForCity(filters.city).map((z) => {
                    const isZoneActive = filters.zone.trim().toLowerCase() === z.toLowerCase();
                    return (
                      <button
                        key={z}
                        type="button"
                        onClick={() =>
                          setFilters((p) => ({ ...p, zone: isZoneActive ? '' : z }))
                        }
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isZoneActive
                            ? 'bg-black dark:bg-white text-white dark:text-black'
                            : 'bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                        }`}
                      >
                        {z}
                      </button>
                    );
                  }
                )}
              </div>

              {filteredPlans.length === 0 ? (
                <div className="bg-white dark:bg-neutral-950 rounded-3xl p-6 border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-black dark:text-white">
                      No hay coincidencias exactas con todos tus filtros activos
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Ajusta presupuesto o temperatura para ver más planes de esta zona.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilters((p) => ({ ...DEFAULT_FILTERS, city: p.city, zone: p.zone }))}
                    className="min-h-[40px] px-4 rounded-xl bg-black dark:bg-white text-white dark:text-black text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Suavizar filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPlans.slice(0, 6).map((plan) => (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      currentTempC={filters.tempC}
                      tempUnit={settings.tempUnit}
                      isSaved={savedIds.has(plan.id)}
                      isDone={doneIdsSet.has(plan.id)}
                      onToggleSave={handleToggleSave}
                      onSelect={(p) => setSelectedPlan({ plan: p, openMeta: null })}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ======================== TAB: EXPLORAR ======================== */}
        {activeTab === 'explorar' && (
          <div className="space-y-5">
            {/* Search & quick adjusters */}
            <div className="bg-white dark:bg-neutral-950 rounded-3xl p-4 sm:p-5 border border-neutral-200 dark:border-neutral-800 space-y-4">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={filters.query}
                    onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                    placeholder="Busca por barrio, tipo de plan o vibra..."
                    className="w-full h-11 pl-10 pr-4 rounded-2xl bg-neutral-50 dark:bg-black border border-neutral-200 dark:border-neutral-800 text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                  />
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 text-black dark:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Filtros {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={handleSurpriseMe}
                    className="min-h-[44px] px-3.5 rounded-2xl bg-neutral-900 dark:bg-neutral-800 hover:bg-neutral-800 dark:hover:bg-neutral-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Dices className="w-4 h-4 text-white" />
                    Al azar
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAiSheetOpen(true)}
                    className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    Generar con IA
                  </button>
                </div>
              </div>

              {/* Horizontal quick adjustable controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl">
                  {(['cualquiera', 'solo', 'amigos', 'gente_nueva'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFilters((p) => ({ ...p, companyMode: m }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                        filters.companyMode === m
                          ? 'bg-black dark:bg-white text-white dark:text-black shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {m === 'cualquiera' ? 'Cualquiera' : COMPANY_LABELS[m as CompanyMode]}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsFilterOpen(true)}
                  className="min-h-[36px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5 font-mono-tabular"
                >
                  <MapPin className="w-3.5 h-3.5 text-black dark:text-white" />
                  {filters.zone ? `${filters.zone}` : filters.city}
                </button>

                <button
                  type="button"
                  onClick={() => setIsFilterOpen(true)}
                  className="min-h-[36px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 font-mono-tabular"
                >
                  {filters.maxPriceEur === 0 ? 'Gratis' : `≤ ${filters.maxPriceEur}€`} ·{' '}
                  {filters.groupSize} pers.
                </button>

                <button
                  type="button"
                  onClick={() => setIsFilterOpen(true)}
                  className="min-h-[36px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1 font-mono-tabular"
                >
                  <Thermometer className="w-3.5 h-3.5 text-black dark:text-white" />
                  {filters.useTempFilter
                    ? formatTemp(filters.tempC, settings.tempUnit)
                    : 'Temp. libre'}
                </button>

                {donePlanIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHideDone((h) => !h)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                      hideDone
                        ? 'bg-black dark:bg-white text-white dark:text-black'
                        : 'bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {hideDone ? 'Ocultando hechos' : 'Ocultar hechos'}
                  </button>
                )}

                {filters.category !== 'todas' && (
                  <button
                    type="button"
                    onClick={() => setFilters((p) => ({ ...p, category: 'todas' }))}
                    className="min-h-[36px] px-3 rounded-xl bg-black dark:bg-white text-white dark:text-black text-xs font-semibold"
                  >
                    {CATEGORY_LABELS[filters.category]} ×
                  </button>
                )}
              </div>

              {/* Quick zone chips in Explorar (zero AI required) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 no-scrollbar">
                <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mr-1 whitespace-nowrap">
                  Zona:
                </span>
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, zone: '' }))}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    !filters.zone.trim()
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  Todas
                </button>
                {getSuggestedZonesForCity(filters.city).map((z) => {
                    const isZoneActive = filters.zone.trim().toLowerCase() === z.toLowerCase();
                    return (
                      <button
                        key={z}
                        type="button"
                        onClick={() =>
                          setFilters((p) => ({ ...p, zone: isZoneActive ? '' : z }))
                        }
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          isZoneActive
                            ? 'bg-black dark:bg-white text-white dark:text-black'
                            : 'bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {z}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Results summary */}
            <div className="flex items-center justify-between gap-2 px-1">
              <p className="text-sm font-semibold text-black dark:text-white">
                {filteredPlans.length + filteredOpenPlans.length} planazos disponibles
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setActiveTab('perfil');
                  } else {
                    setOpenPlanSeed(null);
                    setIsCreateOpenModal(true);
                  }
                }}
                className="text-xs font-semibold text-black dark:text-white hover:opacity-75 inline-flex items-center gap-1 min-h-[40px]"
              >
                <Users className="w-3.5 h-3.5" />
                Publicar quedada abierta
              </button>
            </div>

            {filteredPlans.length === 0 && filteredOpenPlans.length === 0 ? (
              <div className="bg-white dark:bg-neutral-950 rounded-3xl p-8 border border-neutral-200 dark:border-neutral-800 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white flex items-center justify-center mx-auto">
                  <Compass className="w-6 h-6" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h3 className="font-display text-lg font-bold text-black dark:text-white">
                    Ningún plan predeterminado encaja con todos esos filtros
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    La IA puede diseñar un plan único exactamente con tu zona, presupuesto, temperatura y tamaño de grupo.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsAiSheetOpen(true)}
                    className="min-h-[46px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    Generar con IA ahora
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFilters(DEFAULT_FILTERS);
                      setHideDone(false);
                    }}
                    className="min-h-[46px] px-5 rounded-2xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-sm font-semibold"
                  >
                    Restablecer filtros
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOpenPlans.map((op) => {
                  const asPlan = openPlanToPlan(op);
                  return (
                    <PlanCard
                      key={op.id}
                      plan={asPlan}
                      openPlanMeta={op}
                      currentTempC={filters.tempC}
                      tempUnit={settings.tempUnit}
                      isSaved={savedIds.has(asPlan.id)}
                      isDone={doneIdsSet.has(asPlan.id)}
                      onToggleSave={handleToggleSave}
                      onSelect={(p) => setSelectedPlan({ plan: p, openMeta: op })}
                    />
                  );
                })}
                {filteredPlans.map((plan) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    currentTempC={filters.tempC}
                    tempUnit={settings.tempUnit}
                    isSaved={savedIds.has(plan.id)}
                    isDone={doneIdsSet.has(plan.id)}
                    onToggleSave={handleToggleSave}
                    onSelect={(p) => setSelectedPlan({ plan: p, openMeta: null })}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================== TAB: GUARDADOS ======================== */}
        {activeTab === 'guardados' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-black dark:text-white">
                  Tus planazos guardados
                </h1>
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  {user
                    ? 'Sincronizados en tu cuenta entre móvil y ordenador'
                    : 'Guardados en este dispositivo · Entra con Google para sincronizarlos'}
                </p>
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="min-h-[44px] px-4 rounded-2xl bg-black dark:bg-white text-white dark:text-black text-xs font-semibold inline-flex items-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  Sincronizar con Google
                </button>
              )}
            </div>

            {savedPlans.length === 0 ? (
              <div className="bg-white dark:bg-neutral-950 rounded-3xl p-8 border border-neutral-200 dark:border-neutral-800 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 flex items-center justify-center mx-auto">
                  <Bookmark className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <h2 className="font-display text-lg font-bold text-black dark:text-white">
                    Aún no has guardado ningún plan
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    Pulsa el icono de marcador en cualquier plan predeterminado o generado por IA para tenerlo siempre a mano.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('explorar')}
                  className="min-h-[46px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold"
                >
                  Explorar planes
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedPlans.map((plan) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    currentTempC={filters.tempC}
                    tempUnit={settings.tempUnit}
                    isSaved={true}
                    isDone={doneIdsSet.has(plan.id)}
                    onToggleSave={handleToggleSave}
                    onSelect={(p) => setSelectedPlan({ plan: p, openMeta: null })}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================== TAB: PERFIL ======================== */}
        {activeTab === 'perfil' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="bg-white dark:bg-neutral-950 rounded-3xl p-6 border border-neutral-200 dark:border-neutral-800 space-y-5">
              {!user ? (
                <div className="space-y-4 text-center py-4">
                  <div className="w-14 h-14 rounded-2xl bg-black dark:bg-white text-white dark:text-black flex items-center justify-center mx-auto">
                    <Users className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl font-bold text-black dark:text-white">
                      Tu perfil PLANAZO (+18)
                    </h1>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
                      Inicia sesión con Google para guardar tus planes generados con IA, unirte a quedadas con gente nueva y sincronizar tus preferencias.
                    </p>
                  </div>
                  {authError && (
                    <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                      {authError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="min-h-[48px] px-6 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <LogIn className="w-4 h-4" />
                    Continuar con Google
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-neutral-800">
                    <div>
                      <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        Cuenta verificada · +18
                      </p>
                      <h1 className="font-display text-xl font-bold text-black dark:text-white mt-0.5">
                        {profileForm.displayName || user.displayName || 'Explorador'}
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={signOutUser}
                      className="min-h-[42px] px-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Salir
                    </button>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
                      <p className="font-mono-tabular text-xl font-bold text-black dark:text-white">
                        {savedPlans.length}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Guardados</p>
                    </div>
                    <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
                      <p className="font-mono-tabular text-xl font-bold text-black dark:text-white">
                        {donePlanIds.length}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Planes vividos</p>
                    </div>
                    <div className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-3 border border-neutral-200/70 dark:border-neutral-800">
                      <p className="font-mono-tabular text-xl font-bold text-black dark:text-white">
                        {openPlans.filter((o) => o.creatorId === user.uid).length}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Tus quedadas</p>
                    </div>
                  </div>

                  {/* Editable preferences */}
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                          Nombre visible
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={profileForm.displayName}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, displayName: e.target.value }))
                          }
                          className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                          Ciudad habitual
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={profileForm.city}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, city: e.target.value }))
                          }
                          className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                          Barrio / Zona preferida
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={profileForm.preferredZone}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, preferredZone: e.target.value }))
                          }
                          className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                          Presupuesto cómodo (€)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={profileForm.defaultMaxBudget}
                          onChange={(e) =>
                            setProfileForm((p) => ({
                              ...p,
                              defaultMaxBudget: Number(e.target.value),
                            }))
                          }
                          className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-sm text-black dark:text-white font-mono-tabular focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                        Tus vibras favoritas
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(VIBE_LABELS) as Array<keyof typeof VIBE_LABELS>).map((v) => {
                          const active = profileForm.preferredVibes.includes(v);
                          return (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                setProfileForm((p) => ({
                                  ...p,
                                  preferredVibes: active
                                    ? p.preferredVibes.filter((x) => x !== v)
                                    : [...p.preferredVibes, v],
                                }))
                              }
                              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                                active
                                  ? 'bg-black dark:bg-white text-white dark:text-black'
                                  : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                              }`}
                            >
                              {VIBE_LABELS[v]}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={profileForm.isAdultConfirmed}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, isAdultConfirmed: e.target.checked }))
                        }
                        className="mt-0.5 rounded accent-black dark:accent-white w-4 h-4"
                      />
                      <span>
                        Confirmo que soy mayor de 18 años. Todos los planes y quedadas de PLANAZO están orientados exclusivamente a adultos jóvenes (+18).
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={profileSaving}
                        className="min-h-[46px] px-5 rounded-2xl bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black text-sm font-semibold disabled:opacity-60"
                      >
                        {profileSaving ? 'Guardando...' : 'Guardar preferencias'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFilters((p) => ({
                            ...p,
                            city: profileForm.city,
                            zone: profileForm.preferredZone,
                            maxPriceEur: profileForm.defaultMaxBudget,
                          }));
                          setActiveTab('explorar');
                        }}
                        className="min-h-[46px] px-4 rounded-2xl bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white text-xs font-semibold"
                      >
                        Aplicar a mi búsqueda
                      </button>
                      {profileSavedToast && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-black dark:text-white">
                          <CheckCircle2 className="w-4 h-4" />
                          Guardado
                        </span>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* Appearance switcher always accessible in Perfil */}
              <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-black dark:text-white">
                    Apariencia Liquid Glass
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Alterna entre modo blanco luminoso y modo negro puro
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleUpdateSettings({ ...settings, darkMode: false })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                      !darkMode
                        ? 'bg-black text-white shadow-xs'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Blanco
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateSettings({ ...settings, darkMode: true })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                      darkMode
                        ? 'bg-white text-black shadow-xs'
                        : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Negro
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Idea original · Proyecto Zaraobe e Ikasenpresa
                </p>
                <p className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                  Aimar Anda, Aner Aldama y Eneko Abasolo
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB: AJUSTES ======================== */}
        {activeTab === 'ajustes' && (
          <SettingsTab
            settings={settings}
            onChange={handleUpdateSettings}
            onResetDefaults={handleResetSettings}
            city={filters.city}
            zone={filters.zone}
            tempC={filters.tempC}
            onUpdateLocation={(nextCity, nextZone) => {
              setFilters((p) => ({ ...p, city: nextCity, zone: nextZone }));
              const areaLabel = nextZone ? `${nextZone}, ${nextCity}` : nextCity;
              setLocalAreaLabel(areaLabel);
              try {
                localStorage.removeItem('planazo_home_coords');
                localStorage.setItem('planazo_home_area', areaLabel);
              } catch {
                // ignore
              }
              void syncWeatherForZone(nextCity, nextZone);
            }}
            onDetectGps={handleDetectLocation}
            doneCount={donePlanIds.length}
            onClearDoneHistory={() => setDonePlanIds([])}
            weatherLoading={weatherLoading}
            locationStatus={locationStatus}
          />
        )}

        <footer className="mt-10 pt-5 border-t border-neutral-200/80 dark:border-neutral-800/80 text-center space-y-1">
          <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
            PLANAZO · Idea creada por Aimar Anda, Aner Aldama y Eneko Abasolo
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Proyecto de Zaraobe e Ikasenpresa
          </p>
        </footer>
      </main>

      {/* Signature Liquid Glass Floating Bottom Navigation Bar */}
      <LiquidGlassNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        savedCount={savedPlans.length}
        glassIntensity={settings.glassIntensity}
      />

      {/* Sheets & Modals */}
      <FilterSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filters}
        onChange={setFilters}
        onReset={() => {
          setFilters({
            ...DEFAULT_FILTERS,
            companyMode: settings.defaultCompanyMode,
            maxPriceEur: settings.defaultMaxBudget,
          });
          setHideDone(settings.defaultHideDone);
        }}
        onDetectLocation={handleDetectLocation}
        onFetchLiveWeather={handleFetchLiveWeather}
        onSelectLocation={handleSelectCustomLocation}
        onTriggerAi={() => setIsAiSheetOpen(true)}
        weatherLoading={weatherLoading}
        locationStatus={locationStatus}
        tempUnit={settings.tempUnit}
      />

      <AiGeneratorSheet
        isOpen={isAiSheetOpen}
        onClose={() => setIsAiSheetOpen(false)}
        filters={filters}
        onOpenFilters={() => setIsFilterOpen(true)}
        defaultRouteMode={settings.defaultAiRouteMode}
        defaultCount={settings.defaultAiCount}
        aiTone={settings.aiTone}
        tempUnit={settings.tempUnit}
        onPlansGenerated={(newPlans) => {
          setAiPlans((prev) => [...newPlans, ...prev]);
          setActiveTab('explorar');
          if (newPlans[0]) {
            setSelectedPlan({ plan: newPlans[0], openMeta: null });
          }
        }}
      />

      <PlanDetailModal
        plan={selectedPlan?.plan || null}
        openPlanMeta={selectedPlan?.openMeta || null}
        isSaved={selectedPlan ? savedIds.has(selectedPlan.plan.id) : false}
        isDone={selectedPlan ? doneIdsSet.has(selectedPlan.plan.id) : false}
        currentUser={user}
        onClose={() => setSelectedPlan(null)}
        onToggleSave={handleToggleSave}
        onToggleDone={handleToggleDone}
        onRerollSurprise={selectedPlan?.isSurprise ? handleSurpriseMe : undefined}
        onMakeOpenPlan={(plan) => {
          setSelectedPlan(null);
          if (!user) {
            setActiveTab('perfil');
          } else {
            setOpenPlanSeed(plan);
            setIsCreateOpenModal(true);
          }
        }}
        onRequireSignIn={() => {
          setSelectedPlan(null);
          setActiveTab('perfil');
        }}
      />

      <CreateOpenPlanModal
        isOpen={isCreateOpenModal}
        seedPlan={openPlanSeed}
        currentUser={user}
        onClose={() => setIsCreateOpenModal(false)}
        onCreated={() => setActiveTab('explorar')}
        onRequireSignIn={() => {
          setIsCreateOpenModal(false);
          setActiveTab('perfil');
        }}
      />
    </div>
    </MotionConfig>
  );
}
