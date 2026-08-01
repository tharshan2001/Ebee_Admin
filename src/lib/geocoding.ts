const GEOCODE_CACHE_KEY = 'geocode_cache_v1';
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

let requestQueue: Array<() => void> = [];
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL_MS = 1000;

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    requestQueue.push(async () => {
      try {
        const result = await fn();
        resolve(result);
      } catch (err) {
        reject(err);
      }
    });
    processQueue();
  });
}

async function processQueue(): Promise<void> {
  while (requestQueue.length > 0) {
    const now = Date.now();
    const wait = Math.max(0, MIN_REQUEST_INTERVAL_MS - (now - lastRequestTime));
    if (wait > 0) {
      await new Promise(r => setTimeout(r, wait));
    }
    lastRequestTime = Date.now();
    const job = requestQueue.shift();
    if (job) await job();
  }
}

export async function geocodeAddress(address: string): Promise<[number, number] | null> {
  if (!address || address.trim().length === 0) return null;

  const cache = readCache();
  const key = cacheKey(address);
  if (cache[key]) {
    return cache[key].coords;
  }

  const query = encodeURIComponent(`${address}, Sri Lanka`);
  const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&countrycodes=lk`;

  return enqueue(async () => {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'EbeeDispatchApp/1.0',
        },
      });
      if (!response.ok) throw new Error(`Geocoding failed: ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('No results');
      }
      const lat = parseFloat(data[0].lat);
      const lon = parseFloat(data[0].lon);
      if (isNaN(lat) || isNaN(lon)) throw new Error('Invalid coordinates');
      const coords: [number, number] = [lon, lat];
      const entry: CacheEntry = { coords, timestamp: Date.now() };
      const updatedCache = readCache();
      updatedCache[key] = entry;
      writeCache(updatedCache);
      return coords;
    } catch (err) {
      console.warn('[geocoding] Failed to geocode address:', address, err);
      return null;
    }
  });
}

export function geocodeAddressSync(address: string): [number, number] | null {
  if (!address || address.trim().length === 0) return null;
  const cache = readCache();
  const key = cacheKey(address);
  if (cache[key]) return cache[key].coords;
  return null;
}

export { FALLBACK_COORDS };
