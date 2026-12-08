import { useEffect, useState } from 'react';

/**
 * Routage par hash (/#/partie/ABC123) : GitHub Pages ne sait pas renvoyer index.html
 * pour une URL inconnue, le hash évite donc toute erreur 404.
 */
export type Route =
  | { readonly name: 'home' }
  | { readonly name: 'local' }
  | { readonly name: 'tutorial' }
  | { readonly name: 'ai' }
  | { readonly name: 'history' }
  | { readonly name: 'create' }
  | { readonly name: 'join' }
  | { readonly name: 'online'; readonly code: string }
  | { readonly name: 'notFound' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  if (path === '/' || path === '') return { name: 'home' };
  if (path === '/local') return { name: 'local' };
  if (path === '/tutoriel') return { name: 'tutorial' };
  if (path === '/ia') return { name: 'ai' };
  if (path === '/historique') return { name: 'history' };
  if (path === '/creer') return { name: 'create' };
  if (path === '/rejoindre') return { name: 'join' };
  const online = /^\/partie\/([A-Za-z0-9]{6})$/.exec(path);
  if (online?.[1]) return { name: 'online', code: online[1].toUpperCase() };
  return { name: 'notFound' };
}

export function navigate(path: string): void {
  window.location.hash = path;
}

/** Change d'adresse sans ajouter d'entrée dans l'historique (bouton Retour). */
export function replaceRoute(path: string): void {
  window.location.replace(`${window.location.pathname}${window.location.search}#${path}`);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
