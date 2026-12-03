/**
 * Client Supabase minimal (fetch), sans dépendance :
 * connexion e-mail / Google, session rafraîchie automatiquement,
 * requêtes REST sur les tables et envoi de photos.
 */
import { readJSON, writeJSON } from './storage';
import { SUPABASE_KEY, SUPABASE_URL, supabaseEnabled } from './supabaseConfig';

export interface AuthUser {
  id: string;
  email: string;
  provider: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Expiration en millisecondes (horloge du navigateur). */
  expiresAt: number;
  user: AuthUser;
}

const SESSION_KEY = 'picniche:session:v1';

type Listener = (s: Session | null) => void;
const listeners = new Set<Listener>();
let current: Session | null = readSession();
let refreshing: Promise<Session | null> | null = null;

function readSession(): Session | null {
  const s = readJSON<Session | null>(SESSION_KEY, null);
  return s && typeof s.accessToken === 'string' && typeof s.refreshToken === 'string' && s.user?.id ? s : null;
}

function setSession(s: Session | null) {
  current = s;
  writeJSON(SESSION_KEY, s);
  listeners.forEach((l) => l(s));
}

export function onSessionChange(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const getSession = () => current;

/* ---------- Erreurs lisibles ---------- */

export class SupabaseError extends Error {
  constructor(message: string, public status = 0, public code = '') {
    super(message);
  }
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: 'Confirme d’abord ton e-mail : clique sur le lien reçu.',
  user_already_exists: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  'User already registered': 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  weak_password: 'Mot de passe trop faible : 8 caractères minimum.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés. Réessaie dans quelques minutes.',
  over_request_rate_limit: 'Trop de tentatives. Réessaie dans quelques minutes.',
  validation_failed: 'Adresse e-mail invalide.',
  same_password: 'Choisis un mot de passe différent de l’ancien.',
};

async function parseError(res: Response): Promise<SupabaseError> {
  let body: Record<string, unknown> = {};
  try {
    body = await res.json();
  } catch {
    /* corps vide */
  }
  const code = String(body.error_code ?? body.code ?? body.error ?? '');
  const raw = String(body.msg ?? body.message ?? body.error_description ?? '');
  const message = AUTH_MESSAGES[code] ?? AUTH_MESSAGES[raw] ?? (res.status >= 500 ? 'Le serveur ne répond pas. Réessaie plus tard.' : raw || 'Une erreur est survenue. Réessaie.');
  return new SupabaseError(message, res.status, code);
}

/* ---------- Auth ---------- */

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: { id: string; email?: string; app_metadata?: { provider?: string } };
};

const toSession = (t: TokenResponse): Session => ({
  accessToken: t.access_token,
  refreshToken: t.refresh_token,
  expiresAt: Date.now() + t.expires_in * 1000,
  user: { id: t.user.id, email: t.user.email ?? '', provider: t.user.app_metadata?.provider ?? 'email' },
});

async function authFetch(path: string, init: RequestInit = {}, token?: string): Promise<Response> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) throw await parseError(res);
  return res;
}

/** Adresse de retour après Google, confirmation d'e-mail ou mot de passe oublié. */
const redirectTo = () => `${window.location.origin}${window.location.pathname}`;

export async function signUp(email: string, password: string, username: string): Promise<{ needsConfirmation: boolean }> {
  const res = await authFetch(`signup?redirect_to=${encodeURIComponent(redirectTo())}`, {
    method: 'POST',
    body: JSON.stringify({ email, password, data: { username } }),
  });
  const body = (await res.json()) as Partial<TokenResponse> & { id?: string };
  if (body.access_token && body.refresh_token && body.user) {
    setSession(toSession(body as TokenResponse));
    return { needsConfirmation: false };
  }
  return { needsConfirmation: true };
}

