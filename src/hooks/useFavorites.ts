import { useCallback, useEffect, useRef, useState } from 'react';
import { readJSON, writeJSON } from '../lib/storage';
import { rest, type Session } from '../lib/supabase';

const KEY = 'picniche:favorites:v1';

/** Lit les favoris enregistrés en ignorant une valeur abîmée (autre format, saisie manuelle…). */
function readIds(): string[] {
  const raw = readJSON<unknown>(KEY, []);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
}

const validId = (id: string) => id.length > 0 && id.length <= 80;

/**
 * Favoris : enregistrés sur l'appareil, et synchronisés avec le compte quand on est connecté
 * (les favoris faits avant la connexion sont ajoutés au compte).
 */
export function useFavorites(session: Session | null = null) {
  const [ids, setIds] = useState<string[]>(() => readIds());
  const uid = session?.user.id ?? null;
  const uidRef = useRef(uid);
  uidRef.current = uid;

  useEffect(() => writeJSON(KEY, ids), [ids]);

  // Synchronise plusieurs onglets ouverts.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setIds(readIds());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Connexion : fusion des favoris de l'appareil et du compte.
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    (async () => {
      try {
        const rows = await rest<{ spot_id: string }[]>(`favorites?select=spot_id&order=created_at.desc`);
        if (!alive) return;
        const remote = rows.map((r) => r.spot_id);
        const local = readIds();
        const missing = local.filter((id) => !remote.includes(id) && validId(id));
        if (missing.length) {
          await rest('favorites', {
            method: 'POST',
            body: JSON.stringify(missing.map((spot_id) => ({ user_id: uid, spot_id }))),
            prefer: 'resolution=ignore-duplicates,return=minimal',
          });
        }
        if (alive) setIds([...local, ...remote.filter((id) => !local.includes(id))]);
      } catch {
        /* hors ligne : on garde les favoris de l'appareil */
      }
    })();
    return () => {
      alive = false;
    };
  }, [uid]);

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const toggle = useCallback((id: string) => {
    const removing = idsRef.current.includes(id);
    setIds((prev) => (removing ? prev.filter((x) => x !== id) : [id, ...prev.filter((x) => x !== id)]));
    const owner = uidRef.current;
    if (owner && validId(id)) {
      const req = removing
        ? rest(`favorites?spot_id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', prefer: 'return=minimal' })
        : rest('favorites', {
            method: 'POST',
            body: JSON.stringify({ user_id: owner, spot_id: id }),
            prefer: 'resolution=ignore-duplicates,return=minimal',
          });
      req.catch(() => undefined);
    }
  }, []);

  return { ids, isFavorite, toggle };
}
