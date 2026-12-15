import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface GeneratePlanRequest {
  query?: string;
  city?: string;
  zone?: string;
  companyMode?: 'solo' | 'amigos' | 'gente_nueva' | 'cualquiera';
  groupSize?: number;
  maxPriceEur?: number;
  tempC?: number;
  weatherCondition?: 'soleado' | 'templado' | 'frio' | 'lluvia' | 'cualquiera';
  timeOfDay?: 'manana' | 'tarde' | 'sunset' | 'noche' | 'madrugada' | 'cualquiera';
  vibe?: 'chill' | 'social' | 'intenso' | 'creativo' | 'cualquiera';
  environment?: 'interior' | 'exterior' | 'mixto' | 'cualquiera';
  duration?: 'express' | 'media' | 'largo' | 'cualquiera';
  extras?: string[];
  count?: number;
  routeMode?: boolean;
  aiTone?: 'equilibrado' | 'underground' | 'espontaneo';
}

const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  Madrid: { lat: 40.4168, lon: -3.7038 },
  Barcelona: { lat: 41.3874, lon: 2.1686 },
  Valencia: { lat: 39.4699, lon: -0.3763 },
  Sevilla: { lat: 37.3891, lon: -5.9845 },
  Bilbao: { lat: 43.263, lon: -2.935 },
  Málaga: { lat: 36.7213, lon: -4.4214 },
};

const BIG_CITIES_SET = new Set([
  'madrid',
  'barcelona',
  'valencia',
  'sevilla',
  'bilbao',
  'málaga',
  'malaga',
  'granada',
  'san sebastián',
  'san sebastian',
  'donostia',
  'zaragoza',
  'alicante',
  'palma',
]);

