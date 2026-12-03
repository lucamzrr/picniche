import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Avatar } from '../components/Avatar';
import { IconBack, IconPlus } from '../components/Icons';
import { CITIES, getCity } from '../data/cities';
import type { AuthState } from '../hooks/useAuth';
import {
  LOOKING_FOR,
  cancelOuting,
  createOuting,
  formatWhen,
  getOuting,
  leaveOuting,
  listMembers,
  listMessages,
  listMyOutings,
  listOutings,
  report,
  requestToJoin,
  sendMessage,
  setMemberStatus,
  type LookingFor,
  type MemberStatus,
  type Outing,
  type OutingMember,
  type OutingMessage,
} from '../lib/outings';
import type { CityId, Spot } from '../types';

const goBack = (fallback: string) => () => {
  if (window.history.length > 1) window.history.back();
  else window.location.hash = fallback;
};

function SubHeader({ title, fallback }: { title: string; fallback: string }) {
  return (
    <header className="sub-header">
      <button type="button" className="round-btn" onClick={goBack(fallback)} aria-label="Retour"><IconBack /></button>
      <h1>{title}</h1>
    </header>
  );
}

function NeedAccount({ text }: { text: string }) {
  return (
    <div className="empty">
      <p className="empty-title">Connecte-toi pour continuer</p>
      <p className="empty-text">{text}</p>
      <div className="empty-actions"><a className="btn btn-primary" href="#compte">Se connecter ou créer un compte</a></div>
    </div>
  );
}

function SafetyTips() {
  return (
    <details className="safety">
      <summary>Conseils pour une sortie en sécurité</summary>
      <ul>
        <li>Retrouvez-vous dans un lieu public et fréquenté, de préférence en journée.</li>
        <li>Prévenez un proche : où vous allez, avec qui et jusqu’à quelle heure.</li>
        <li>Gardez vos échanges dans PicNiche tant que vous ne connaissez pas la personne.</li>
        <li>Partez quand vous voulez. Si quelque chose vous met mal à l’aise, signalez-le.</li>
        <li>En cas de danger, appelez le 17 ou le 112.</li>
      </ul>
    </details>
  );
}

const statusLabel = (s: MemberStatus | 'owner') =>
  s === 'owner' ? 'Tu organises' : s === 'accepted' ? 'Tu participes' : s === 'pending' ? 'Demande envoyée' : 'Demande refusée';

function OutingCard({ o, badge }: { o: Outing; badge?: string }) {
  const full = o.acceptedCount >= o.maxPeople;
  return (
    <li>
      <a className="outing-card" href={`#sortie-${o.id}`}>
        <div className="outing-top">
          <Avatar name={o.organizer?.username ?? '?'} url={o.organizer?.avatarUrl ?? null} size={40} />
          <div className="outing-who">
            <strong>{o.organizer?.username ?? 'Membre'}</strong>
            <span>{formatWhen(o.startsAt)}</span>
          </div>
          {badge && <span className="status is-pending">{badge}</span>}
        </div>
        <p className="outing-spot">{o.spotName}</p>
        <p className="outing-meta">
          <span className="tag">{LOOKING_FOR[o.lookingFor].short}</span>
          <span>{full ? 'Complet' : `${o.maxPeople - o.acceptedCount} place${o.maxPeople - o.acceptedCount > 1 ? 's' : ''}`}</span>
        </p>
        {o.message && <p className="outing-msg">{o.message}</p>}
      </a>
    </li>
  );
}

/* ---------- Liste ---------- */

