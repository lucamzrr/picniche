import { getCategory } from '../data/categories';
import { getCity } from '../data/cities';
import type { CategoryId, CityId, LatLng, Spot } from '../types';
import { distanceKm, NEARBY_RADIUS_KM } from './geo';

export interface Filters {
  cityId: CityId;
  /** `nearby` = mode « Autour de moi » (tri par distance, rayon limité). */
  mode: 'city' | 'nearby';
  query: string;
  categories: CategoryId[];
  viralOnly: boolean;
}

export interface SpotResult {
  spot: Spot;
  distanceKm: number | null;
}

/** Minuscules sans accents ni apostrophes typographiques, pour une recherche tolérante. */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .trim();

function haystack(spot: Spot): string {
  return normalize(
    [
      spot.name,
      spot.area,
      getCity(spot.city).name,
      getCategory(spot.category).label,
      spot.moods.join(' '),
      spot.description,
      spot.address,
    ].join(' '),
  );
}

export function matchesQuery(spot: Spot, query: string): boolean {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const text = haystack(spot);
  return terms.every((t) => text.includes(t));
}

export function applyFilters(spots: Spot[], f: Filters, userPos: LatLng | null): SpotResult[] {
  const results = spots
    .filter((s) => (f.mode === 'nearby' && userPos ? true : s.city === f.cityId))
    .filter((s) => f.categories.length === 0 || f.categories.includes(s.category))
    .filter((s) => !f.viralOnly || s.tiktok?.viral)
    .filter((s) => matchesQuery(s, f.query))
    .map((spot) => ({ spot, distanceKm: userPos ? distanceKm(userPos, spot.coords) : null }));

  if (f.mode === 'nearby' && userPos) {
    return results
      .filter((r) => (r.distanceKm ?? Infinity) <= NEARBY_RADIUS_KM)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }
  // En mode ville : les spots avec photo d'abord (ordre éditorial conservé), puis tri par distance si connue.
  return results.sort((a, b) => {
    if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
    return Number(b.spot.photos.length > 0) - Number(a.spot.photos.length > 0);
  });
}

export const hasActiveFilters = (f: Filters) => f.query.trim() !== '' || f.categories.length > 0 || f.viralOnly;
