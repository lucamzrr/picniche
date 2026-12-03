import { IconHeart } from './Icons';

interface Props {
  active: boolean;
  onToggle: () => void;
  spotName: string;
  className?: string;
}

/** Cœur des favoris (rond, posé sur une photo ou dans la barre d'action). */
export function FavoriteButton({ active, onToggle, spotName, className = '' }: Props) {
  const label = active ? `Retirer ${spotName} des favoris` : `Ajouter ${spotName} aux favoris`;
  return (
    <button
      type="button"
      className={`fav-btn ${active ? 'is-active' : ''} ${className}`}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
    >
      <IconHeart filled={active} width={20} height={20} />
    </button>
  );
}
