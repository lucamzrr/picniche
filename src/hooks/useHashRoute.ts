import { useEffect, useState } from 'react';

export type Route =
  | { name: 'explorer' }
  | { name: 'carte' }
  | { name: 'favoris' }
  | { name: 'proposer' }
  | { name: 'moderation' }
  | { name: 'infos' }
  | { name: 'compte' }
  | { name: 'compte-mdp' }
  | { name: 'spot'; id: string };

/**
 * Routes en hash simple (#explorer, #carte, #favoris, #proposer, #moderation, #infos, #compte, #spot-<id>) :
 * compatibles hébergement statique, partage de lien et bouton « retour ».
 */
function parse(hash: string): Route {
  const h = decodeURIComponent(hash.replace(/^#\/?/, ''));
  if (h === 'carte') return { name: 'carte' };
  if (h === 'favoris') return { name: 'favoris' };
  if (h === 'proposer') return { name: 'proposer' };
  if (h === 'moderation') return { name: 'moderation' };
  if (h === 'infos') return { name: 'infos' };
  if (h === 'compte') return { name: 'compte' };
  if (h === 'compte-mdp') return { name: 'compte-mdp' };
  if (h.startsWith('spot-') && h.length > 5) return { name: 'spot', id: h.slice(5) };
  return { name: 'explorer' };
}

export const spotHref = (id: string) => `#spot-${id}`;

export function navigate(hash: string) {
  window.location.hash = hash;
}

/** Mini-routeur par hash : compatible bouton « retour » et hébergement statique. */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parse(window.location.hash));
      window.scrollTo(0, 0);
      // Lecteurs d'écran : on place le focus sur le contenu de la nouvelle page.
      requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
