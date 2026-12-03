import type { CategoryId, CityId, LatLng } from '../../types';

/** Ce que l'utilisateur remplit dans le formulaire « Proposer un spot ». */
export interface SpotProposal {
  name: string;
  city: CityId;
  category: CategoryId;
  area: string;
  address: string;
  moods: string[];
  description: string;
  photoTip?: string;
  access?: string;
  /** Lien vers une vidéo TikTok ou un post Instagram (https uniquement). */
  link?: string;
  /** Identifiant de la photo envoyée (base partagée) ou image locale (data URL, mode local). */
  photoId?: string;
  photoUrl?: string;
  /** L'auteur confirme avoir pris la photo ou avoir le droit de la partager. */
  rightsConfirmed: boolean;
  /** Position prise sur place avec le téléphone, sinon null (centre de la ville utilisé). */
  coords: LatLng | null;
}

export type ProposalStatus = 'pending' | 'approved' | 'rejected';

export interface SubmissionItem {
  id: string;
  status: ProposalStatus;
  createdAt: string;
  decidedAt?: string;
  proposal: SpotProposal;
}

/** Une proposition vue par l'équipe de modération (avec l'auteur). */
export interface PendingItem extends SubmissionItem {
  authorId: string;
}

/** Spot publié après validation (collection « community »). */
export interface CommunityRecord extends SpotProposal {
  id: string;
  authorId: string;
  approvedAt: string;
  /** L'équipe a vérifié l'adresse : l'itinéraire est alors activé (vers l'adresse). */
  addressVerified: boolean;
}

export interface CommunityBackend {
  /** `shared` = base de données partagée (tous les visiteurs) ; `local` = cet appareil seulement. */
  mode: 'shared' | 'local';
  canModerate: boolean;
  canSubmit: boolean;
  canUploadPhoto: boolean;
  uploadPhoto(file: File): Promise<{ id: string; url: string }>;
  submit(p: SpotProposal): Promise<void>;
  subscribeMine(cb: (items: SubmissionItem[]) => void): () => void;
  subscribeCommunity(cb: (records: CommunityRecord[]) => void): () => void;
  subscribePending(cb: (items: PendingItem[]) => void, onError?: (msg: string) => void): () => void;
  approve(item: PendingItem, opts: { addressVerified: boolean }): Promise<void>;
  reject(item: PendingItem): Promise<void>;
}
