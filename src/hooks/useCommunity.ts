import { useEffect, useMemo, useState } from 'react';
import {
  getCommunityBackend,
  recordToSpot,
  type CommunityBackend,
  type CommunityRecord,
  type SubmissionItem,
} from '../lib/community';
import type { Spot } from '../types';

/** Spots validés de la communauté + propositions de l'utilisateur. Un seul abonnement par flux. */
export function useCommunity() {
  const [backend, setBackend] = useState<CommunityBackend | null>(null);
  const [records, setRecords] = useState<CommunityRecord[]>([]);
  const [mine, setMine] = useState<SubmissionItem[]>([]);

  useEffect(() => {
    let alive = true;
    getCommunityBackend().then((b) => alive && setBackend(b));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!backend) return;
    const u1 = backend.subscribeCommunity(setRecords);
    const u2 = backend.subscribeMine(setMine);
    return () => {
      u1();
      u2();
    };
  }, [backend]);

  const spots: Spot[] = useMemo(() => records.map(recordToSpot), [records]);
  return { backend, communitySpots: spots, mine };
}
