/**
 * Backend partagé : la base de données de l'artifact Claude où l'app est publiée.
 * Règles déclarées côté artifact :
 *   - community        : lecture pour tous, écriture équipe (admin)
 *   - submissions      : lecture/écriture équipe (admin)
 *   - submissions/{self}: chaque membre (Contributeur et plus) écrit et lit SA proposition
 * Pour une autre base (Supabase, Firebase…), réécrire ce fichier en gardant l'interface.
 */
import { cleanItems, cleanRecord, newId } from './sanitize';
import type { CommunityBackend, CommunityRecord, PendingItem, SpotProposal, SubmissionItem } from './types';

/* Typage minimal de la partie de l'API utilisée. */
type Snap = { id: string; exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } };
type QSnap = { docs: Snap[] };
type DbErr = { code: string; message: string };
type DocRef = {
  get(): Promise<Snap>;
  set(d: Record<string, unknown>): Promise<void>;
  onSnapshot(n: (s: Snap) => void, e?: (err: DbErr) => void): () => void;
};
type ColRef = { onSnapshot(n: (s: QSnap) => void, e?: (err: DbErr) => void): () => void };
type Db = { doc(p: string): DocRef; collection(p: string): ColRef };
type User = { id(): Promise<string | null>; canEdit(): Promise<boolean>; can(n: string): Promise<boolean | null> };
type Assets = { upload(b: Blob): Promise<{ id: string; url: string }> };
type ClaudeRuntime = { use(name: string): Promise<unknown> };

export function hasClaudeRuntime(): boolean {
  return typeof (window as unknown as { claude?: ClaudeRuntime }).claude?.use === 'function';
}

const errorText = (e: unknown): string => {
  const code = (e as DbErr | undefined)?.code;
  if (code === 'quota_exceeded') return 'La base de données est pleine. Prévenez l’équipe PicNiche.';
  if (code === 'invalid_argument') return 'Vous n’avez pas les droits pour envoyer une proposition depuis ce lien.';
  if (code === 'resource_exhausted') return 'Trop de demandes d’un coup. Réessayez dans un instant.';
  return 'Envoi impossible pour le moment. Réessayez plus tard.';
};

export async function createSharedBackend(): Promise<CommunityBackend | null> {
  const claude = (window as unknown as { claude: ClaudeRuntime }).claude;
  const [db, user, assets] = (await Promise.all([claude.use('db'), claude.use('user'), claude.use('assets')])) as [
    Db | null,
    User | null,
    Assets | null,
  ];
  if (!db) return null;
  const uid = user ? await user.id() : null;
  const canModerate = user ? await user.canEdit().catch(() => false) : false;
  const canWrite = user ? await user.can('data.write').catch(() => null) : null;

  // Une seule écriture à la fois par document.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
  };

  const mineRef = uid ? db.doc(`submissions/${uid}`) : null;

  return {
    mode: 'shared',
    canModerate,
    canSubmit: !!uid && canWrite !== false,
    canUploadPhoto: !!assets,

    async uploadPhoto(file) {
      if (!assets) throw new Error('upload indisponible');
      const blob = await downscale(file);
      const res = await assets.upload(blob);
      return { id: res.id, url: `/_blob/${res.id}` };
    },

    submit(p: SpotProposal) {
      if (!mineRef) return Promise.reject(new Error('Connectez-vous pour proposer un spot.'));
      return serial(async () => {
        try {
          const snap = await mineRef.get();
          const items = cleanItems(snap.exists ? snap.data()?.items : []);
          const item: SubmissionItem = { id: newId(), status: 'pending', createdAt: new Date().toISOString(), proposal: p };
          await mineRef.set({ items: [...items, item], updatedAt: new Date().toISOString() });
        } catch (e) {
          throw new Error(errorText(e));
        }
      });
    },

    subscribeMine(cb) {
      if (!mineRef) {
        cb([]);
        return () => undefined;
      }
      return mineRef.onSnapshot(
        (s) => cb(cleanItems(s.exists ? s.data()?.items : [])),
        () => cb([]),
      );
    },

    subscribeCommunity(cb) {
      return db.collection('community').onSnapshot(
        (q) => cb(q.docs.map((d) => cleanRecord(d.id, d.data())).filter((r): r is CommunityRecord => !!r)),
        () => undefined,
      );
    },

    subscribePending(cb, onError) {
      if (!canModerate) {
        cb([]);
        return () => undefined;
      }
      const timer = window.setTimeout(() => onError?.('Les propositions ne sont pas encore joignables. Patientez ou revenez plus tard.'), 10000);
      const unsub = db.collection('submissions').onSnapshot(
        (q) => {
          if (!q.docs.some((d) => d.metadata.fromCache)) window.clearTimeout(timer);
          const all: PendingItem[] = q.docs.flatMap((d) =>
            cleanItems(d.data()?.items).map((it) => ({ ...it, authorId: d.id })),
          );
          cb(all.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
        },
        (e) => {
          window.clearTimeout(timer);
          onError?.(errorText(e));
        },
      );
      return () => {
        window.clearTimeout(timer);
        unsub();
      };
    },

    approve(item, { addressVerified }) {
      return serial(async () => {
        const record = {
          ...item.proposal,
          authorId: item.authorId,
          approvedAt: new Date().toISOString(),
          addressVerified,
        };
        await db.doc(`community/${item.id}`).set(record as unknown as Record<string, unknown>);
        await setStatus(db, item, 'approved');
      });
    },

    reject(item) {
      return serial(() => setStatus(db, item, 'rejected'));
    },
  };
}

async function setStatus(db: Db, item: PendingItem, status: 'approved' | 'rejected') {
  const ref = db.doc(`submissions/${item.authorId}`);
  const snap = await ref.get();
  const items = cleanItems(snap.exists ? snap.data()?.items : []).map((it) =>
    it.id === item.id ? { ...it, status, decidedAt: new Date().toISOString() } : it,
  );
  await ref.set({ items, updatedAt: new Date().toISOString() });
}

/** Réduit la photo (1600px max, JPEG) avant envoi. */
export async function downscale(file: File, max = 1600, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('image illisible'))), 'image/jpeg', quality),
  );
}
