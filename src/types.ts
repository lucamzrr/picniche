/** Identifiants des catégories de spots. */
export type CategoryId =
  | 'portes'
  | 'rues'
  | 'monuments'
  | 'coffee'
  | 'restaurants'
  | 'eau'
  | 'quartiers'
  | 'boutiques';

export type CityId = 'lyon' | 'paris' | 'marseille';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface City {
  id: CityId;
  name: string;
  center: LatLng;
  zoom: number;
}

/**
 * Une photo de spot, toujours créditée.
 *  - `file` : photo de l'équipe, servie en deux tailles depuis `public/photos/` ;
 *  - `src`  : adresse complète (photo envoyée par la communauté).
 */
export interface SpotPhoto {
  kind: 'photo';
  file?: string;
  src?: string;
  alt: string;
  credit: string;
}

export interface Spot {
  id: string;
  name: string;
  city: CityId;
  /** Quartier, arrondissement ou commune voisine. */
  area: string;
  category: CategoryId;
  /** Tags d'ambiance utilisés par la recherche : « coloré », « industriel »… */
  moods: string[];
  coords: LatLng;
  address: string;
  description: string;
  /** Vide = pas encore de photo (encart « Photo à venir »). */
  photos: SpotPhoto[];
  /** Conseil photo concret (placement, cadrage, lumière). */
  photoTip?: string;
  /** Conditions d'accès : « visible depuis la rue », « consommation sur place »… */
  access?: string;
  /** Sélection manuelle « Viral sur TikTok ». */
  tiktok?: { viral: boolean; videoUrl?: string };
  /**
   * Coordonnées vérifiées à partir d'une source fiable : l'itinéraire vise le point exact.
   */
  coordsVerified: boolean;
  /** Source utilisée pour vérifier les coordonnées (traçabilité). */
  coordsSource?: string;
  /**
   * Adresse vérifiée (site officiel, office de tourisme…). Si les coordonnées
   * ne sont pas vérifiées, l'itinéraire est calculé à partir de l'adresse et
   * le marqueur de carte est signalé comme approximatif.
   */
  addressVerified?: boolean;
  addressSource?: string;
  /** Liens externes : site officiel, Instagram… (les photos des lieux y sont visibles). */
  links?: { label: string; url: string }[];
  /** `community` = proposé par un utilisateur puis validé par l'équipe. */
  source?: 'curated' | 'community';
  /** Profil public de la personne qui a proposé le spot. */
  author?: { username: string; avatarUrl: string | null };
  /** Position sur la carte placée au centre de la ville faute de coordonnées. */
  coordsApprox?: boolean;
}
