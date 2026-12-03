import { Logo } from './Logo';
import { CATEGORIES } from '../data/categories';
import { CITIES, getCity } from '../data/cities';
import { hasActiveFilters, type Filters } from '../lib/filters';
import { NEARBY_RADIUS_KM } from '../lib/geo';
import type { CategoryId } from '../types';
import { IconClose, IconLocate, IconPlus, IconSearch, IconTrend, IconUser } from './Icons';
import { Avatar } from './Avatar';

export type GeoState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string };

interface Props {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onReset: () => void;
  geo: GeoState;
  onNearby: () => void;
  onDismissGeo: () => void;
  resultCount: number;
  /** Version compacte (écran Carte) : sans recherche. */
  compact?: boolean;
  /** Compte connecté (bouton profil), `undefined` si les comptes sont désactivés. */
  account?: { username: string; avatarUrl: string | null } | null;
}

export function FilterHeader({ filters, onChange, onReset, geo, onNearby, onDismissGeo, resultCount, compact = false, account }: Props) {
  const nearby = filters.mode === 'nearby';
  const city = getCity(filters.cityId);

  const toggleCategory = (id: CategoryId) =>
    onChange({
      categories: filters.categories.includes(id)
        ? filters.categories.filter((c) => c !== id)
        : [...filters.categories, id],
    });

  return (
    <header className={`filter-header ${compact ? 'is-compact' : ''}`}>
      <div className="topbar">
        <a href="#explorer" className="brand" aria-label="PicNiche, accueil">
          <Logo height={36} />
        </a>
        <div className="topbar-actions">
          <a href="#proposer" className="icon-btn" aria-label="Proposer un spot" title="Proposer un spot">
            <IconPlus width={20} height={20} />
          </a>
          {account !== undefined && (
            <a
              href="#compte"
              className={`icon-btn ${account ? 'is-avatar' : ''}`}
              aria-label={account ? `Mon compte (${account.username})` : 'Se connecter'}
              title={account ? 'Mon compte' : 'Se connecter'}
            >
              {account ? <Avatar name={account.username} url={account.avatarUrl} size={38} /> : <IconUser width={20} height={20} />}
            </a>
          )}
        </div>
      </div>

      <div className="cities" role="group" aria-label="Ville">
        {CITIES.map((c) => {
          const active = !nearby && c.id === filters.cityId;
          return (
            <button
              key={c.id}
              type="button"
              className={`city ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange({ cityId: c.id, mode: 'city' })}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {!compact && (
        <div className="search">
          <IconSearch className="search-icon" width={20} height={20} />
          <label htmlFor="search-input" className="sr-only">
            Rechercher un spot par nom, quartier ou ambiance
          </label>
          <input
            id="search-input"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Lieu, quartier, ambiance…"
            value={filters.query}
            onChange={(e) => onChange({ query: e.target.value })}
          />
          {filters.query && (
            <button type="button" className="search-clear" onClick={() => onChange({ query: '' })} aria-label="Effacer la recherche">
              <IconClose width={18} height={18} />
            </button>
          )}
        </div>
      )}

      {geo.status === 'loading' && (
        <div className="notice" role="status">
          <p>Recherche de ta position… Si ton navigateur te le demande, clique sur « Autoriser ».</p>
        </div>
      )}
      {geo.status === 'error' && (
        <div className="notice" role="alert">
          <p>{geo.message}</p>
          <button type="button" className="notice-close" onClick={onDismissGeo} aria-label="Fermer le message">
            <IconClose width={18} height={18} />
          </button>
        </div>
      )}

      <div className="chips" role="group" aria-label="Filtres">
        <button
          type="button"
          className={`chip ${nearby ? 'is-active' : ''}`}
          aria-pressed={nearby}
          onClick={onNearby}
          disabled={geo.status === 'loading'}
        >
          <IconLocate width={16} height={16} />
          {geo.status === 'loading' ? 'Localisation…' : 'Autour de moi'}
        </button>
        <button
          type="button"
          className={`chip ${filters.viralOnly ? 'is-active' : ''}`}
          aria-pressed={filters.viralOnly}
          onClick={() => onChange({ viralOnly: !filters.viralOnly })}
        >
          <IconTrend width={16} height={16} /> Viral sur TikTok
        </button>
        {CATEGORIES.map((c) => {
          const active = filters.categories.includes(c.id);
          return (
            <button key={c.id} type="button" className={`chip ${active ? 'is-active' : ''}`} aria-pressed={active} onClick={() => toggleCategory(c.id)}>
              {c.short}
            </button>
          );
        })}
      </div>

      <div className="status-line">
        <p aria-live="polite">
          {resultCount} spot{resultCount > 1 ? 's' : ''} {nearby ? `à moins de ${NEARBY_RADIUS_KM} km` : `à ${city.name}`}
        </p>
        {hasActiveFilters(filters) && (
          <button type="button" className="link-btn" onClick={onReset}>
            Réinitialiser
          </button>
        )}
      </div>
    </header>
  );
}
