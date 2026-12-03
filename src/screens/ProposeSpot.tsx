import { useEffect, useRef, useState, type FormEvent } from 'react';
import { IconBack, IconCamera, IconLocate } from '../components/Icons';
import { CATEGORIES, getCategory } from '../data/categories';
import { CITIES, getCity } from '../data/cities';
import { getCurrentPosition, nearestCity } from '../lib/geo';
import { safeHttps } from '../lib/community/sanitize';
import type { CommunityBackend, SpotProposal, SubmissionItem } from '../lib/community';
import type { CategoryId, CityId, LatLng } from '../types';

interface Props {
  backend: CommunityBackend | null;
  mine: SubmissionItem[];
  defaultCity: CityId;
}

const STATUS: Record<SubmissionItem['status'], { label: string; cls: string }> = {
  pending: { label: 'En attente de validation', cls: 'is-pending' },
  approved: { label: 'Publié', cls: 'is-approved' },
  rejected: { label: 'Non retenu', cls: 'is-rejected' },
};

const goBack = () => {
  if (window.history.length > 1) window.history.back();
  else window.location.hash = '#explorer';
};

export function ProposeSpot({ backend, mine, defaultCity }: Props) {
  const [name, setName] = useState('');
  const [city, setCity] = useState<CityId>(defaultCity);
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [moods, setMoods] = useState('');
  const [description, setDescription] = useState('');
  const [photoTip, setPhotoTip] = useState('');
  const [access, setAccess] = useState('');
  const [link, setLink] = useState('');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [geoMsg, setGeoMsg] = useState('');
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [rights, setRights] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [done, setDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  const locate = async () => {
    setGeoMsg('Localisation…');
    try {
      const pos = await getCurrentPosition();
      const { city: near, km } = nearestCity(pos);
      setCoords(pos);
      if (km < 40) setCity(near.id);
      setGeoMsg('Position enregistrée : le spot sera placé précisément sur la carte.');
    } catch {
      setGeoMsg('Position indisponible. Pas grave : l’adresse suffit.');
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Indiquez le nom du lieu.';
    if (!category) e.category = 'Choisissez une catégorie.';
    if (address.trim().length < 5) e.address = 'Indiquez l’adresse ou la rue.';
    if (description.trim().length < 15) e.description = 'Décrivez le lieu en une ou deux phrases.';
    if (link.trim() && !safeHttps(link.trim())) e.link = 'Le lien doit commencer par https://';
    if (photo && !rights) e.rights = 'Confirmez que vous avez le droit de partager cette photo.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!backend || sending || !validate()) return;
    setSending(true);
    setSendError('');
    try {
      let photoId: string | undefined;
      let photoUrl: string | undefined;
      if (photo && backend.canUploadPhoto) {
        const up = await backend.uploadPhoto(photo.file);
        photoId = up.id;
        photoUrl = up.url;
      }
      const proposal: SpotProposal = {
        name: name.trim(),
        city,
        category: category!,
        area: area.trim(),
        address: address.trim(),
        moods: moods.split(',').map((m) => m.trim().toLowerCase()).filter(Boolean).slice(0, 8),
        description: description.trim(),
        photoTip: photoTip.trim() || undefined,
        access: access.trim() || undefined,
        link: safeHttps(link.trim()),
        photoId,
        photoUrl,
        rightsConfirmed: !!photo && rights,
        coords,
      };
      await backend.submit(proposal);
      setDone(true);
      window.scrollTo(0, 0);
    } catch (e) {
      setSendError(e instanceof Error ? e.message : 'Envoi impossible pour le moment.');
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setName(''); setCategory(null); setAddress(''); setArea(''); setMoods(''); setDescription('');
    setPhotoTip(''); setAccess(''); setLink(''); setCoords(null); setGeoMsg(''); setPhoto(null); setRights(false);
    setErrors({}); setDone(false);
  };

  const pendingCount = mine.filter((m) => m.status === 'pending').length;

  return (
    <div className="propose">
      <header className="sub-header">
        <button type="button" className="round-btn" onClick={goBack} aria-label="Retour"><IconBack /></button>
        <h1>Proposer un spot</h1>
      </header>

      <div className="page propose-body">
        {done ? (
          <section className="done-card" aria-live="polite">
            <h2>Merci, votre spot est envoyé.</h2>
            <p>L’équipe PicNiche vérifie l’adresse et la photo avant de le publier. Vous suivez son statut ci-dessous.</p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={reset}>Proposer un autre spot</button>
              <a className="btn btn-secondary" href="#explorer">Retour à l’exploration</a>
            </div>
          </section>
        ) : (
          <>
            <p className="propose-intro">
              Vous connaissez une porte, une ruelle ou un café qui mérite une photo ? Partagez-le. Chaque proposition est
              vérifiée avant d’apparaître dans PicNiche.
            </p>
            {backend?.mode === 'local' && (
              <p className="notice-soft">
                Mode local : votre proposition reste sur cet appareil. Une fois l’app publiée avec une base de données, elle sera envoyée à l’équipe.
              </p>
            )}
            {backend && !backend.needsAccount && !backend.canSubmit && (
              <p className="notice-soft">
                Pour proposer un spot, ouvrez PicNiche avec un compte autorisé à contribuer (demandez l’accès Contributeur à l’équipe).
              </p>
            )}

            {backend?.needsAccount ? (
              <div className="empty">
                <p className="empty-title">Connectez-vous pour proposer un spot</p>
                <p className="empty-text">C’est gratuit. Votre pseudo apparaîtra sur le spot une fois validé par l’équipe.</p>
                <div className="empty-actions"><a className="btn btn-primary" href="#compte">Se connecter ou créer un compte</a></div>
              </div>
            ) : (
            <form className="form" onSubmit={submit} noValidate>
              <Field label="Nom du lieu" error={errors.name} required>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ex. La porte verte du 12 rue…" />
              </Field>

              <div className="field">
                <span className="field-label">Catégorie <em>obligatoire</em></span>
                <div className="chip-grid" role="radiogroup" aria-label="Catégorie">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={category === c.id}
                      className={`chip ${category === c.id ? 'is-active' : ''}`}
                      onClick={() => setCategory(c.id)}
                    >
                      {c.short}
                    </button>
                  ))}
                </div>
                {errors.category && <span className="field-error">{errors.category}</span>}
              </div>

              <div className="field-row">
                <Field label="Ville" required>
                  <select value={city} onChange={(e) => setCity(e.target.value as CityId)}>
                    {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Quartier">
                  <input value={area} onChange={(e) => setArea(e.target.value)} maxLength={80} placeholder="Ex. Croix-Rousse" />
                </Field>
              </div>

              <Field label="Adresse" error={errors.address} required hint="Numéro et rue, ou l’angle de deux rues.">
                <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} autoComplete="street-address" />
              </Field>

              <div className="field">
                <button type="button" className="btn btn-secondary btn-small" onClick={locate}>
                  <IconLocate width={18} height={18} /> Je suis sur place : utiliser ma position
                </button>
                {geoMsg && <span className="field-hint">{geoMsg}</span>}
              </div>

              <Field label="Description" error={errors.description} required hint="Ce qui rend le lieu photogénique, en une ou deux phrases.">
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={400} rows={3} />
              </Field>

              <div className="field">
                <span className="field-label">Photo</span>
                {backend?.canUploadPhoto === false ? (
                  <span className="field-hint">L’envoi de photos n’est pas disponible avec votre accès. Ajoutez un lien vers votre publication à la place.</span>
                ) : (
                  <>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      id="photo-input"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setPhoto({ file: f, preview: URL.createObjectURL(f) });
                      }}
                    />
                    {photo ? (
                      <div className="photo-preview">
                        <img src={photo.preview} alt="Aperçu de votre photo" />
                        <button type="button" className="btn btn-secondary btn-small" onClick={() => { setPhoto(null); setRights(false); if (fileRef.current) fileRef.current.value = ''; }}>
                          Retirer la photo
                        </button>
                      </div>
                    ) : (
                      <label htmlFor="photo-input" className="photo-drop">
                        <IconCamera /> Ajouter une photo du lieu
                      </label>
                    )}
                    {photo && (
                      <label className="check">
                        <input type="checkbox" checked={rights} onChange={(e) => { setRights(e.target.checked); setErrors(({ rights: _r, ...rest }) => rest); }} />
                        <span>J’ai pris cette photo, ou j’ai le droit de la partager. Elle peut être publiée dans PicNiche.</span>
                      </label>
                    )}
                    {errors.rights && <span className="field-error">{errors.rights}</span>}
                  </>
                )}
              </div>

              <Field label="Ambiances" hint="Séparées par des virgules. Ex. coloré, vintage, pavé">
                <input value={moods} onChange={(e) => setMoods(e.target.value)} maxLength={200} />
              </Field>
              <Field label="Conseil photo" hint="Où se placer, quel cadrage, à quelle heure.">
                <textarea value={photoTip} onChange={(e) => setPhotoTip(e.target.value)} maxLength={300} rows={2} />
              </Field>
              <Field label="Conditions d’accès" hint="Ex. visible depuis la rue, consommation sur place.">
                <input value={access} onChange={(e) => setAccess(e.target.value)} maxLength={160} />
              </Field>
              <Field label="Lien TikTok ou Instagram" error={errors.link} hint="Facultatif. Votre vidéo ou publication du lieu.">
                <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" placeholder="https://" />
              </Field>

              {sendError && <p className="field-error" role="alert">{sendError}</p>}

              <div className="action-bar action-bar-single">
                <button type="submit" className="btn btn-primary" disabled={!backend || sending || backend.canSubmit === false}>
                  {sending ? 'Envoi…' : 'Envoyer ma proposition'}
                </button>
              </div>
            </form>
            )}
          </>
        )}

        {mine.length > 0 && (
          <section className="my-proposals">
            <h2>Vos propositions</h2>
            <ul>
              {[...mine].reverse().map((m) => (
                <li key={m.id}>
                  <div>
                    <strong>{m.proposal.name}</strong>
                    <span>{getCategory(m.proposal.category).label} · {getCity(m.proposal.city).name}</span>
                  </div>
                  <span className={`status ${STATUS[m.status].cls}`}>{STATUS[m.status].label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {backend?.canModerate && (
          <a className="moderation-link" href="#moderation">
            Espace modération{backend.mode === 'local' ? ' (mode local)' : ''}
            {backend.mode === 'local' && pendingCount > 0 ? ` · ${pendingCount} en attente` : ''}
          </a>
        )}
      </div>
    </div>
  );
}

function Field({ label, children, error, hint, required }: { label: string; children: React.ReactNode; error?: string; hint?: string; required?: boolean }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">{label}{required && <em>obligatoire</em>}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
