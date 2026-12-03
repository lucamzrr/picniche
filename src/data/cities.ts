import type { City, CityId } from '../types';

/** Villes couvertes au lancement. Les centres servent uniquement à cadrer la carte. */
export const CITIES: City[] = [
  { id: 'lyon', name: 'Lyon', center: { lat: 45.7597, lng: 4.8422 }, zoom: 13 },
  { id: 'paris', name: 'Paris', center: { lat: 48.8566, lng: 2.3522 }, zoom: 12 },
  { id: 'marseille', name: 'Marseille', center: { lat: 43.2965, lng: 5.3698 }, zoom: 13 },
];

export const isCityId = (id: unknown): id is CityId => CITIES.some((c) => c.id === id);

export const getCity = (id: CityId): City => CITIES.find((c) => c.id === id) ?? CITIES[0];
