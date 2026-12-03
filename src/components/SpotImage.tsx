import { getCategory } from '../data/categories';
import type { CategoryId, SpotPhoto } from '../types';
import { CategoryIcon } from './Icons';

interface Props {
  photo: SpotPhoto | undefined;
  category: CategoryId;
  /** `card` charge la petite taille, `full` la grande (fiche). */
  size?: 'card' | 'full';
  /** Affiche le crédit sur l'image. */
  showCredit?: boolean;
  /** Image prioritaire (premier écran) : pas de chargement différé. */
  eager?: boolean;
}

const photoPath = (file: string, w: 640 | 1280) => `photos/${file}-${w}.webp`;

/** Photo d'un spot, ou encart « Photo à venir » quand le spot n'en a pas encore. */
export function SpotImage({ photo, category, size = 'card', showCredit = false, eager = false }: Props) {
  if (!photo) {
    return (
      <div className="spot-image is-empty" role="img" aria-label={`Photo à venir (${getCategory(category).label})`}>
        <CategoryIcon category={category} width={40} height={40} />
        <span>Photo à venir</span>
      </div>
    );
  }
  const imgProps = photo.file
    ? {
        src: photoPath(photo.file, size === 'card' ? 640 : 1280),
        srcSet: `${photoPath(photo.file, 640)} 640w, ${photoPath(photo.file, 1280)} 1280w`,
        sizes: size === 'card' ? '(min-width: 1000px) 33vw, (min-width: 640px) 50vw, 100vw' : '(min-width: 760px) 760px, 100vw',
      }
    : { src: photo.src };
  return (
    <div className="spot-image">
      <img {...imgProps} alt={photo.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      {showCredit && <span className="img-credit">{photo.credit}</span>}
    </div>
  );
}
