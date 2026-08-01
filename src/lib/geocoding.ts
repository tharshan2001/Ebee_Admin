import { searchCities, getCityCoordinates } from 'sri-lanka-postal-locations';

const GEOCODE_CACHE_KEY = 'geocode_cache_v2';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface CacheEntry {
  coords: [number, number];
  timestamp: number;
}

const FALLBACK_COORDS: [number, number] = [79.8612, 6.9271];

function readCache(): Record<string, CacheEntry> {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const now = Date.now();
    for (const key of Object.keys(parsed)) {
      if (now - parsed[key].timestamp > CACHE_TTL_MS) {
        delete parsed[key];
      }
    }
    return parsed;
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, CacheEntry>): void {
  try {
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // localStorage full or unavailable
  }
}

function cacheKey(address: string): string {
  return address.trim().toLowerCase();
}

function saveToCache(address: string, coords: [number, number]): void {
  const entry: CacheEntry = { coords, timestamp: Date.now() };
  const updatedCache = readCache();
  updatedCache[cacheKey(address)] = entry;
  writeCache(updatedCache);
}

function extractSriLankaCity(address: string): string | null {
  const parts = address.split(',').map(p => p.trim());
  for (let i = 0; i < parts.length; i++) {
    const query = parts[i];
    if (query.length < 3) continue;
    const results = searchCities(query, 3);
    if (results.length > 0) {
      return results[0].name_en;
    }
  }
  return null;
}

async function photonGeocode(address: string): Promise<[number, number] | null> {
  const query = encodeURIComponent(address);
  const url = `https://photon.komoot.io/api/0.1/search?q=${query}&limit=1&lang=en`;

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'EbeeDispatchApp/1.0' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data?.features || data.features.length === 0) return null;
    const [lon, lat] = data.features[0].geometry.coordinates;
    if (isNaN(lat) || isNaN(lon)) return null;
    return [lon, lat];
  } catch {
    return null;
  }
}

async function postalGeocode(address: string): Promise<[number, number] | null> {
  const cityName = extractSriLankaCity(address);
  if (!cityName) return null;

  const results = searchCities(cityName, 1);
  if (results.length === 0) return null;

  const coords = getCityCoordinates(results[0]);
  if (!coords) return null;

  return [coords.longitude, coords.latitude];
}

export async function geocodeAddress(address: string): Promise<[number, number] | null> {
  if (!address || address.trim().length === 0) return null;

  const cache = readCache();
  const key = cacheKey(address);
  if (cache[key]) {
    return cache[key].coords;
  }

  let coords: [number, number] | null = null;

  // Try Photon (OSM-based, free) first
  coords = await photonGeocode(address);

  // Fall back to Sri Lanka postal database (city-level accuracy)
  if (!coords) {
    coords = await postalGeocode(address);
  }

  if (coords) {
    saveToCache(address, coords);
    return coords;
  }

  console.warn('[geocoding] Failed to geocode address:', address);
  return null;
}

export function geocodeAddressSync(address: string): [number, number] | null {
  if (!address || address.trim().length === 0) return null;
  const cache = readCache();
  const key = cacheKey(address);
  if (cache[key]) return cache[key].coords;
  return null;
}

export { FALLBACK_COORDS };
