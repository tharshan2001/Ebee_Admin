import type { SriLankaCity } from 'sri-lanka-postal-locations';

export type LngLat = [number, number];

/**
 * The middle of a Sri Lankan town, from the postal list that ships with the app: no address leaves the
 * browser. Null unless the name matches inside that district, so a namesake elsewhere is never used.
 */
export async function findTown(city: string, district: string | null): Promise<LngLat | null> {
  const { getCityCoordinates, searchCities, searchCitiesInDistrict } = await import('sri-lanka-postal-locations');
  const name = city.trim().toLowerCase();
  if (name.length < 3) return null;
  const found = district ? searchCitiesInDistrict(district, city.trim()) : searchCities(city.trim(), 5);
  const town = found.find((c: SriLankaCity) => c.name_en.toLowerCase() === name);
  const at = town && getCityCoordinates(town);
  return at ? [at.longitude, at.latitude] : null;
}
