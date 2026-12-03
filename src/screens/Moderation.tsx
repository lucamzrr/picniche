import { useEffect, useState } from 'react';
import { IconBack } from '../components/Icons';
import { getCategory } from '../data/categories';
import { getCity } from '../data/cities';
import type { CommunityBackend, PendingItem } from '../lib/community';

const goBack = () => {
  if (window.history.length > 1) window.history.back();
  else window.location.hash = '#proposer';
};

export function Moderation({ backend }: { backend: CommunityBackend | null }) {
  const [items, setItems] = useState<PendingItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'pending' | 'done'>('pending');

  useEffect(() => {
    if (!backend?.canModerate) return;
    return backend.subscribePending(
      (list) => {
        setItems(list);
        setLoaded(true);
        setError('');
      },
      setError,
    );
  }, [backend]);

  if (!backend) return null;
  if (!backend.canModerate) {
    return (
      <div className="page"><div className="empty"><p className="empty-title">Accès réservé</p><p className="empty-text">La modération est réservée à l’équipe PicNiche.</p></div></div>
    );
  }

  const act = async (item: PendingItem, kind: 'approve' | 'reject') => {
    setBusy(item.id);
    try {
      if (kind === 'approve') await backend.approve(item, { addressVerified: !!verified[item.id] });
      else await backend.reject(item);
    } catch {
      setError('Action impossible pour le moment. Réessayez.');
    } finally {
      setBusy(null);
    }
  };

  const pending = items.filter((i) => i.status === 'pending');
  const done = items.filter((i) => i.status !== 'pending').reverse();
  const list = tab === 'pending' ? pending : done;

  return (
    <div className="propose">
      <header className="sub-header">
        <button type="button" className="round-btn" onClick={goBack} aria-label="Retour"><IconBack /></button>
        <h1>Modération</h1>
      </header>
      <div className="page propose-body">
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'is-active' : ''} onClick={() => setTab('pending')}>À valider ({pending.length})</button>
          <button role="tab" aria-selected={tab === 'done'} className={tab === 'done' ? 'is-active' : ''} onClick={() => setTab('done')}>Traitées ({done.length})</button>
        </div>
        {error && <p className="notice-soft" role="alert">{error}</p>}
        {!loaded && !error && <p className="field-hint">Chargement des propositions…</p>}
        {loaded && list.length === 0 && (
          <div className="empty"><p className="empty-title">{tab === 'pending' ? 'Rien à valider' : 'Aucune proposition traitée'}</p></div>
        )}
        <ul className="mod-list">
          {list.map((it) => {
            const p = it.proposal;
            return (
              <li key={`${it.authorId}-${it.id}`} className="mod-card">
                {p.photoUrl && <img src={p.photoUrl} alt={`Photo proposée pour ${p.name}`} />}
                <div className="mod-body">
                  <p className="card-eyebrow">{getCategory(p.category).label} · {getCity(p.city).name}{p.area ? ` · ${p.area}` : ''}</p>
                  <h2>{p.name}</h2>
                  {it.author && <p className="mod-extra">Proposé par <strong>{it.author.username}</strong></p>}
                  <p className="mod-address">{p.address}{p.coords ? ' · position GPS fournie' : ' · sans position GPS'}</p>
                  <p>{p.description}</p>
                  {p.photoTip && <p className="mod-extra"><strong>Conseil photo :</strong> {p.photoTip}</p>}
                  {p.access && <p className="mod-extra"><strong>Accès :</strong> {p.access}</p>}
                  {p.moods.length > 0 && <p className="mod-extra"><strong>Ambiances :</strong> {p.moods.join(', ')}</p>}
                  {p.link && <p className="mod-extra"><a className="text-link" href={p.link} target="_blank" rel="noopener noreferrer">Voir la publication liée</a></p>}
                  {p.photoUrl && <p className="mod-extra">{p.rightsConfirmed ? 'Droits sur la photo confirmés par l’auteur.' : 'Droits sur la photo non confirmés.'}</p>}
                  <p className="mod-extra"><a className="text-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.address}, ${getCity(p.city).name}`)}`} target="_blank" rel="noopener noreferrer">Vérifier l’adresse sur Google Maps</a></p>
                  {it.status === 'pending' ? (
                    <>
                      <label className="check">
                        <input type="checkbox" checked={!!verified[it.id]} onChange={(e) => setVerified((v) => ({ ...v, [it.id]: e.target.checked }))} />
                        <span>J’ai vérifié l’adresse (active « Voir l’itinéraire »)</span>
                      </label>
                      <div className="mod-actions">
                        <button type="button" className="btn btn-primary" disabled={busy === it.id} onClick={() => act(it, 'approve')}>Publier</button>
                        <button type="button" className="btn btn-secondary" disabled={busy === it.id} onClick={() => act(it, 'reject')}>Refuser</button>
                      </div>
                    </>
                  ) : (
                    <span className={`status ${it.status === 'approved' ? 'is-approved' : 'is-rejected'}`}>{it.status === 'approved' ? 'Publié' : 'Refusé'}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
