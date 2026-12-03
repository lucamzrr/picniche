import { CITIES } from '../data/cities';
import type { City, LatLng } from '../types';

/** Distance en km (formule de haversine). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000 / 10) * 10} m`;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km)} km`;
}

export function nearestCity(pos: LatLng): { city: City; km: number } {
  return CITIES.map((city) => ({ city, km: distanceKm(pos, city.center) })).sort((a, b) => a.km - b.km)[0];
}

/** Au-delà de cette distance de la ville couverte la plus proche, on bascule sur le choix manuel. */
export const MAX_DISTANCE_FROM_CITY_KM = 40;
/** Rayon de recherche en mode « Autour de moi ». */
export const NEARBY_RADIUS_KM = 25;

export type GeoError = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

export function getCurrentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject('unsupported' as GeoError);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (err) =>
        reject((err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable') as GeoError),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  });
}
