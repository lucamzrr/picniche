import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { AuthState } from '../hooks/useAuth';
import { average, deleteReview, listReviews, saveReview, type Review } from '../lib/reviews';
import { Avatar } from './Avatar';

const LABELS = ['', 'Décevant', 'Bof', 'Sympa', 'Très bien', 'Incontournable'];

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-hidden="true" style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= Math.round(value) ? 'is-on' : ''}>★</span>
      ))}
    </span>
  );
}

export function SpotReviews({ spotId, auth }: { spotId: string; auth: AuthState }) {
  const uid = auth.session?.user.id ?? null;
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    listReviews(spotId).then(setReviews).catch(() => setReviews([]));
  }, [spotId]);

  useEffect(() => {
    if (auth.enabled) load();
  }, [load, auth.enabled]);

  const mine = reviews?.find((r) => r.userId === uid);
  useEffect(() => {
    if (mine && !editing) {
      setRating(mine.rating);
      setComment(mine.comment);
    }
  }, [mine, editing]);

  if (!auth.enabled) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    if (rating < 1) return setError('Choisis une note de 1 à 5 étoiles.');
    setBusy(true);
    setError('');
    try {
      await saveReview(spotId, uid, rating, comment);
      setEditing(false);
      load();
    } catch {
      setError('Avis non enregistré. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!uid) return;
    setBusy(true);
    try {
      await deleteReview(spotId, uid);
      setRating(0);
      setComment('');
      setEditing(false);
      load();
    } finally {
      setBusy(false);
    }
  };

  const avg = average(reviews ?? []);
  const others = (reviews ?? []).filter((r) => r.userId !== uid);
  const showForm = uid && (!mine || editing);

  return (
    <section className="reviews" aria-labelledby="reviews-title">
      <div className="reviews-head">
        <h2 id="reviews-title">Avis</h2>
        {reviews && reviews.length > 0 && (
          <p className="reviews-avg">
            <Stars value={avg} />
            <strong>{avg.toLocaleString('fr-FR')}</strong>
            <span>· {reviews.length} avis</span>
            <span className="sr-only">Note moyenne {avg} sur 5</span>
          </p>
        )}
      </div>

      {!uid && (
        <p className="reviews-login">
          <a className="text-link" href="#compte">Connecte-toi</a> pour donner ton avis sur ce spot.
        </p>
      )}

      {showForm && (
        <form className="review-form" onSubmit={submit}>
          <fieldset className="star-input">
            <legend>{mine ? 'Modifier ta note' : 'Ta note'}</legend>
            {[1, 2, 3, 4, 5].map((i) => (
              <label key={i} className={i <= rating ? 'is-on' : ''}>
                <input type="radio" name="rating" value={i} checked={rating === i} onChange={() => setRating(i)} className="sr-only" />
                <span aria-hidden="true">★</span>
                <span className="sr-only">{i} étoile{i > 1 ? 's' : ''} : {LABELS[i]}</span>
              </label>
            ))}
            {rating > 0 && <span className="star-label">{LABELS[rating]}</span>}
          </fieldset>
          <label className="field">
            <span className="sr-only">Ton commentaire</span>
            <textarea rows={3} maxLength={600} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Lumière, monde sur place, meilleur moment pour y aller… (facultatif)" />
          </label>
          {error && <p className="field-error">{error}</p>}
          <div className="review-actions">
            <button type="submit" className="btn btn-primary btn-small" disabled={busy}>{mine ? 'Enregistrer' : 'Publier mon avis'}</button>
            {editing && <button type="button" className="text-btn" onClick={() => setEditing(false)}>Annuler</button>}
          </div>
        </form>
      )}

      <ul className="review-list">
        {mine && !editing && (
          <ReviewItem r={mine} isMine onEdit={() => setEditing(true)} onDelete={remove} busy={busy} />
        )}
        {others.map((r) => <ReviewItem key={r.userId} r={r} />)}
      </ul>
      {reviews && reviews.length === 0 && <p className="reviews-empty">Pas encore d’avis. Sois le premier à partager ton expérience !</p>}
    </section>
  );
}

function ReviewItem({ r, isMine, onEdit, onDelete, busy }: { r: Review; isMine?: boolean; onEdit?: () => void; onDelete?: () => void; busy?: boolean }) {
  return (
    <li className="review">
      <div className="review-top">
        <Avatar name={r.author?.username ?? '?'} url={r.author?.avatarUrl ?? null} size={32} />
        <div className="review-who">
          <strong>{isMine ? 'Ton avis' : r.author?.username ?? 'Membre'}</strong>
          <span><Stars value={r.rating} size={14} /> · {new Date(r.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
      </div>
      {r.comment && <p>{r.comment}</p>}
      {isMine && (
        <div className="review-actions">
          <button type="button" className="text-btn" onClick={onEdit}>Modifier</button>
          <button type="button" className="text-btn" onClick={onDelete} disabled={busy}>Supprimer</button>
        </div>
      )}
    </li>
  );
}
