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
export const NEARBY_RADIUS_KM = 40;

export type GeoError = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

/** Une tentative de localisation (précision réseau ou GPS). */
function locateOnce(highAccuracy: boolean, timeout: number): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (err) => reject((err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable') as GeoError),
      { enableHighAccuracy: highAccuracy, timeout, maximumAge: 10 * 60_000 },
    );
  });
}

/**
 * Position de l'appareil : d'abord la localisation rapide (Wi-Fi / réseau),
 * puis, si elle échoue ou tarde, le GPS. Un refus d'autorisation est rendu tout de suite.
 */
export async function getCurrentPosition(): Promise<LatLng> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) throw 'unsupported' as GeoError;
  try {
    return await locateOnce(false, 15_000);
  } catch (e) {
    if (e === 'denied') throw e;
    return locateOnce(true, 20_000);
  }
}

/** Mac / iPhone / Android : pour adapter l'aide affichée quand la localisation échoue. */
export function platformHint(): 'mac' | 'ios' | 'android' | 'other' {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Macintosh/.test(ua)) return 'mac';
  return 'other';
}
