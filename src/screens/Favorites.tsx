import { Logo } from '../components/Logo';
import { SpotCard } from '../components/SpotCard';
import { distanceKm } from '../lib/geo';
import type { LatLng, Spot } from '../types';

interface Props {
  favorites: Spot[];
  userPos: LatLng | null;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  /** Favoris synchronisés avec un compte connecté. */
  synced?: boolean;
}

export function Favorites({ favorites, userPos, isFavorite, toggleFavorite, synced = false }: Props) {
  return (
    <div className="page">
      <header className="page-header">
        <a href="#explorer" className="brand" aria-label="PicNiche, accueil">
          <Logo height={36} />
        </a>
        <h1 className="page-title">Favoris</h1>
        <p className="page-sub">
          {synced ? (
            'Synchronisés avec votre compte, sur tous vos appareils.'
          ) : (
            <>Gardés sur cet appareil. <a className="text-link" href="#compte">Connectez-vous</a> pour les retrouver partout.</>
          )}
        </p>
      </header>
      {favorites.length === 0 ? (
        <div className="empty">
          <p className="empty-title">Aucun favori pour l’instant</p>
          <p className="empty-text">Touchez le cœur d’un spot pour le retrouver ici.</p>
          <div className="empty-actions">
            <a href="#explorer" className="btn btn-primary">Explorer les spots</a>
          </div>
        </div>
      ) : (
        <section className="grid" aria-label="Spots favoris">
          {favorites.map((spot) => (
            <SpotCard
              key={spot.id}
              spot={spot}
              showCity
              distanceKm={userPos ? distanceKm(userPos, spot.coords) : null}
              isFavorite={isFavorite(spot.id)}
              onToggleFavorite={() => toggleFavorite(spot.id)}
            />
          ))}
        </section>
      )}
    </div>
  );
}