export function OutingsList({ auth, cityId, onCity }: { auth: AuthState; cityId: CityId; onCity: (c: CityId) => void }) {
  const uid = auth.session?.user.id ?? null;
  const [outings, setOutings] = useState<Outing[] | null>(null);
  const [mine, setMine] = useState<{ outing: Outing; status: MemberStatus | 'owner' }[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setOutings(null);
    Promise.all([listOutings({ city: cityId }), listMyOutings(uid)])
      .then(([list, my]) => {
        if (!alive) return;
        setOutings(list);
        setMine(my.filter((m) => m.status !== 'declined' && !m.outing.cancelled));
        setError('');
      })
      .catch(() => alive && setError('Impossible de charger les sorties. Vérifie ta connexion.'));
    return () => {
      alive = false;
    };
  }, [uid, cityId]);

  const mineIds = new Set(mine.map((m) => m.outing.id));
  const others = (outings ?? []).filter((o) => !mineIds.has(o.id));

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="page-title">Sorties</h1>
        <p className="page-sub">Ne va plus seul sur un spot : trouve quelqu’un pour t’accompagner ou te prendre en photo.</p>
      </header>
      {!auth.enabled ? (
        <div className="empty"><p className="empty-text">Les sorties ne sont pas disponibles sur cette version.</p></div>
      ) : !uid ? (
        <NeedAccount text="Les sorties sont réservées aux membres : crée ton compte pour voir qui va sur quel spot, et proposer la tienne." />
      ) : (
        <>
          <div className="cities" role="group" aria-label="Ville">
            {CITIES.map((c) => (
              <button key={c.id} type="button" className={`city ${c.id === cityId ? 'is-active' : ''}`} aria-pressed={c.id === cityId} onClick={() => onCity(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <a className="btn btn-primary outing-new" href="#sortie-nouvelle"><IconPlus width={18} height={18} /> Proposer une sortie</a>
          {error && <p className="notice-error" role="alert">{error}</p>}

          {mine.length > 0 && (
            <section className="outing-section">
              <h2>Mes sorties</h2>
              <ul className="outing-list">
                {mine.map((m) => <OutingCard key={m.outing.id} o={m.outing} badge={statusLabel(m.status)} />)}
              </ul>
            </section>
          )}

          <section className="outing-section">
            <h2>À venir à {getCity(cityId).name}</h2>
            {outings === null && !error ? (
              <p className="page-sub">Chargement…</p>
            ) : others.length === 0 ? (
              <div className="empty">
                <p className="empty-title">Aucune sortie pour l’instant</p>
                <p className="empty-text">Sois le premier : choisis un spot et propose un créneau.</p>
              </div>
            ) : (
              <ul className="outing-list">{others.map((o) => <OutingCard key={o.id} o={o} />)}</ul>
            )}
          </section>
          <SafetyTips />
        </>
      )}
    </div>
  );
}

/* ---------- Nouvelle sortie ---------- */

const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function NewOuting({ auth, spots, spotId, defaultCity }: { auth: AuthState; spots: Spot[]; spotId?: string; defaultCity: CityId }) {
  const uid = auth.session?.user.id ?? null;
  const preset = spots.find((s) => s.id === spotId);
  const [city, setCity] = useState<CityId>(preset?.city ?? defaultCity);
  const [chosen, setChosen] = useState(preset?.id ?? '');
  const [when, setWhen] = useState(() => {
    const d = new Date(Date.now() + 86400_000);
    d.setHours(17, 0, 0, 0);
    return toLocalInput(d);
  });
  const [lookingFor, setLookingFor] = useState<LookingFor>('both');
  const [maxPeople, setMaxPeople] = useState(2);
  const [message, setMessage] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (preset) {
      setCity(preset.city);
      setChosen(preset.id);
    }
  }, [preset]);

  const citySpots = useMemo(() => spots.filter((s) => s.city === city).sort((a, b) => a.name.localeCompare(b.name, 'fr')), [spots, city]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const spot = spots.find((s) => s.id === chosen);
    if (!spot) return setError('Choisis un spot.');
    const date = new Date(when);
    if (Number.isNaN(date.getTime()) || date.getTime() < Date.now() + 15 * 60_000) return setError('Choisis une date et une heure à venir.');
    if (date.getTime() > Date.now() + 90 * 86400_000) return setError('Choisis une date dans les 3 prochains mois.');
    if (!agree) return setError('Confirme les conditions ci-dessous pour publier ta sortie.');
    if (!uid) return;
    setBusy(true);
    try {
      const id = await createOuting({ userId: uid, spotId: spot.id, spotName: spot.name, city: spot.city, startsAt: date.toISOString(), lookingFor, message, maxPeople });
      window.location.replace(`#sortie-${id}`);
    } catch (err) {
      setError((err as Error).message || 'Publication impossible. Réessaie.');
      setBusy(false);
    }
  };

  return (
    <div className="sub-page">
      <SubHeader title="Proposer une sortie" fallback="#sorties" />
      <div className="page propose-body">
        {!uid ? (
          <NeedAccount text="Crée ton compte pour proposer une sortie et trouver quelqu’un pour t’accompagner." />
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            {error && <p className="notice-error" role="alert">{error}</p>}
            <div className="field-row">
              <label className="field">
                <span className="field-label">Ville</span>
                <select value={city} onChange={(e) => { setCity(e.target.value as CityId); setChosen(''); }}>
                  {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Personnes recherchées</span>
                <select value={maxPeople} onChange={(e) => setMaxPeople(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
            <label className="field">
              <span className="field-label">Spot</span>
              <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
                <option value="">Choisir un spot…</option>
                {citySpots.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.area}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Date et heure</span>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} min={toLocalInput(new Date())} />
            </label>
            <fieldset className="field">
              <legend className="field-label">Je cherche</legend>
              <div className="chip-grid">
                {(Object.keys(LOOKING_FOR) as LookingFor[]).map((k) => (
                  <button key={k} type="button" className={`chip ${lookingFor === k ? 'is-active' : ''}`} aria-pressed={lookingFor === k} onClick={() => setLookingFor(k)}>
                    {LOOKING_FOR[k].label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="field">
              <span className="field-label">Message <em>facultatif</em></span>
              <textarea rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. Je veux faire des portraits au coucher du soleil, je peux aussi te prendre en photo !" />
              <span className="field-hint">Ne mets pas ton numéro ni ton adresse : vous pourrez discuter dans PicNiche.</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>J’ai 18 ans ou plus, le rendez-vous a lieu dans un lieu public, et je reste respectueux avec les participants.</span>
            </label>
            <SafetyTips />
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Publication…' : 'Publier la sortie'}</button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- Détail d'une sortie ---------- */

export function OutingDetail({ auth, id, spots }: { auth: AuthState; id: string; spots: Spot[] }) {
  const uid = auth.session?.user.id ?? null;
  const [outing, setOuting] = useState<Outing | null | undefined>(undefined);
  const [members, setMembers] = useState<OutingMember[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;
    try {
      const [o, m] = await Promise.all([getOuting(id), listMembers(id)]);
      setOuting(o);
      setMembers(m);
    } catch {
      setError('Impossible de charger la sortie.');
    }
  }, [id, uid]);

  useEffect(() => {
    load();
  }, [load]);

  if (!uid) {
    return (
      <div className="sub-page">
        <SubHeader title="Sortie" fallback="#sorties" />
        <div className="page propose-body"><NeedAccount text="Connecte-toi pour voir cette sortie et demander à y participer." /></div>
      </div>
    );
  }
  if (outing === undefined) {
    return <div className="sub-page"><SubHeader title="Sortie" fallback="#sorties" /><div className="page propose-body"><p className="page-sub">{error || 'Chargement…'}</p></div></div>;
  }
  if (outing === null) {
    return (
      <div className="sub-page">
        <SubHeader title="Sortie" fallback="#sorties" />
        <div className="page propose-body"><div className="empty"><p className="empty-title">Sortie introuvable</p><p className="empty-text">Elle a peut-être été supprimée.</p><div className="empty-actions"><a className="btn btn-primary" href="#sorties">Voir les sorties</a></div></div></div>
      </div>
    );
  }

  const isOwner = outing.userId === uid;
  const me = members.find((m) => m.userId === uid);
  const isMember = isOwner || me?.status === 'accepted';
  const accepted = members.filter((m) => m.status === 'accepted');
  const pending = members.filter((m) => m.status === 'pending');
  const full = outing.acceptedCount >= outing.maxPeople;
  const spot = spots.find((s) => s.id === outing.spotId);
  const past = new Date(outing.startsAt).getTime() < Date.now() - 2 * 3600_000;

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message || 'Action impossible. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (!agree) return setError('Confirme les conditions pour envoyer ta demande.');
    act(() => requestToJoin(outing.id, uid, note));
  };

  const askReport = (userId?: string) => {
    const reason = window.prompt('Explique en quelques mots ce qui pose problème. L’équipe PicNiche lira ton signalement.');
    if (reason && reason.trim()) {
      act(async () => {
        await report({ reporterId: uid, outingId: outing.id, userId, reason });
        window.alert('Merci, ton signalement a été envoyé à l’équipe.');
      });
    }
  };

  return (
    <div className="sub-page">
      <SubHeader title="Sortie" fallback="#sorties" />
      <div className="page propose-body outing-detail">
        {outing.cancelled && <p className="notice-error">Cette sortie a été annulée par l’organisateur.</p>}
        <p className="eyebrow">{getCity(outing.city).name} · {LOOKING_FOR[outing.lookingFor].short}</p>
        <h2 className="detail-title">{outing.spotName}</h2>
        <p className="outing-when">{formatWhen(outing.startsAt)}</p>
        {spot && <a className="text-link" href={`#spot-${spot.id}`}>Voir la fiche du spot</a>}

        <div className="outing-top outing-organizer">
          <Avatar name={outing.organizer?.username ?? '?'} url={outing.organizer?.avatarUrl ?? null} size={48} />
          <div className="outing-who">
            <span>Organisé par</span>
            <strong>{isOwner ? 'toi' : outing.organizer?.username ?? 'Membre'}</strong>
          </div>
        </div>
        <p className="outing-looking">{LOOKING_FOR[outing.lookingFor].label}</p>
        {outing.message && <p className="detail-desc">{outing.message}</p>}
        <p className="page-sub">{accepted.length} / {outing.maxPeople} participant{outing.maxPeople > 1 ? 's' : ''}{full ? ' · complet' : ''}</p>

        {error && <p className="notice-error" role="alert">{error}</p>}

        {/* Visiteur : demander à venir */}
        {!isOwner && !me && !outing.cancelled && !past && (
          full ? (
            <p className="notice-soft">Cette sortie est complète.</p>
          ) : (
            <form className="form account-block" onSubmit={join}>
              <h2>Je veux venir</h2>
              <label className="field">
                <span className="field-label">Petit mot pour l’organisateur <em>facultatif</em></span>
                <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Salut ! Je fais de la photo depuis 2 ans, je peux te shooter avec mon appareil." />
              </label>
              <label className="check">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>J’ai 18 ans ou plus et je resterai respectueux avec les participants.</span>
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy}>Demander à venir</button>
            </form>
          )
        )}
        {me?.status === 'pending' && (
          <div className="notice-soft">
            Demande envoyée : l’organisateur doit l’accepter. Tu pourras alors discuter avec le groupe.
            <button type="button" className="text-btn outing-inline" onClick={() => act(() => leaveOuting(outing.id, uid))} disabled={busy}>Annuler ma demande</button>
          </div>
        )}
        {me?.status === 'declined' && <p className="notice-soft">L’organisateur n’a pas retenu ta demande pour cette sortie.</p>}

        {/* Organisateur : demandes en attente */}
        {isOwner && pending.length > 0 && (
          <section className="account-block">
            <h2>Demandes ({pending.length})</h2>
            <ul className="member-list">
              {pending.map((m) => (
                <li key={m.userId}>
                  <div className="outing-top">
                    <Avatar name={m.profile?.username ?? '?'} url={m.profile?.avatarUrl ?? null} size={36} />
                    <div className="outing-who"><strong>{m.profile?.username ?? 'Membre'}</strong>{m.note && <span>« {m.note} »</span>}</div>
                  </div>
                  <div className="mod-actions">
                    <button type="button" className="btn btn-primary btn-small" disabled={busy || full} onClick={() => act(() => setMemberStatus(outing.id, m.userId, 'accepted'))}>Accepter</button>
                    <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => act(() => setMemberStatus(outing.id, m.userId, 'declined'))}>Refuser</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Groupe */}
        {isMember && (
          <section className="account-block">
            <h2>Participants</h2>
            <ul className="member-list">
              <li>
                <div className="outing-top">
                  <Avatar name={outing.organizer?.username ?? '?'} url={outing.organizer?.avatarUrl ?? null} size={36} />
                  <div className="outing-who"><strong>{outing.organizer?.username}</strong><span>Organisateur</span></div>
                </div>
              </li>
              {accepted.map((m) => (
                <li key={m.userId}>
                  <div className="outing-top">
                    <Avatar name={m.profile?.username ?? '?'} url={m.profile?.avatarUrl ?? null} size={36} />
                    <div className="outing-who"><strong>{m.profile?.username ?? 'Membre'}</strong></div>
                    {isOwner && <button type="button" className="text-btn" onClick={() => act(() => leaveOuting(outing.id, m.userId))} disabled={busy}>Retirer</button>}
                    {m.userId !== uid && <button type="button" className="text-btn" onClick={() => askReport(m.userId)}>Signaler</button>}
                  </div>
                </li>
              ))}
            </ul>
            <Chat outingId={outing.id} uid={uid} />
          </section>
        )}

        <div className="outing-footer">
          {isOwner && !outing.cancelled && (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => window.confirm('Annuler cette sortie ? Les participants le verront.') && act(() => cancelOuting(outing.id))}>
              Annuler la sortie
            </button>
          )}
          {me?.status === 'accepted' && (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act(() => leaveOuting(outing.id, uid))}>Quitter la sortie</button>
          )}
          {!isOwner && <button type="button" className="link-btn" onClick={() => askReport(outing.userId)}>Signaler cette sortie</button>}
        </div>
        <SafetyTips />
      </div>
    </div>
  );
}

/* ---------- Discussion du groupe ---------- */

function Chat({ outingId, uid }: { outingId: string; uid: string }) {
  const [messages, setMessages] = useState<OutingMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const count = useRef(0);

  const refresh = useCallback(() => {
    listMessages(outingId)
      .then((m) => {
        setMessages(m);
        if (m.length !== count.current) {
          count.current = m.length;
          requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'nearest' }));
        }
      })
      .catch(() => undefined);
  }, [outingId]);

  useEffect(() => {
    refresh();
    const t = window.setInterval(() => document.visibilityState === 'visible' && refresh(), 8000);
    return () => window.clearInterval(t);
  }, [refresh]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError('');
    try {
      await sendMessage(outingId, uid, text);
      setText('');
      refresh();
    } catch {
      setError('Message non envoyé. Réessaie.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="chat">
      <h2>Discussion du groupe</h2>
      <ul className="chat-list" aria-live="polite">
        {messages.length === 0 && <li className="chat-empty">Dites bonjour et calez le point de rendez-vous ici.</li>}
        {messages.map((m) => (
          <li key={m.id} className={`chat-msg ${m.userId === uid ? 'is-me' : ''}`}>
            {m.userId !== uid && <Avatar name={m.profile?.username ?? '?'} url={m.profile?.avatarUrl ?? null} size={28} />}
            <div>
              {m.userId !== uid && <span className="chat-name">{m.profile?.username}</span>}
              <p>{m.body}</p>
              <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
            </div>
          </li>
        ))}
      </ul>
      <div ref={endRef} />
      {error && <p className="field-error">{error}</p>}
      <form className="chat-form" onSubmit={send}>
        <label htmlFor="chat-input" className="sr-only">Ton message</label>
        <input id="chat-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Écris un message…" autoComplete="off" />
        <button type="submit" className="btn btn-primary btn-small" disabled={sending || !text.trim()}>Envoyer</button>
      </form>
    </div>
  );
}
