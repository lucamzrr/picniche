import { CATEGORIES } from '../../data/categories';
import { isCityId } from '../../data/cities';
import type { CategoryId, LatLng } from '../../types';
import type { CommunityRecord, SpotProposal, SubmissionItem } from './types';

/**
 * Les données venant d'autres visiteurs ne sont jamais fiables :
 * on les relit champ par champ, on coupe les textes trop longs et on
 * n'accepte que les liens https.
 */
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isCategory = (v: unknown): v is CategoryId => CATEGORIES.some((c) => c.id === v);

export const safeHttps = (v: unknown): string | undefined => {
  const s = str(v, 500);
  return /^https:\/\/[^\s<>"']+$/i.test(s) ? s : undefined;
};

const safeCoords = (v: unknown): LatLng | null => {
  if (!v || typeof v !== 'object') return null;
  const { lat, lng } = v as Record<string, unknown>;
  return typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat, lng }
    : null;
};

const safePhotoUrl = (v: unknown): string | undefined => {
  const s = str(v, 2_000_000);
  if (/^\/_blob\/[A-Za-z0-9_-]+$/.test(s)) return s;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  return safeHttps(s);
};

export function cleanProposal(raw: unknown): SpotProposal | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = str(r.name, 80);
  if (!name || !isCityId(r.city) || !isCategory(r.category)) return null;
  return {
    name,
    city: r.city,
    category: r.category,
    area: str(r.area, 80),
    address: str(r.address, 160),
    moods: Array.isArray(r.moods) ? r.moods.map((m) => str(m, 30)).filter(Boolean).slice(0, 8) : [],
    description: str(r.description, 400),
    photoTip: str(r.photoTip, 300) || undefined,
    access: str(r.access, 160) || undefined,
    link: safeHttps(r.link),
    photoId: str(r.photoId, 100) || undefined,
    photoUrl: safePhotoUrl(r.photoUrl),
    rightsConfirmed: r.rightsConfirmed === true,
    coords: safeCoords(r.coords),
  };
}

export function cleanItems(raw: unknown): SubmissionItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((it) => {
    if (!it || typeof it !== 'object') return [];
    const r = it as Record<string, unknown>;
    const proposal = cleanProposal(r.proposal);
    const status = r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending';
    const id = str(r.id, 60);
    if (!proposal || !/^[A-Za-z0-9_-]+$/.test(id)) return [];
    return [{ id, status, createdAt: str(r.createdAt, 40), decidedAt: str(r.decidedAt, 40) || undefined, proposal }];
  });
}

export function cleanRecord(id: string, raw: unknown): CommunityRecord | null {
  const p = cleanProposal(raw);
  if (!p || !raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return { ...p, id, authorId: str(r.authorId, 100), approvedAt: str(r.approvedAt, 40), addressVerified: r.addressVerified === true };
}

export const newId = () =>
  `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
