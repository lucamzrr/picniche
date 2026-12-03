/**
 * Backend Supabase : propositions liées au compte de l'auteur,
 * spots validés visibles par tous avec le pseudo et l'avatar de l'auteur.
 * Tables `submissions` et `community`, règles RLS dans supabase/schema.sql.
 */
import { rest, uploadImage, type Session } from '../supabase';
import { cleanProposal, newId } from './sanitize';
import { downscale } from './sharedBackend';
import type { CommunityAuthor, CommunityBackend, CommunityRecord, PendingItem, SubmissionItem } from './types';

type AuthorRow = { username: string; avatar_url: string | null } | null;
type SubmissionRow = {
  id: string;
  user_id: string;
  status: string;
  proposal: unknown;
  created_at: string;
  decided_at: string | null;
  profiles?: AuthorRow;
};
type CommunityRow = {
  id: string;
  author_id: string | null;
  proposal: unknown;
  address_verified: boolean;
  approved_at: string;
  profiles?: AuthorRow;
};

const toAuthor = (p: AuthorRow | undefined): CommunityAuthor | undefined =>
  p && typeof p.username === 'string'
    ? { username: p.username.slice(0, 30), avatarUrl: p.avatar_url && /^https:\/\//.test(p.avatar_url) ? p.avatar_url : null }
    : undefined;

const toItem = (r: SubmissionRow): PendingItem | null => {
  const proposal = cleanProposal(r.proposal);
  if (!proposal) return null;
  const status = r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending';
  return {
    id: r.id,
    status,
    createdAt: r.created_at,
    decidedAt: r.decided_at ?? undefined,
    proposal,
    authorId: r.user_id,
    author: toAuthor(r.profiles),
  };
};

const toRecord = (r: CommunityRow): CommunityRecord | null => {
  const p = cleanProposal(r.proposal);
  if (!p) return null;
  return {
    ...p,
    id: r.id,
    authorId: r.author_id ?? '',
    approvedAt: r.approved_at,
    addressVerified: r.address_verified === true,
    author: toAuthor(r.profiles),
  };
};

/* Rafraîchissement : après chaque action, au retour sur l'onglet et toutes les 2 minutes. */
type Listener = () => void;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());
const watch = (fetcher: () => void) => {
  listeners.add(fetcher);
  fetcher();
  const onFocus = () => document.visibilityState === 'visible' && fetcher();
  document.addEventListener('visibilitychange', onFocus);
  const timer = window.setInterval(fetcher, 120_000);
  return () => {
    listeners.delete(fetcher);
    document.removeEventListener('visibilitychange', onFocus);
    window.clearInterval(timer);
  };
};

const AUTHOR = 'profiles(username,avatar_url)';

export function createSupabaseBackend(session: Session | null, isAdmin: boolean): CommunityBackend {
  const uid = session?.user.id ?? null;
  return {
    mode: 'shared',
    canModerate: isAdmin,
    canSubmit: !!uid,
    canUploadPhoto: !!uid,
    needsAccount: !uid,

    async uploadPhoto(file) {
      const url = await uploadImage(await downscale(file), `spot-${newId()}.jpg`);
      return { id: url.split('/').pop() ?? newId(), url };
    },

    async submit(p) {
      if (!uid) throw new Error('Connecte-toi pour proposer un spot.');
      await rest('submissions', {
        method: 'POST',
        body: JSON.stringify({ id: newId(), user_id: uid, proposal: p }),
        prefer: 'return=minimal',
      });
      emit();
    },

    subscribeMine(cb) {
      if (!uid) {
        cb([]);
        return () => undefined;
      }
      return watch(() => {
        rest<SubmissionRow[]>(`submissions?user_id=eq.${uid}&select=id,user_id,status,proposal,created_at,decided_at&order=created_at.asc`)
          .then((rows) => cb(rows.map(toItem).filter((i): i is SubmissionItem & PendingItem => !!i)))
          .catch(() => undefined);
      });
    },

    subscribeCommunity(cb) {
      return watch(() => {
        rest<CommunityRow[]>(`community?select=id,author_id,proposal,address_verified,approved_at,${AUTHOR}&order=approved_at.desc&limit=500`)
          .then((rows) => cb(rows.map(toRecord).filter((r): r is CommunityRecord => !!r)))
          .catch(() => undefined);
      });
    },

    subscribePending(cb, onError) {
      if (!isAdmin) {
        cb([]);
        return () => undefined;
      }
      return watch(() => {
        rest<SubmissionRow[]>(`submissions?select=id,user_id,status,proposal,created_at,decided_at,${AUTHOR}&order=created_at.asc&limit=500`)
          .then((rows) => cb(rows.map(toItem).filter((i): i is PendingItem => !!i)))
          .catch((e: Error) => onError?.(e.message || 'Propositions injoignables pour le moment.'));
      });
    },

    async approve(item, { addressVerified }) {
      await rest('community', {
        method: 'POST',
        body: JSON.stringify({ id: item.id, author_id: item.authorId, proposal: item.proposal, address_verified: addressVerified }),
        prefer: 'resolution=merge-duplicates,return=minimal',
      });
      await rest(`submissions?id=eq.${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'approved', decided_at: new Date().toISOString() }),
        prefer: 'return=minimal',
      });
      emit();
    },

    async reject(item) {
      await rest(`submissions?id=eq.${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'rejected', decided_at: new Date().toISOString() }),
        prefer: 'return=minimal',
      });
      emit();
    },
  };
}
