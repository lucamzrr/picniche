/**
 * Projet Supabase de PicNiche (comptes, favoris, propositions de spots).
 * La clé « publishable » (anon) est faite pour être dans le code du site :
 * ce sont les règles RLS de la base qui protègent les données.
 * Laisser vide pour revenir au mode local (sans comptes).
 */
export const SUPABASE_URL: string = 'https://bqmwvgnnacwshoirrsgb.supabase.co';
export const SUPABASE_KEY: string = 'sb_publishable__Hgiypxwuh3SMJKG7hEFbQ_5mtf0jnT';

export const supabaseEnabled = () => SUPABASE_URL !== '' && SUPABASE_KEY !== '';

/** Bouton « Continuer avec Google » : passer à true une fois Google activé dans Supabase (Auth > Providers). */
export const GOOGLE_LOGIN_ENABLED = false;
