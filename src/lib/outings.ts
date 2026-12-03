/**
 * Sorties : trouver quelqu'un pour aller sur un spot ou pour être pris en photo.
 * Visibles seulement par les membres connectés ; la discussion est réservée
 * à l'organisateur et aux participants acceptés (règles RLS : supabase/outings.sql).
 */
import { rest } from './supabase';
import type { CityId } from '../types';

export type LookingFor = 'company' | 'photographer' | 'both';
export type MemberStatus = 'pending' | 'accepted' | 'declined';

export const LOOKING_FOR: Record<LookingFor, { label: string; short: string }> = {
  company: { label: 'Quelqu’un pour y aller avec moi', short: 'Compagnie' },
  photographer: { label: 'Quelqu’un pour me prendre en photo', short: 'Photographe' },
  both: { label: 'Les deux : compagnie et photos', short: 'Compagnie + photos' },
};

export interface PublicProfile {
  id: string;
  username: string;
  avatarUrl: string | null;
}

export interface Outing {
  id: string;
  userId: string;
  spotId: string;
  spotName: string;
  city: CityId;
  startsAt: string;
  lookingFor: LookingFor;
  message: string;
  maxPeople: number;
  cancelled: boolean;
  acceptedCount: number;
  organizer: PublicProfile | null;
}

export interface OutingMember {
  userId: string;
  status: MemberStatus;
  note: string;
  createdAt: string;
  profile: PublicProfile | null;
}

export interface OutingMessage {
  id: number;
  userId: string;
  body: string;
  createdAt: string;
  profile: PublicProfile | null;
}

