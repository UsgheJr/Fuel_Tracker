import { LocalStorageService } from '../../../shared/services/storage/localStorageService';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

const GEOCODE_CACHE_KEY = 'triply_osm_geocode_cache_v1';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';
const MIN_REQUEST_INTERVAL_MS = 1100;

// Coordinate note pre-caricate per risposta immediata
const SEED_COORDINATES: Record<string, GeoCoordinates> = {
  fisciano: { lat: 40.7736, lng: 14.7915 },
  'università degli studi di salerno': { lat: 40.7736, lng: 14.7915 },
};

let lastRequestTimestamp = 0;

function normalizeKey(address: string): string {
  return address.trim().toLowerCase();
}

function readCache(): Record<string, GeoCoordinates | null> {
  return LocalStorageService.get<Record<string, GeoCoordinates | null>>(GEOCODE_CACHE_KEY) || {};
}

function writeCache(cache: Record<string, GeoCoordinates | null>): void {
  LocalStorageService.set(GEOCODE_CACHE_KEY, cache);
}

async function waitForRateLimit(): Promise<void> {
  const elapsed = Date.now() - lastRequestTimestamp;
  if (elapsed < MIN_REQUEST_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed));
  }
  lastRequestTimestamp = Date.now();
}

export async function resolveAddressCoordinates(
  rawAddress: string
): Promise<GeoCoordinates | null> {
  const key = normalizeKey(rawAddress);
  if (!key) return null;

  for (const [seedKey, coords] of Object.entries(SEED_COORDINATES)) {
    if (key === seedKey || key.includes(seedKey)) {
      return coords;
    }
  }

  const cache = readCache();
  if (Object.prototype.hasOwnProperty.call(cache, key)) {
    return cache[key];
  }

  try {
    await waitForRateLimit();
    const url = `${NOMINATIM_BASE_URL}/search?format=json&limit=1&q=${encodeURIComponent(rawAddress)}`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) return null;

    const results = (await response.json()) as Array<{ lat: string; lon: string }>;
    const first = results[0];
    const resolved: GeoCoordinates | null = first
      ? { lat: Number.parseFloat(first.lat), lng: Number.parseFloat(first.lon) }
      : null;

    writeCache({ ...readCache(), [key]: resolved });
    return resolved;
  } catch {
    return null;
  }
}

export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number
): Promise<string | null> {
  try {
    await waitForRateLimit();
    const url = `${NOMINATIM_BASE_URL}/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) return null;

    const data = (await response.json()) as {
      address?: {
        road?: string;
        suburb?: string;
        town?: string;
        city?: string;
        village?: string;
      };
      display_name?: string;
    };

    const addr = data.address;
    if (addr) {
      const locality = addr.town || addr.city || addr.village || addr.suburb;
      if (addr.road && locality) return `${addr.road}, ${locality}`;
      if (locality) return locality;
    }

    return data.display_name ? data.display_name.split(',').slice(0, 2).join(',').trim() : null;
  } catch {
    return null;
  }
}