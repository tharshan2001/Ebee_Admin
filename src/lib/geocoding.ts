import { searchCities, getCityCoordinates } from 'sri-lanka-postal-locations';

const GEOCODE_CACHE_KEY = 'geocode_cache_v3';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface Pin {
  coords: [number, number];
  /** Found the house or street. Otherwise only the area or town. */
  exact: boolean;
}

interface CacheEntry extends Pin {
  timestamp: number;
}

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

function saveToCache(address: string, pin: Pin): void {
  const entry: CacheEntry = { ...pin, timestamp: Date.now() };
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

async function photonGeocode(address: string): Promise<Pin | null> {
  const query = encodeURIComponent(address);
  const url = `https://photon.komoot.io/api/0.1/search?q=${query}&limit=1&lang=en`;

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'EbeeDispatchApp/1.0' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data?.features || data.features.length === 0) return null;
    const { geometry, properties } = data.features[0];
    const [lon, lat] = geometry.coordinates;
    // A namesake abroad is worse than the town fallback.
    if (isNaN(lat) || isNaN(lon) || properties?.countrycode !== 'LK') return null;
    return { coords: [lon, lat], exact: ['house', 'street'].includes(properties.type) };
  } catch {
    return null;
  }
}

async function postalGeocode(address: string): Promise<Pin | null> {
  const cityName = extractSriLankaCity(address);
  if (!cityName) return null;

  const results = searchCities(cityName, 1);
  if (results.length === 0) return null;

  const coords = getCityCoordinates(results[0]);
  if (!coords) return null;

  return { coords: [coords.longitude, coords.latitude], exact: false };
}

/** Null when the address cannot be placed at all; there is then no pin to show. */
export async function geocodeAddress(address: string): Promise<Pin | null> {
  if (!address || address.trim().length === 0) return null;

  const cached = readCache()[cacheKey(address)];
  if (cached) return cached;

  // Photon (OSM) first, then the Sri Lanka postal database, which is town-level
  const pin = (await photonGeocode(address)) ?? (await postalGeocode(address));
  if (pin) saveToCache(address, pin);
  else console.warn('[geocoding] Failed to geocode address:', address);
  return pin;
}
