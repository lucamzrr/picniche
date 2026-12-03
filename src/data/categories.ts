import type { CategoryId } from '../types';

export interface CategoryDef {
  id: CategoryId;
  label: string;
  /** Libellé court pour les puces de filtre. */
  short: string;
  /** Couleur du marqueur sur la carte (tons terre et sauge de la charte). */
  color: string;
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'portes', label: 'Portes', short: 'Portes', color: '#B07A4A' },
  { id: 'rues', label: 'Rues et ruelles', short: 'Rues & ruelles', color: '#7E7663' },
  { id: 'monuments', label: 'Monuments', short: 'Monuments', color: '#2F3B2A' },
  { id: 'coffee', label: 'Coffee shops', short: 'Coffee shops', color: '#8A5A3B' },
  { id: 'restaurants', label: 'Restaurants', short: 'Restaurants', color: '#8E4A4A' },
  { id: 'eau', label: 'Eau', short: 'Eau', color: '#4E7A80' },
  { id: 'quartiers', label: 'Quartiers', short: 'Quartiers', color: '#6E8460' },
  // Catégorie ajoutée : librairies, disquaires, concept stores photogéniques.
  { id: 'boutiques', label: 'Boutiques', short: 'Boutiques', color: '#6A5878' },
];

export const getCategory = (id: CategoryId): CategoryDef =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
