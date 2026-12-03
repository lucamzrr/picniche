/** Avis des membres sur les spots : une note (1 à 5) et un commentaire par membre et par spot. */
import { rest } from './supabase';

export interface Review {
  userId: string;
  rating: number;
  comment: string;
  updatedAt: string;
  author: { username: string; avatarUrl: string | null } | null;
}

type Row = {
  user_id: string;
  rating: number;
  comment: string;
  updated_at: string;
  profiles: { username: string; avatar_url: string | null } | null;
};

export async function listReviews(spotId: string): Promise<Review[]> {
  const rows = await rest<Row[]>(
    `spot_reviews?select=user_id,rating,comment,updated_at,profiles(username,avatar_url)&spot_id=eq.${encodeURIComponent(spotId)}&order=updated_at.desc&limit=200`,
  );
  return rows.map((r) => ({
    userId: r.user_id,
    rating: Math.min(5, Math.max(1, Math.round(r.rating))),
    comment: r.comment ?? '',
    updatedAt: r.updated_at,
    author: r.profiles
      ? { username: r.profiles.username, avatarUrl: r.profiles.avatar_url && /^https:\/\//.test(r.profiles.avatar_url) ? r.profiles.avatar_url : null }
      : null,
  }));
}

export async function saveReview(spotId: string, userId: string, rating: number, comment: string): Promise<void> {
  await rest('spot_reviews', {
    method: 'POST',
    body: JSON.stringify({ spot_id: spotId, user_id: userId, rating, comment: comment.trim().slice(0, 600), updated_at: new Date().toISOString() }),
    prefer: 'resolution=merge-duplicates,return=minimal',
  });
}

export async function deleteReview(spotId: string, userId: string): Promise<void> {
  await rest(`spot_reviews?spot_id=eq.${encodeURIComponent(spotId)}&user_id=eq.${userId}`, { method: 'DELETE', prefer: 'return=minimal' });
}

export const average = (reviews: Review[]) =>
  reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : 0;
