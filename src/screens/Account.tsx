import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { IconBack, IconCamera } from '../components/Icons';
import type { AuthState } from '../hooks/useAuth';
import { sendPasswordReset, signIn, signInWithGoogle, signOut, signUp, updatePassword } from '../lib/supabase';
import { GOOGLE_LOGIN_ENABLED } from '../lib/supabaseConfig';

const goBack = () => {
  if (window.history.length > 1) window.history.back();
  else window.location.hash = '#explorer';
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Account({ auth, resetMode, favCount, mineCount }: { auth: AuthState; resetMode: boolean; favCount: number; mineCount: number }) {
  return (
    <div className="sub-page">
      <header className="sub-header">
        <button type="button" className="round-btn" onClick={goBack} aria-label="Retour"><IconBack /></button>
        <h1>{auth.session ? 'Mon compte' : 'Connexion'}</h1>
      </header>
      <div className="page propose-body account">
        {!auth.enabled ? (
          <div className="empty">
            <p className="empty-title">Comptes bientôt disponibles</p>
            <p className="empty-text">Les comptes ne sont pas encore activés sur cette version de PicNiche.</p>
          </div>
        ) : auth.session ? (
          <Profile auth={auth} resetMode={resetMode} favCount={favCount} mineCount={mineCount} />
        ) : (
          <SignIn />
        )}
      </div>
    </div>
  );
}

/* ---------- Connexion / inscription ---------- */

function SignIn() {
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    const e = sessionStorage.getItem('picniche:auth-error');
    if (e) {
      setError(e);
      sessionStorage.removeItem('picniche:auth-error');
    }
  }, []);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    setInfo('');
    const mail = email.trim();
    if (tab === 'signup' && username.trim().length < 2) return setError('Choisis un pseudo d’au moins 2 caractères.');
    if (!EMAIL_RE.test(mail)) return setError('Adresse e-mail invalide.');
    if (password.length < (tab === 'signup' ? 8 : 1)) return setError(tab === 'signup' ? 'Mot de passe : 8 caractères minimum.' : 'Entre ton mot de passe.');
    setBusy(true);
    try {
      if (tab === 'login') {
        await signIn(mail, password);
      } else {
        const { needsConfirmation } = await signUp(mail, password, username.trim());
        if (needsConfirmation) {
          setInfo(`Compte créé ! Clique sur le lien envoyé à ${mail} pour l’activer, puis reviens te connecter.`);
          setTab('login');
          setPassword('');
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError('');
    setInfo('');
    const mail = email.trim();
    if (!EMAIL_RE.test(mail)) return setError('Entre ton e-mail ci-dessus, puis clique à nouveau sur « Mot de passe oublié ».');
    setBusy(true);
    try {
      await sendPasswordReset(mail);
      setInfo(`Si un compte existe pour ${mail}, un lien pour choisir un nouveau mot de passe vient d’y être envoyé.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="propose-intro">Crée ton compte pour retrouver tes favoris sur tous tes appareils et proposer tes spots avec ton pseudo.</p>

      {GOOGLE_LOGIN_ENABLED && (
        <>
          <button type="button" className="btn btn-secondary btn-google" onClick={signInWithGoogle}>
            <GoogleMark /> Continuer avec Google
          </button>
          <p className="or"><span>ou avec ton e-mail</span></p>
        </>
      )}

      <div className="seg" role="tablist" aria-label="Type de connexion">
        <button type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'is-active' : ''} onClick={() => { setTab('login'); setError(''); }}>
          Se connecter
        </button>
        <button type="button" role="tab" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'is-active' : ''} onClick={() => { setTab('signup'); setError(''); }}>
          Créer un compte
        </button>
      </div>

      {info && <p className="notice-soft" role="status">{info}</p>}
      {error && <p className="notice-error" role="alert">{error}</p>}

      <form className="form" onSubmit={submit} noValidate>
        {tab === 'signup' && (
          <label className="field">
            <span className="field-label">Pseudo</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} autoComplete="nickname" placeholder="Ex. luca.shoots" />
            <span className="field-hint">Affiché sur les spots que tu proposes.</span>
          </label>
        )}
        <label className="field">
          <span className="field-label">E-mail</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="toi@exemple.com" />
        </label>
        <label className="field">
          <span className="field-label">Mot de passe</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
            minLength={tab === 'signup' ? 8 : undefined}
          />
          {tab === 'signup' && <span className="field-hint">8 caractères minimum.</span>}
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Un instant…' : tab === 'login' ? 'Se connecter' : 'Créer mon compte'}
        </button>
        {tab === 'login' && (
          <button type="button" className="link-btn" onClick={forgot} disabled={busy}>
            Mot de passe oublié ?
          </button>
        )}
      </form>
      <p className="fine-print">
        En créant un compte, ton pseudo et ta photo de profil sont visibles sur les spots que tu proposes. Ton e-mail reste privé.
      </p>
    </>
  );
}

/* ---------- Profil ---------- */

function Profile({ auth, resetMode, favCount, mineCount }: { auth: AuthState; resetMode: boolean; favCount: number; mineCount: number }) {
  const { profile, session, isAdmin, updateProfile } = auth;
  const [username, setUsername] = useState(profile?.username ?? '');
  const [busy, setBusy] = useState<'name' | 'avatar' | 'password' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [password, setPassword] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setUsername(profile?.username ?? ''), [profile?.username]);

  const run = async (kind: 'name' | 'avatar' | 'password', fn: () => Promise<void>, ok: string) => {
    setBusy(kind);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message || 'Enregistrement impossible. Réessaie.' });
    } finally {
      setBusy(null);
    }
  };

  const saveName = (ev: React.FormEvent) => {
    ev.preventDefault();
    const name = username.trim();
    if (name.length < 2) return setMsg({ ok: false, text: 'Ton pseudo doit faire au moins 2 caractères.' });
    run('name', () => updateProfile({ username: name }), 'Pseudo enregistré.');
  };

  const onAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setMsg({ ok: false, text: 'Choisis une image.' });
    run('avatar', () => updateProfile({ avatar: file }), 'Photo de profil mise à jour.');
  };

  const savePassword = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (password.length < 8) return setMsg({ ok: false, text: 'Mot de passe : 8 caractères minimum.' });
    run('password', async () => {
      await updatePassword(password);
      setPassword('');
      if (resetMode) window.history.replaceState(null, '', '#compte');
    }, 'Mot de passe modifié.');
  };

  if (!profile) return <p className="propose-intro">Chargement du profil…</p>;
  const isEmailAccount = session?.user.provider === 'email';

  return (
    <>
      <section className="profile-head">
        <button type="button" className="avatar-edit" onClick={() => fileRef.current?.click()} disabled={busy === 'avatar'} aria-label="Changer la photo de profil">
          <Avatar name={profile.username} url={profile.avatarUrl} size={88} />
          <span className="avatar-badge"><IconCamera width={16} height={16} /></span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onAvatar} />
        <div>
          <p className="profile-name">{profile.username}</p>
          <p className="profile-mail">{session?.user.email}</p>
          {busy === 'avatar' && <p className="field-hint">Envoi de la photo…</p>}
        </div>
      </section>

      {msg && <p className={msg.ok ? 'notice-soft' : 'notice-error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}

      {resetMode && isEmailAccount && (
        <form className="form account-block" onSubmit={savePassword}>
          <h2>Choisis un nouveau mot de passe</h2>
          <label className="field">
            <span className="field-label">Nouveau mot de passe</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} autoFocus />
          </label>
          <button type="submit" className="btn btn-primary btn-small" disabled={busy === 'password'}>Enregistrer</button>
        </form>
      )}

      <nav className="account-links" aria-label="Mon activité">
        <a href="#favoris"><span>Mes favoris</span><strong>{favCount}</strong></a>
        <a href="#proposer"><span>Mes propositions de spots</span><strong>{mineCount}</strong></a>
        {isAdmin && <a href="#moderation"><span>Espace modération</span><strong>→</strong></a>}
      </nav>

      <form className="form account-block" onSubmit={saveName}>
        <h2>Profil public</h2>
        <label className="field">
          <span className="field-label">Pseudo</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} autoComplete="nickname" />
          <span className="field-hint">Affiché avec ta photo sur les spots que tu proposes.</span>
        </label>
        <button type="submit" className="btn btn-primary btn-small" disabled={busy === 'name' || username.trim() === profile.username}>
          {busy === 'name' ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>

      {isEmailAccount && !resetMode && (
        <form className="form account-block" onSubmit={savePassword}>
          <h2>Mot de passe</h2>
          <label className="field">
            <span className="field-label">Nouveau mot de passe</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} />
          </label>
          <button type="submit" className="btn btn-secondary btn-small" disabled={busy === 'password' || !password}>Changer le mot de passe</button>
        </form>
      )}

      <button type="button" className="btn btn-secondary logout" onClick={() => signOut()}>Se déconnecter</button>
    </>
  );
}

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);