app.get('/api/location/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2600);
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=7&language=es`;
    const geoRes = await fetch(url, { signal: controller.signal });
    if (!geoRes.ok) {
      res.json({ results: [] });
      return;
    }
    const geoJson = (await geoRes.json()) as {
      results?: Array<{
        id?: number;
        name: string;
        latitude: number;
        longitude: number;
        country?: string;
        country_code?: string;
        admin1?: string;
        admin2?: string;
        population?: number;
      }>;
    };
    const items = (geoJson.results ?? []).map((item) => ({
      id: item.id ?? `${item.latitude}_${item.longitude}`,
      name: item.name,
      province: item.admin2 || item.admin1 || '',
      region: item.admin1 || '',
      country: item.country || '',
      countryCode: item.country_code || '',
      lat: item.latitude,
      lon: item.longitude,
      population: item.population ?? null,
      isSmallTown:
        (typeof item.population === 'number' && item.population < 50000) ||
        !BIG_CITIES_SET.has(item.name.toLowerCase()),
    }));
    // Prioritize Spanish locations first when searching in Spanish, preserving relevance order within each group
    items.sort((a, b) => {
      const aEs = a.countryCode === 'ES' ? 0 : 1;
      const bEs = b.countryCode === 'ES' ? 0 : 1;
      return aEs - bEs;
    });
    res.json({ results: items.slice(0, 6) });
  } catch {
    res.json({ results: [] });
  } finally {
    clearTimeout(timer);
  }
});

app.get('/api/weather', async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : 'Madrid';
  const zone = typeof req.query.zone === 'string' ? req.query.zone.trim() : '';
  const latParam = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
  const lonParam = typeof req.query.lon === 'string' ? Number(req.query.lon) : NaN;

  let coords: { lat: number; lon: number } | null =
    Number.isFinite(latParam) && Number.isFinite(lonParam)
      ? { lat: latParam, lon: lonParam }
      : null;
  let resolvedName = zone ? `${zone}, ${city}` : city;
  let locality = city === 'Todas' ? '' : city;
  let subArea = zone;
  let province = '';
  let isSmallTown = Boolean(locality && !BIG_CITIES_SET.has(locality.toLowerCase()));

  try {
    if (coords) {
      // Reverse geocode exact village, town, hamlet, or neighborhood from GPS coordinates
      const revController = new AbortController();
      const revTimer = setTimeout(() => revController.abort(), 2500);
      try {
        const revUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lon}&zoom=14&accept-language=es`;
        const revRes = await fetch(revUrl, {
          signal: revController.signal,
          headers: { 'User-Agent': 'PlanazoApp/1.0 (+https://planazo.app)' },
        });
        if (revRes.ok) {
          const revJson = (await revRes.json()) as {
            name?: string;
            address?: {
              hamlet?: string;
              village?: string;
              town?: string;
              municipality?: string;
              city?: string;
              suburb?: string;
              neighbourhood?: string;
              quarter?: string;
              province?: string;
              county?: string;
              state?: string;
            };
          };
          const addr = revJson.address ?? {};
          const detectedLocality =
            addr.village ||
            addr.town ||
            addr.hamlet ||
            addr.municipality ||
            addr.city ||
            revJson.name ||
            '';
          const detectedSubArea =
            addr.neighbourhood || addr.suburb || addr.quarter || '';
          const detectedProvince = addr.province || addr.county || addr.state || '';

          if (detectedLocality) {
            locality = detectedLocality;
            subArea =
              detectedSubArea &&
              detectedSubArea.toLowerCase() !== detectedLocality.toLowerCase()
                ? detectedSubArea
                : '';
            province = detectedProvince;
            isSmallTown = Boolean(
              addr.village ||
                addr.town ||
                addr.hamlet ||
                (!addr.city && addr.municipality) ||
                !BIG_CITIES_SET.has(detectedLocality.toLowerCase())
            );
            resolvedName = subArea ? `${subArea}, ${locality}` : locality;
          }
        }
      } catch {
        // Reverse geocoding fallback silently keeps coordinates
      } finally {
        clearTimeout(revTimer);
      }
    } else {
      const searchTerms = zone ? [`${zone} ${city}`, city] : [city];
      for (const term of searchTerms) {
        if (!term || term === 'Todas') continue;
        const geoController = new AbortController();
        const geoTimer = setTimeout(() => geoController.abort(), 2200);
        try {
          const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=3&language=es`;
          const geoRes = await fetch(geoUrl, { signal: geoController.signal });
          if (geoRes.ok) {
            const geoJson = (await geoRes.json()) as {
              results?: Array<{
                latitude: number;
                longitude: number;
                name: string;
                admin1?: string;
                admin2?: string;
                country_code?: string;
                population?: number;
              }>;
            };
            const first =
              geoJson.results?.find((r) => r.country_code === 'ES') ??
              geoJson.results?.[0];
            if (first) {
              coords = { lat: first.latitude, lon: first.longitude };
              locality = first.name;
              province = first.admin2 || first.admin1 || '';
              resolvedName = zone ? `${zone}, ${first.name}` : first.name;
              isSmallTown =
                (typeof first.population === 'number' && first.population < 50000) ||
                !BIG_CITIES_SET.has(first.name.toLowerCase());
              break;
            }
          }
        } finally {
          clearTimeout(geoTimer);
        }
      }
    }

    if (!coords) {
      coords = CITY_COORDS[city] ?? CITY_COORDS.Madrid;
      resolvedName = city === 'Todas' ? 'Madrid' : city;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,weather_code`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const tempC = Math.round(data.current?.temperature_2m ?? 20);
    const code = data.current?.weather_code ?? 0;
    const isRain = code >= 51;
    const condition = isRain
      ? 'lluvia'
      : tempC >= 24
        ? 'soleado'
        : tempC <= 12
          ? 'frio'
          : 'templado';
    res.json({
      tempC,
      condition,
      resolvedName,
      locality,
      subArea,
      province,
      isSmallTown,
      live: true,
    });
  } catch {
    res.json({
      tempC: 21,
      condition: 'templado',
      resolvedName,
      locality,
      subArea,
      province,
      isSmallTown,
      live: false,
    });
  }
});

