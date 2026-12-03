import { SpotCard } from '../components/SpotCard';
import { CITIES, getCity } from '../data/cities';
import { applyFilters, type Filters, type SpotResult } from '../lib/filters';
import type { LatLng, Spot } from '../types';

interface Props {
  results: SpotResult[];
  allSpots: Spot[];
  filters: Filters;
  userPos: LatLng | null;
  onChange: (patch: Partial<Filters>) => void;
  onReset: () => void;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
}

export function Explorer({ results, allSpots, filters, userPos, onChange, onReset, isFavorite, toggleFavorite }: Props) {
  if (results.length === 0) {
    return <EmptyResults allSpots={allSpots} filters={filters} userPos={userPos} onChange={onChange} onReset={onReset} />;
  }
  return (
    <>
      <h1 className="sr-only">Spots photo à {getCity(filters.cityId).name}</h1>
      <section className="grid" aria-label="Résultats">
        {results.map(({ spot, distanceKm }, i) => (
          <SpotCard
            key={spot.id}
            spot={spot}
            showCity={filters.mode === 'nearby'}
            distanceKm={distanceKm}
            eager={i < 2}
            isFavorite={isFavorite(spot.id)}
            onToggleFavorite={() => toggleFavorite(spot.id)}
          />
        ))}
      </section>
      <p className="propose-line">
        Vous connaissez un spot ? <a href="#proposer" className="text-link">Proposez-le</a>
      </p>
    </>
  );
}

/** Aucun résultat : propose d'élargir la recherche ou de changer de ville. */
function EmptyResults({ allSpots, filters, userPos, onChange, onReset }: Omit<Props, 'results' | 'isFavorite' | 'toggleFavorite'>) {
  const elsewhere = CITIES.filter((c) => filters.mode === 'nearby' || c.id !== filters.cityId)
    .map((c) => ({ city: c, count: applyFilters(allSpots, { ...filters, cityId: c.id, mode: 'city' }, userPos).length }))
    .filter((x) => x.count > 0);

  return (
    <div className="empty">
      <h1 className="empty-title">Aucun spot ne correspond</h1>
      <p className="empty-text">
        {filters.mode === 'nearby' ? 'Rien dans votre périmètre avec ces critères.' : `Rien à ${getCity(filters.cityId).name} avec ces critères.`}
      </p>
      <div className="empty-actions">
        {filters.mode === 'nearby' && (
          <button type="button" className="btn btn-secondary" onClick={() => onChange({ mode: 'city' })}>
            Voir tout {getCity(filters.cityId).name}
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={onReset}>
          Effacer les filtres
        </button>
      </div>
      {elsewhere.length > 0 && (
        <p className="empty-elsewhere">
          Ailleurs :{' '}
          {elsewhere.map(({ city, count }, i) => (
            <span key={city.id}>
              {i > 0 && ', '}
              <button type="button" className="text-btn" onClick={() => onChange({ cityId: city.id, mode: 'city' })}>
                {city.name} ({count})
              </button>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
