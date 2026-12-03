import { getCity } from '../data/cities';
import { formatDistance } from '../lib/geo';
import type { Spot } from '../types';
import { FavoriteButton } from './FavoriteButton';
import { IconTrend } from './Icons';
import { SpotImage } from './SpotImage';

interface Props {
  spot: Spot;
  distanceKm: number | null;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  eager?: boolean;
  /** Affiche la ville (liste mélangeant plusieurs villes, comme les favoris). */
  showCity?: boolean;
}

export function SpotCard({ spot, distanceKm, isFavorite, onToggleFavorite, eager, showCity = false }: Props) {
  return (
    <article className="card">
      <a href={`#spot-${spot.id}`} className="card-link">
        <div className="card-media">
          <SpotImage photo={spot.photos[0]} category={spot.category} eager={eager} />
          {spot.tiktok?.viral && (
            <span className="flag">
              <IconTrend width={13} height={13} /> TikTok
            </span>
          )}
        </div>
        <h3 className="card-title">{spot.name}</h3>
        <p className="card-meta">
          {spot.area}
          {showCity && ` · ${getCity(spot.city).name}`}
          {distanceKm != null && ` · ${formatDistance(distanceKm)}`}
        </p>
      </a>
      <FavoriteButton active={isFavorite} onToggle={onToggleFavorite} spotName={spot.name} />
    </article>
  );
}
