import { Avatar } from '../components/Avatar';
import { FavoriteButton } from '../components/FavoriteButton';
import { IconBack, IconCamera, IconRoute, IconSearch, IconTrend, IconUsers } from '../components/Icons';
import { SpotImage } from '../components/SpotImage';
import { getCategory } from '../data/categories';
import { getCity } from '../data/cities';
import { distanceKm, formatDistance } from '../lib/geo';
import { directionsUrl, mapsSearchUrl, positionNote, tiktokUrl } from '../lib/spotService';
import type { LatLng, Spot } from '../types';
import type { AuthState } from '../hooks/useAuth';
import { SpotReviews } from '../components/SpotReviews';

interface Props {
  auth: AuthState;
  spot: Spot | undefined;
  userPos: LatLng | null;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  /** Lance une recherche par ambiance depuis la fiche. */
  onSearchMood: (mood: string) => void;
}

const goBack = () => {
  // Arrivée directe sur la fiche (lien partagé) : pas d'historique, on revient à l'accueil.
  if (window.history.length > 1) window.history.back();
  else window.location.hash = '#explorer';
};

export function SpotDetail({ auth, spot, userPos, isFavorite, onToggleFavorite, onSearchMood }: Props) {
  if (!spot) {
    return (
      <div className="page">
        <div className="empty empty-page">
          <h1 className="empty-title">Spot introuvable</h1>
          <p className="empty-text">Ce spot a peut-être été retiré de la liste.</p>
          <div className="empty-actions">
            <a className="btn btn-primary" href="#explorer">Retour à l’exploration</a>
          </div>
        </div>
      </div>
    );
  }

  const cat = getCategory(spot.category);
  const route = directionsUrl(spot);
  const tiktok = tiktokUrl(spot);
  const dist = userPos ? distanceKm(userPos, spot.coords) : null;
  const photos = spot.photos.length ? spot.photos : [undefined];

  return (
    <article className="detail">
      <div className="detail-media">
        <div className="detail-track" aria-label={photos.length > 1 ? 'Photos' : undefined}>
          {photos.map((p, i) => (
            <div className="detail-slide" key={i}>
              <SpotImage photo={p} category={spot.category} size="full" showCredit eager={i === 0} />
            </div>
          ))}
        </div>
        <button type="button" className="round-btn back-btn" onClick={goBack} aria-label="Retour">
          <IconBack />
        </button>
        <FavoriteButton active={isFavorite} onToggle={onToggleFavorite} spotName={spot.name} className="detail-fav" />
      </div>

      <div className="detail-body">
        <p className="eyebrow">
          {cat.label} · {spot.area}, {getCity(spot.city).name}
          {dist != null && ` · ${formatDistance(dist)}`}
        </p>
        <h1 className="detail-title">{spot.name}</h1>
        {(spot.tiktok?.viral || spot.source === 'community') && (
          <p className="detail-tags">
            {spot.tiktok?.viral && (
              <span className="tag tag-dark">
                <IconTrend width={14} height={14} /> Viral sur TikTok
              </span>
            )}
            {spot.source === 'community' && !spot.author && <span className="tag">Proposé par la communauté</span>}
          </p>
        )}
        {spot.author && (
          <p className="spot-author">
            <Avatar name={spot.author.username} url={spot.author.avatarUrl} size={28} />
            <span>Proposé par <strong>{spot.author.username}</strong></span>
          </p>
        )}

        <p className="detail-desc">{spot.description}</p>

        {spot.photoTip && (
          <section className="tip" aria-labelledby="tip-title">
            <h2 id="tip-title">
              <IconCamera width={18} height={18} /> Conseil photo
            </h2>
            <p>{spot.photoTip}</p>
          </section>
        )}

        <dl className="facts">
          <div>
            <dt>Adresse</dt>
            <dd>{spot.address}</dd>
          </div>
          {spot.access && (
            <div>
              <dt>Accès</dt>
              <dd>{spot.access}</dd>
            </div>
          )}
          {(spot.links?.length || tiktok) && (
            <div>
              <dt>Liens</dt>
              <dd className="link-list">
                {spot.links?.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="text-link">
                    {l.label}
                  </a>
                ))}
                {tiktok && (
                  <a href={tiktok} target="_blank" rel="noopener noreferrer" className="text-link">
                    {spot.tiktok?.videoUrl ? 'La vidéo TikTok' : 'Vidéos sur TikTok'}
                  </a>
                )}
              </dd>
            </div>
          )}
        </dl>

        <a className="pose-cta" href="#poses">
          <IconCamera width={20} height={20} /> Besoin d’idées de poses pour ce spot ?
        </a>

        <a className="outing-cta" href={`#sortie-nouvelle-${spot.id}`}>
          <IconUsers width={22} height={22} />
          <span>
            <strong>Pas envie d’y aller seul ?</strong>
            <span>Trouve quelqu’un pour t’accompagner ou te prendre en photo ici.</span>
          </span>
        </a>

        {spot.moods.length > 0 && (
          <div className="moods">
            <h2 className="moods-title">Ambiances</h2>
            <ul>
              {spot.moods.map((m) => (
                <li key={m}>
                  <button type="button" onClick={() => onSearchMood(m)} aria-label={`Chercher d’autres spots « ${m} »`}>
                    {m}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <SpotReviews spotId={spot.id} auth={auth} />

        <p className="fine-print">{positionNote(spot)}</p>
      </div>

      <div className="action-bar">
        {route ? (
          <a className="btn btn-primary" href={route} target="_blank" rel="noopener noreferrer">
            <IconRoute /> Itinéraire
          </a>
        ) : (
          <a className="btn btn-secondary" href={mapsSearchUrl(spot)} target="_blank" rel="noopener noreferrer">
            <IconSearch /> Chercher sur Google Maps
          </a>
        )}
      </div>
    </article>
  );
}
