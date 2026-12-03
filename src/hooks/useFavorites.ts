import { useCallback, useEffect, useState } from 'react';
import { readJSON, writeJSON } from '../lib/storage';

const KEY = 'picniche:favorites:v1';

/** Lit les favoris enregistrés en ignorant une valeur abîmée (autre format, saisie manuelle…). */
function readIds(): string[] {
  const raw = readJSON<unknown>(KEY, []);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
}

/** Favoris persistés sur l'appareil (localStorage), sans compte. */
export function useFavorites() {
  const [ids, setIds] = useState<string[]>(() => readIds());

  useEffect(() => writeJSON(KEY, ids), [ids]);

  // Synchronise plusieurs onglets ouverts.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setIds(readIds());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);
  const toggle = useCallback(
    (id: string) => setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev])),
    [],
  );

  return { ids, isFavorite, toggle };
}