app.post('/api/plans/generate', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'Falta configurar GEMINI_API_KEY en el servidor para generar planes con IA.',
    });
    return;
  }

  const body = (req.body ?? {}) as GeneratePlanRequest;
  const city = (body.city || 'Madrid').slice(0, 60);
  const zone = (body.zone || 'Centro / Zona de moda').slice(0, 60);
  const companyMode = body.companyMode || 'cualquiera';
  const groupSize = Math.min(Math.max(Number(body.groupSize) || 2, 1), 20);
  const maxPriceEur = Math.min(Math.max(Number(body.maxPriceEur) ?? 30, 0), 500);
  const tempC = Math.min(Math.max(Number(body.tempC) ?? 20, -10), 45);
  const weatherCondition = body.weatherCondition || 'cualquiera';
  const timeOfDay = body.timeOfDay || 'cualquiera';
  const vibe = body.vibe || 'cualquiera';
  const environment = body.environment || 'cualquiera';
  const duration = body.duration || 'cualquiera';
  const extras = Array.isArray(body.extras) ? body.extras.slice(0, 8) : [];
  const count = Math.min(Math.max(Number(body.count) || 2, 1), 3);
  const routeMode = Boolean(body.routeMode);
  const aiTone = body.aiTone || 'equilibrado';
  const userQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 280) : '';

  const aiToneInstruction =
    aiTone === 'underground'
      ? 'Alternativo / Indie: prioriza escenas locales independientes, bares ocultos, colectivos creativos, salas pequeñas y cero sitios turísticos masivos.'
      : aiTone === 'espontaneo'
        ? 'Espontáneo para hoy: prioriza ideas sin reserva previa, accesibles sobre la marcha y con entrada libre o lista rápida.'
        : 'Equilibrado: mezcla sitios auténticos, dinámicos y muy apetecibles.';

  const systemInstruction = `Eres el director creativo urbano de PLANAZO, una app para gente joven mayor de edad (+18, entre 18 y 35 años) que busca planes dinámicos, con estilo y cero aburridos.

REGLAS ESTRICTAS DE CONTENIDO:
1. Público exclusivamente +18: el tono y las propuestas deben ser maduros, frescos, contemporáneos y urbanos (bares de escucha en vinilo, rooftops al atardecer, rutas gastronómicas callejeras, cafés de especialidad + galería independiente, conciertos indie/electrónica, clubes, sesiones de boulder + craft beer, paddle surf al amanecer, cine en VOSE + ramen nocturno, cerámica con vino natural, mercados de diseño).
2. PROHIBIDO ABSOLUTAMENTE: nada de jinkanas, gymkanas, búsquedas del tesoro, juegos de mesa, trivial, dinámicas de campamento, juegos en grupo ni planes infantiles o aburridos.
3. Ajusta cada plan con precisión a los filtros recibidos:
   - Ciudad y barrio/zona realistas y coherentes.
   - Precio por persona <= ${maxPriceEur} EUR (si es 0, debe ser 100% gratis).
   - Tamaño de grupo compatible con ${groupSize} persona(s) y modo de compañía "${companyMode}".
   - Temperatura actual/deseada (${tempC}°C) y clima "${weatherCondition}": si llueve o hace frío, prioriza interiores con ambiente o plan mixto resguardado; si hace calor o sol, terrazas, agua o tarde-noche.
4. Responde únicamente en español natural de España, directo y sin clichés corporativos.`;

  const prompt = `Genera exactamente ${routeMode ? 1 : count} ${
    routeMode
      ? 'RUTA COMPLETA ENCADENADA de 4 a 5 paradas progresivas (previa, plan fuerte y remate en la misma zona)'
      : 'plan(es) diferente(s) y muy apetecible(s)'
  } con estos parámetros:
- Petición del usuario: ${userQuery || 'Sorpréndeme con algo auténtico y dinámico por la zona'}
- Ciudad: ${city}
- Zona / Barrio: ${zone}
- Modo de compañía: ${companyMode} (solo = planazo para disfrutar por tu cuenta sin sentirte raro; amigos = plan social con colegas; gente_nueva = plan perfecto para romper el hielo de forma natural sin juegos)
- Tamaño del grupo: ${groupSize} persona(s)
- Presupuesto máximo por persona: ${maxPriceEur} €
- Temperatura: ${tempC}°C (clima: ${weatherCondition})
- Momento del día: ${timeOfDay}
- Vibra buscada: ${vibe}
- Entorno: ${environment}
- Duración: ${duration}
- Extras requeridos: ${extras.length > 0 ? extras.join(', ') : 'ninguno especial'}
- Estilo / Tono preferido: ${aiToneInstruction}

Asegúrate de usar solo los valores enum exactos para category ('cerca' | 'eventos' | 'gastronomia' | 'rooftops' | 'aire_libre' | 'cultura'), companyMode ('solo' | 'amigos' | 'gente_nueva'), timeOfDay ('manana' | 'tarde' | 'sunset' | 'noche' | 'madrugada'), vibe ('chill' | 'social' | 'intenso' | 'creativo') y environment ('interior' | 'exterior' | 'mixto').`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            plans: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string', description: 'Título atractivo y corto (máx 65 caracteres).' },
                  subtitle: { type: 'string', description: 'Gancho de 1 frase con el mood del plan.' },
                  category: {
                    type: 'string',
                    enum: ['cerca', 'eventos', 'gastronomia', 'rooftops', 'aire_libre', 'cultura'],
                  },
                  companyMode: {
                    type: 'string',
                    enum: ['solo', 'amigos', 'gente_nueva'],
                  },
                  zone: { type: 'string', description: 'Barrio o zona específica dentro de la ciudad.' },
                  city: { type: 'string' },
                  priceEur: { type: 'number', description: 'Coste aproximado por persona en euros.' },
                  priceLabel: { type: 'string', description: 'Ej: Gratis, ~12€, 20-25€' },
                  minGroup: { type: 'integer' },
                  maxGroup: { type: 'integer' },
                  tempMinC: { type: 'integer' },
                  tempMaxC: { type: 'integer' },
                  timeOfDay: {
                    type: 'string',
                    enum: ['manana', 'tarde', 'sunset', 'noche', 'madrugada'],
                  },
                  durationLabel: { type: 'string', description: 'Ej: 2h 30m, 3-4h' },
                  vibe: {
                    type: 'string',
                    enum: ['chill', 'social', 'intenso', 'creativo'],
                  },
                  environment: {
                    type: 'string',
                    enum: ['interior', 'exterior', 'mixto'],
                  },
                  description: { type: 'string', description: 'Descripción vívida del plan (2-3 frases).' },
                  itinerary: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '3 a 5 pasos concretos con horarios o paradas reales.',
                  },
                  insiderTip: { type: 'string', description: 'Truco local o detalle clave para aprovecharlo al máximo.' },
                  extras: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: [
                  'title',
                  'subtitle',
                  'category',
                  'companyMode',
                  'zone',
                  'city',
                  'priceEur',
                  'priceLabel',
                  'minGroup',
                  'maxGroup',
                  'tempMinC',
                  'tempMaxC',
                  'timeOfDay',
                  'durationLabel',
                  'vibe',
                  'environment',
                  'description',
                  'itinerary',
                  'insiderTip',
                  'extras',
                ],
              },
            },
          },
          required: ['plans'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'La IA no devolvió respuesta. Inténtalo de nuevo.' });
      return;
    }

    const parsed = JSON.parse(rawText) as { plans?: Array<Record<string, unknown>> };
    const generated = Array.isArray(parsed.plans) ? parsed.plans : [];
    res.json({ plans: generated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error inesperado al generar el plan.';
    console.error('Gemini plan generation error:', message);
    res.status(502).json({ error: `No se pudo generar el plan con IA: ${message}` });
  }
});

async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PLANAZO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