export async function signIn(email: string, password: string): Promise<void> {
  const res = await authFetch('token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
  setSession(toSession(await res.json()));
}

export function signInWithGoogle(): void {
  window.location.assign(`${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo())}`);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await authFetch(`recover?redirect_to=${encodeURIComponent(redirectTo())}`, { method: 'POST', body: JSON.stringify({ email }) });
}

export async function updatePassword(password: string): Promise<void> {
  const token = await getAccessToken();
  if (!token) throw new SupabaseError('Reconnecte-toi pour changer ton mot de passe.');
  await authFetch('user', { method: 'PUT', body: JSON.stringify({ password }) }, token);
}

export async function signOut(): Promise<void> {
  const token = current?.accessToken;
  setSession(null);
  if (token) await authFetch('logout', { method: 'POST' }, token).catch(() => undefined);
}

async function refresh(): Promise<Session | null> {
  if (!current) return null;
  if (!refreshing) {
    const rt = current.refreshToken;
    refreshing = authFetch('token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: rt }) })
      .then(async (res) => {
        const s = toSession(await res.json());
        setSession(s);
        return s;
      })
      .catch((e: SupabaseError) => {
        // Jeton refusé (session révoquée) : on déconnecte ; erreur réseau : on garde la session.
        if (e.status >= 400 && e.status < 500) setSession(null);
        return current;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

/** Jeton valide (rafraîchi s'il expire dans moins d'une minute), ou null si déconnecté. */
export async function getAccessToken(): Promise<string | null> {
  if (!current) return null;
  if (current.expiresAt - Date.now() < 60_000) await refresh();
  return current?.accessToken ?? null;
}

/**
 * Au chargement : récupère la session renvoyée dans l'adresse
 * (#access_token=…) après Google, la confirmation d'e-mail ou le lien
 * « mot de passe oublié », puis remplace l'adresse par #compte.
 * Renvoie le type de retour (`recovery` pour un nouveau mot de passe).
 */
export async function consumeAuthRedirect(): Promise<string | null> {
  if (!supabaseEnabled()) return null;
  const hash = window.location.hash.replace(/^#/, '');
  if (!/(^|&)(access_token|error)=/.test(hash)) return null;
  const p = new URLSearchParams(hash);
  const clean = (target: string) => window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${target}`);
  if (p.get('error')) {
    clean('#compte');
    sessionStorage.setItem('picniche:auth-error', p.get('error_description') ?? 'Connexion annulée.');
    return 'error';
  }
  const accessToken = p.get('access_token')!;
  const refreshToken = p.get('refresh_token') ?? '';
  const expiresIn = Number(p.get('expires_in') ?? 3600);
  const type = p.get('type');
  clean(type === 'recovery' ? '#compte-mdp' : '#compte');
  try {
    const res = await authFetch('user', {}, accessToken);
    const u = (await res.json()) as TokenResponse['user'];
    setSession(toSession({ access_token: accessToken, refresh_token: refreshToken, expires_in: expiresIn, user: u }));
  } catch {
    sessionStorage.setItem('picniche:auth-error', 'Le lien a expiré. Reconnecte-toi.');
  }
  return type;
}

/* ---------- Base de données (REST) ---------- */

export async function rest<T = unknown>(path: string, init: RequestInit & { prefer?: string } = {}): Promise<T> {
  const token = await getAccessToken();
  const { prefer, ...rest } = init;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...rest,
    headers: {
      apikey: SUPABASE_KEY,
      // Les clés « publishable » vont seulement dans `apikey` ; le jeton de session dans Authorization.
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
      ...rest.headers,
    },
  });
  if (!res.ok) throw await parseError(res);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/* ---------- Photos ---------- */

export async function uploadImage(blob: Blob, name: string): Promise<string> {
  const token = await getAccessToken();
  if (!token || !current) throw new SupabaseError('Connecte-toi pour envoyer une photo.');
  const path = `${current.user.id}/${name}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/photos/${path}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': blob.type || 'image/jpeg' },
    body: blob,
  });
  if (!res.ok) throw await parseError(res);
  return `${SUPABASE_URL}/storage/v1/object/public/photos/${path}`;
}

/** Une photo envoyée sur le stockage PicNiche (seules adresses acceptées pour les avatars). */
export const isOwnStorageUrl = (url: string) =>
  supabaseEnabled() && url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/photos/`);
