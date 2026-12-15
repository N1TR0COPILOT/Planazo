export type PlanCategory =
  | 'cerca'
  | 'eventos'
  | 'gastronomia'
  | 'rooftops'
  | 'aire_libre'
  | 'cultura';

export type CompanyMode = 'solo' | 'amigos' | 'gente_nueva';

export type TimeOfDay = 'manana' | 'tarde' | 'sunset' | 'noche' | 'madrugada';

export type VibeType = 'chill' | 'social' | 'intenso' | 'creativo';

export type EnvironmentType = 'interior' | 'exterior' | 'mixto';

export type DurationFilter = 'cualquiera' | 'express' | 'media' | 'largo';

export type WeatherCondition = 'cualquiera' | 'soleado' | 'templado' | 'frio' | 'lluvia';

export type TabId = 'inicio' | 'explorar' | 'guardados' | 'perfil' | 'ajustes';

export type GlassIntensity = 'sutil' | 'clasico' | 'intenso';

export type TempUnit = 'C' | 'F';

export type AiTone = 'equilibrado' | 'underground' | 'espontaneo';

export interface AppSettings {
  darkMode: boolean;
  glassIntensity: GlassIntensity;
  reduceMotion: boolean;
  tempUnit: TempUnit;
  rotateSearchPrompt: boolean;
  defaultCompanyMode: CompanyMode | 'cualquiera';
  defaultMaxBudget: number;
  defaultHideDone: boolean;
  defaultAiRouteMode: boolean;
  defaultAiCount: 1 | 2 | 3;
  aiTone: AiTone;
  isAdultConfirmed: boolean;
}

export interface Plan {
  id: string;
  title: string;
  subtitle: string;
  category: PlanCategory;
  companyMode: CompanyMode;
  supportedModes?: CompanyMode[];
  zone: string;
  city: string;
  priceEur: number;
  priceLabel: string;
  minGroup: number;
  maxGroup: number;
  tempMinC: number;
  tempMaxC: number;
  timeOfDay: TimeOfDay;
  durationLabel: string;
  durationMinutes?: number;
  vibe: VibeType;
  environment: EnvironmentType;
  description: string;
  itinerary: string[];
  insiderTip: string;
  imageKey: PlanCategory;
  extras?: string[];
  isAiGenerated?: boolean;
}

export interface OpenPlan {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  category: PlanCategory;
  zone: string;
  city: string;
  priceEur: number;
  priceLabel: string;
  maxSpots: number;
  attendeeCount: number;
  tempMinC: number;
  tempMaxC: number;
  timeOfDay: TimeOfDay;
  durationLabel: string;
  vibe: VibeType;
  environment: EnvironmentType;
  description: string;
  itinerary: string[];
  meetupSpot: string;
  scheduledDateLabel: string;
  imageKey: PlanCategory;
  status: 'open' | 'full' | 'closed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlanFilters {
  query: string;
  city: string;
  zone: string;
  category: PlanCategory | 'todas';
  companyMode: CompanyMode | 'cualquiera';
  groupSize: number;
  maxPriceEur: number;
  tempC: number;
  useTempFilter: boolean;
  weatherCondition: WeatherCondition;
  timeOfDay: TimeOfDay | 'cualquiera';
  vibe: VibeType | 'cualquiera';
  environment: EnvironmentType | 'cualquiera';
  duration: DurationFilter;
  extras: string[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  city: string;
  preferredZone: string;
  defaultMaxBudget: number;
  preferredVibes: string[];
  isAdultConfirmed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CATEGORY_LABELS: Record<PlanCategory, string> = {
  cerca: 'Planes cerca de ti',
  eventos: 'Eventos',
  gastronomia: 'Gastronomía',
  rooftops: 'Rooftops & Noche',
  aire_libre: 'Aire libre',
  cultura: 'Cultura & Vinilos',
};

export const COMPANY_LABELS: Record<CompanyMode, string> = {
  solo: 'Solo',
  amigos: 'Con amigos',
  gente_nueva: 'Con gente nueva',
};

export const TIME_LABELS: Record<TimeOfDay, string> = {
  manana: 'Mañana',
  tarde: 'Tarde',
  sunset: 'Atardecer',
  noche: 'Noche',
  madrugada: 'Madrugada',
};

export const VIBE_LABELS: Record<VibeType, string> = {
  chill: 'Chill & Estético',
  social: 'Social & Dinámico',
  intenso: 'Intenso & Nocturno',
  creativo: 'Creativo & Cultural',
};

export const ENVIRONMENT_LABELS: Record<EnvironmentType, string> = {
  interior: 'Interior',
  exterior: 'Exterior',
  mixto: 'Mixto',
};

export const EXTRAS_OPTIONS = [
  { id: 'sin_alcohol', label: 'Opciones sin alcohol' },
  { id: 'pet_friendly', label: 'Pet-friendly' },
  { id: 'transporte_publico', label: 'Metro / Bus cerca' },
  { id: 'sin_reserva', label: 'Espontáneo (sin reserva)' },
  { id: 'musica_en_vivo', label: 'Música en vivo / DJ' },
] as const;

export const CATEGORY_IMAGES: Record<PlanCategory, string> = {
  cerca: '/src/assets/images/planazo_cerca_de_ti_1797362358023.jpg',
  eventos: '/src/assets/images/planazo_eventos_1797362357586.jpg',
  gastronomia: '/src/assets/images/planazo_gastronomia_1797362357503.jpg',
  rooftops: '/src/assets/images/planazo_rooftop_noche_1797362358612.jpg',
  aire_libre: '/src/assets/images/planazo_aire_libre_1797362358827.jpg',
  cultura: '/src/assets/images/planazo_arte_cultura_1797362359211.jpg',
};
