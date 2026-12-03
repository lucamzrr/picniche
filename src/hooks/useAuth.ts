import { useCallback, useEffect, useState } from 'react';
import { getSession, onSessionChange, rest, uploadImage, type Session } from '../lib/supabase';
import { supabaseEnabled } from '../lib/supabaseConfig';
import { downscale } from '../lib/community/sharedBackend';

export interface Profile {
  id: string;
  username: string;
  avatarUrl: string | null;
}

type ProfileRow = { id: string; username: string; avatar_url: string | null };

export const toProfile = (r: ProfileRow): Profile => ({
  id: r.id,
  username: r.username,
  avatarUrl: r.avatar_url && /^https:\/\//.test(r.avatar_url) ? r.avatar_url : null,
});

/** Session, profil public (pseudo + avatar) et statut admin de l'utilisateur connecté. */
export function useAuth() {
  const enabled = supabaseEnabled();
  const [session, setSession] = useState<Session | null>(() => (enabled ? getSession() : null));
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(enabled && !!getSession());

  useEffect(() => (enabled ? onSessionChange(setSession) : undefined), [enabled]);

  const uid = session?.user.id ?? null;

  const loadProfile = useCallback(async () => {
    if (!uid) {
      setProfile(null);
      setIsAdmin(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rows, admin] = await Promise.all([
        rest<ProfileRow[]>(`profiles?id=eq.${uid}&select=id,username,avatar_url`),
        rest<boolean>('rpc/is_admin', { method: 'POST', body: '{}' }).catch(() => false),
      ]);
      setProfile(rows[0] ? toProfile(rows[0]) : { id: uid, username: 'Moi', avatarUrl: null });
      setIsAdmin(admin === true);
    } catch {
      setProfile({ id: uid, username: 'Moi', avatarUrl: null });
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const updateProfile = useCallback(
    async (patch: { username?: string; avatar?: File }) => {
      if (!uid) return;
      const body: Record<string, string> = {};
      if (patch.username !== undefined) body.username = patch.username.trim().slice(0, 30);
      if (patch.avatar) {
        const blob = await downscale(patch.avatar, 400, 0.85);
        body.avatar_url = await uploadImage(blob, `avatar-${Date.now()}.jpg`);
      }
      const rows = await rest<ProfileRow[]>(`profiles?id=eq.${uid}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
        prefer: 'return=representation',
      });
      if (rows[0]) setProfile(toProfile(rows[0]));
    },
    [uid],
  );

  return { enabled, session, profile, isAdmin, loading, updateProfile };
}

export type AuthState = ReturnType<typeof useAuth>;
