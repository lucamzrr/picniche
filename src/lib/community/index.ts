import { getCity } from '../../data/cities';
import type { Spot } from '../../types';
import { createLocalBackend } from './localBackend';
import { createSharedBackend, hasClaudeRuntime } from './sharedBackend';
import { createSupabaseBackend } from './supabaseBackend';
import { supabaseEnabled } from '../supabaseConfig';
import type { Session } from '../supabase';
import type { CommunityBackend, CommunityRecord } from './types';

export * from './types';

/**
 * Choisit la base : Supabase (comptes) si configuré, sinon la base de l'artifact
 * Claude si l'app y tourne, sinon le repli local.
 */
export async function getCommunityBackend(auth: { session: Session | null; isAdmin: boolean }): Promise<CommunityBackend> {
  if (supabaseEnabled()) return createSupabaseBackend(auth.session, auth.isAdmin);
  if (hasClaudeRuntime()) {
    try {
      const shared = await createSharedBackend();
      if (shared) return shared;
    } catch {
      /* repli local */
    }
  }
  return createLocalBackend();
}

/** Transforme un spot validé en `Spot` affichable dans l'app. */
export function recordToSpot(r: CommunityRecord): Spot {
  return {
    id: `c-${r.id}`,
    name: r.name,
    city: r.city,
    area: r.area || r.address.split(',')[0] || 'Adresse à préciser',
    category: r.category,
    moods: r.moods,
    coords: r.coords ?? getCity(r.city).center,
    address: r.address,
    description: r.description,
    photos: r.photoUrl
      ? [{ kind: 'photo', src: r.photoUrl, alt: r.name, credit: r.author ? `Photo de ${r.author.username}` : 'Photo partagée par la communauté' }]
      : [],
    photoTip: r.photoTip,
    access: r.access,
    links: r.link ? [{ label: 'Voir la publication', url: r.link }] : undefined,
    coordsVerified: false,
    addressVerified: r.addressVerified,
    addressSource: r.addressVerified ? 'vérifiée par l’équipe PicNiche' : undefined,
    source: 'community',
    author: r.author,
    coordsApprox: !r.coords,
  };
}