type ProfileRow = { id: string; username: string; avatar_url: string | null } | null;
const toProfile = (p: ProfileRow | undefined): PublicProfile | null =>
  p ? { id: p.id, username: p.username, avatarUrl: p.avatar_url && /^https:\/\//.test(p.avatar_url) ? p.avatar_url : null } : null;

type OutingRow = {
  id: string;
  user_id: string;
  spot_id: string;
  spot_name: string;
  city: CityId;
  starts_at: string;
  looking_for: LookingFor;
  message: string;
  max_people: number;
  cancelled: boolean;
  accepted_count: number;
  profiles: ProfileRow;
};

const OUTING_SELECT = 'id,user_id,spot_id,spot_name,city,starts_at,looking_for,message,max_people,cancelled,accepted_count,profiles!outings_user_id_fkey(id,username,avatar_url)';

const toOuting = (r: OutingRow): Outing => ({
  id: r.id,
  userId: r.user_id,
  spotId: r.spot_id,
  spotName: r.spot_name,
  city: r.city,
  startsAt: r.starts_at,
  lookingFor: r.looking_for in LOOKING_FOR ? r.looking_for : 'company',
  message: r.message ?? '',
  maxPeople: r.max_people,
  cancelled: r.cancelled,
  acceptedCount: r.accepted_count ?? 0,
  organizer: toProfile(r.profiles),
});

/** Sorties à venir (depuis 2 h avant maintenant), d'une ville ou d'un spot. */
export async function listOutings(filter: { city?: CityId; spotId?: string }): Promise<Outing[]> {
  const since = new Date(Date.now() - 2 * 3600_000).toISOString();
  const q = [
    `select=${OUTING_SELECT}`,
    `starts_at=gte.${encodeURIComponent(since)}`,
    'cancelled=is.false',
    'order=starts_at.asc',
    'limit=100',
  ];
  if (filter.city) q.push(`city=eq.${filter.city}`);
  if (filter.spotId) q.push(`spot_id=eq.${encodeURIComponent(filter.spotId)}`);
  const rows = await rest<OutingRow[]>(`outings?${q.join('&')}`);
  return rows.map(toOuting);
}

/** Sorties que j'organise ou que j'ai demandé à rejoindre (à venir). */
export async function listMyOutings(uid: string): Promise<{ outing: Outing; status: MemberStatus | 'owner' }[]> {
  const since = new Date(Date.now() - 2 * 3600_000).toISOString();
  const [own, joined] = await Promise.all([
    rest<OutingRow[]>(`outings?select=${OUTING_SELECT}&user_id=eq.${uid}&starts_at=gte.${encodeURIComponent(since)}&order=starts_at.asc`),
    rest<{ status: MemberStatus; outings: OutingRow | null }[]>(
      `outing_members?select=status,outings(${OUTING_SELECT})&user_id=eq.${uid}`,
    ),
  ]);
  const mine = own.map((r) => ({ outing: toOuting(r), status: 'owner' as const }));
  const others = joined
    .filter((j) => j.outings && j.outings.starts_at >= since)
    .map((j) => ({ outing: toOuting(j.outings!), status: j.status }));
  return [...mine, ...others].sort((a, b) => a.outing.startsAt.localeCompare(b.outing.startsAt));
}

export async function getOuting(id: string): Promise<Outing | null> {
  const rows = await rest<OutingRow[]>(`outings?select=${OUTING_SELECT}&id=eq.${encodeURIComponent(id)}`);
  return rows[0] ? toOuting(rows[0]) : null;
}

export async function createOuting(o: {
  userId: string;
  spotId: string;
  spotName: string;
  city: CityId;
  startsAt: string;
  lookingFor: LookingFor;
  message: string;
  maxPeople: number;
}): Promise<string> {
  const rows = await rest<{ id: string }[]>('outings', {
    method: 'POST',
    body: JSON.stringify({
      user_id: o.userId,
      spot_id: o.spotId,
      spot_name: o.spotName.slice(0, 80),
      city: o.city,
      starts_at: o.startsAt,
      looking_for: o.lookingFor,
      message: o.message.trim().slice(0, 500),
      max_people: o.maxPeople,
    }),
    prefer: 'return=representation',
  });
  return rows[0].id;
}

export async function cancelOuting(id: string): Promise<void> {
  await rest(`outings?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ cancelled: true }), prefer: 'return=minimal' });
}

/* ---------- Participants ---------- */

type MemberRow = { user_id: string; status: MemberStatus; note: string; created_at: string; profiles: ProfileRow };

export async function listMembers(outingId: string): Promise<OutingMember[]> {
  const rows = await rest<MemberRow[]>(
    `outing_members?select=user_id,status,note,created_at,profiles(id,username,avatar_url)&outing_id=eq.${encodeURIComponent(outingId)}&order=created_at.asc`,
  );
  return rows.map((r) => ({ userId: r.user_id, status: r.status, note: r.note ?? '', createdAt: r.created_at, profile: toProfile(r.profiles) }));
}

export async function requestToJoin(outingId: string, userId: string, note: string): Promise<void> {
  await rest('outing_members', {
    method: 'POST',
    body: JSON.stringify({ outing_id: outingId, user_id: userId, note: note.trim().slice(0, 300) }),
    prefer: 'return=minimal',
  });
}

export async function setMemberStatus(outingId: string, userId: string, status: 'accepted' | 'declined'): Promise<void> {
  await rest(`outing_members?outing_id=eq.${encodeURIComponent(outingId)}&user_id=eq.${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
    prefer: 'return=minimal',
  });
}

export async function leaveOuting(outingId: string, userId: string): Promise<void> {
  await rest(`outing_members?outing_id=eq.${encodeURIComponent(outingId)}&user_id=eq.${userId}`, { method: 'DELETE', prefer: 'return=minimal' });
}

/* ---------- Discussion ---------- */

type MessageRow = { id: number; user_id: string; body: string; created_at: string; profiles: ProfileRow };

export async function listMessages(outingId: string): Promise<OutingMessage[]> {
  const rows = await rest<MessageRow[]>(
    `outing_messages?select=id,user_id,body,created_at,profiles(id,username,avatar_url)&outing_id=eq.${encodeURIComponent(outingId)}&order=created_at.asc&limit=300`,
  );
  return rows.map((r) => ({ id: r.id, userId: r.user_id, body: r.body, createdAt: r.created_at, profile: toProfile(r.profiles) }));
}

export async function sendMessage(outingId: string, userId: string, body: string): Promise<void> {
  await rest('outing_messages', {
    method: 'POST',
    body: JSON.stringify({ outing_id: outingId, user_id: userId, body: body.trim().slice(0, 1000) }),
    prefer: 'return=minimal',
  });
}

/* ---------- Signalement ---------- */

export async function report(r: { reporterId: string; outingId?: string; userId?: string; reason: string }): Promise<void> {
  await rest('reports', {
    method: 'POST',
    body: JSON.stringify({ reporter_id: r.reporterId, outing_id: r.outingId ?? null, reported_user: r.userId ?? null, reason: r.reason.trim().slice(0, 500) }),
    prefer: 'return=minimal',
  });
}

/* ---------- Affichage ---------- */

export function formatWhen(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400_000);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (sameDay(d, today)) return `Aujourd’hui à ${time}`;
  if (sameDay(d, tomorrow)) return `Demain à ${time}`;
  const day = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} à ${time}`;
}
