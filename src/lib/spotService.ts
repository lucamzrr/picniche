/**
 * Point d'accès unique aux données.
 * Aujourd'hui : données locales (src/data/spots.ts).
 * Demain : remplacer le corps de `fetchSpots` par un appel API, sans toucher au reste de l'app.
 */
import { SPOTS } from '../data/spots';
import type { Spot } from '../types';

export async function fetchSpots(): Promise<Spot[]> {
  return SPOTS;
}

/**
 * Lien d'itinéraire Google Maps (ouvre l'app native sur mobile).
 * Uniquement si la position ou l'adresse a été vérifiée ; sinon `null`.
 */
export function directionsUrl(spot: Spot): string | null {
  if (spot.coordsVerified) {
    const { lat, lng } = spot.coords;
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  if (spot.addressVerified) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${spot.name}, ${spot.address}`)}`;
  }
  return null;
}

/** Recherche du lieu sur Google Maps (quand l'itinéraire n'est pas encore vérifié). */
export function mapsSearchUrl(spot: Spot): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name}, ${spot.address}`)}`;
}

/** Lien TikTok : la vidéo si elle est renseignée, sinon une recherche. */
export function tiktokUrl(spot: Spot): string | null {
  if (!spot.tiktok?.viral) return null;
  return spot.tiktok.videoUrl ?? `https://www.tiktok.com/search?q=${encodeURIComponent(spot.name)}`;
}

/** Phrase courte sur la fiabilité de la position, affichée en bas de fiche. */
export function positionNote(spot: Spot): string {
  if (spot.source === 'community') {
    return spot.addressVerified
      ? 'Proposé par la communauté, adresse vérifiée par l’équipe PicNiche.'
      : 'Proposé par la communauté. Adresse non vérifiée : itinéraire indisponible pour l’instant.';
  }
  if (spot.coordsVerified) return 'Position vérifiée.';
  if (spot.addressVerified) return 'Adresse vérifiée ; le repère sur la carte est approximatif.';
  return 'Position à confirmer : le repère sur la carte est approximatif.';
}
