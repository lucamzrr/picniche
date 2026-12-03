/**
 * Repli local (app lancée avec `npm run dev`, sans base de données) :
 * les propositions restent sur cet appareil. Le mode modération est
 * accessible via l'adresse #moderation pour tester tout le parcours.
 * Pour un vrai partage entre utilisateurs, brancher une base (voir README).
 */
import { readJSON, writeJSON } from '../storage';
import { cleanItems, cleanRecord, newId } from './sanitize';
import { downscale } from './sharedBackend';
import type { CommunityBackend, CommunityRecord, SubmissionItem } from './types';

const MINE = 'picniche:community:mine:v1';
const PUBLISHED = 'picniche:community:published:v1';
const LOCAL_AUTHOR = 'moi';

type Listener = () => void;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());
const on = (l: Listener) => {
  listeners.add(l);
  l();
  return () => listeners.delete(l);
};

const readMine = () => cleanItems(readJSON<unknown>(MINE, []));
const readPublished = (): CommunityRecord[] => {
  const raw = readJSON<Record<string, unknown>>(PUBLISHED, {});
  return Object.entries(raw)
    .map(([id, r]) => cleanRecord(id, r))
    .filter((r): r is CommunityRecord => !!r);
};

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

export function createLocalBackend(): CommunityBackend {
  return {
    mode: 'local',
    canModerate: true,
    canSubmit: true,
    canUploadPhoto: true,

    async uploadPhoto(file) {
      // Photo plus petite en local pour ne pas saturer le stockage du navigateur.
      const url = await toDataUrl(await downscale(file, 900, 0.72));
      return { id: newId(), url };
    },

    async submit(p) {
      const item: SubmissionItem = { id: newId(), status: 'pending', createdAt: new Date().toISOString(), proposal: p };
      writeJSON(MINE, [...readMine(), item]);
      if (!readMine().some((i) => i.id === item.id)) throw new Error('Stockage plein sur cet appareil. Essayez sans photo.');
      emit();
    },

    subscribeMine: (cb) => on(() => cb(readMine())),
    subscribeCommunity: (cb) => on(() => cb(readPublished())),
    subscribePending: (cb) => on(() => cb(readMine().map((i) => ({ ...i, authorId: LOCAL_AUTHOR })))),

    async approve(item, { addressVerified }) {
      const published = readJSON<Record<string, unknown>>(PUBLISHED, {});
      published[item.id] = { ...item.proposal, authorId: item.authorId, approvedAt: new Date().toISOString(), addressVerified };
      writeJSON(PUBLISHED, published);
      writeJSON(MINE, readMine().map((i) => (i.id === item.id ? { ...i, status: 'approved', decidedAt: new Date().toISOString() } : i)));
      emit();
    },

    async reject(item) {
      writeJSON(MINE, readMine().map((i) => (i.id === item.id ? { ...i, status: 'rejected', decidedAt: new Date().toISOString() } : i)));
      emit();
    },
  };
}
