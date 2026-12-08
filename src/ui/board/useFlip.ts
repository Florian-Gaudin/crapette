import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const MOVE_MS = 280;
const FLIP_MS = 240;
const EASING = 'cubic-bezier(0.2, 0.8, 0.3, 1)';
const ORIGIN_TTL_MS = 3_000;

/** Position d'une carte lâchée après un glisser-déposer. */
export interface DropOrigin {
  readonly rect: DOMRect;
  readonly at: number;
}

export function prefersReducedMotion(): boolean {
  return (
    document.documentElement.dataset.reducedMotion === 'true' ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

/** Position d'un élément RELATIVE au conteneur : insensible au défilement et au déplacement du conteneur. */
function relative(rect: DOMRect, base: DOMRect): DOMRect {
  return new DOMRect(rect.left - base.left, rect.top - base.top, rect.width, rect.height);
}

function measure(root: HTMLElement): Map<string, DOMRect> {
  const base = root.getBoundingClientRect();
  const map = new Map<string, DOMRect>();
  root.querySelectorAll<HTMLElement>('[data-card-id]').forEach((n) => {
    if (n.dataset.cardId) map.set(n.dataset.cardId, relative(n.getBoundingClientRect(), base));
  });
  return map;
}

/**
 * Animation légère des déplacements de cartes (technique FLIP, Web Animations API) :
 * chaque élément [data-card-id] qui a changé de place glisse depuis son ancienne position ;
 * une carte qui apparaît se retourne (depuis le talon s'il s'agit de la carte retournée).
 * `version` : numéro d'état ; s'il recule (nouvelle donne), on n'anime rien.
 * `origins` : positions de départ imposées (carte lâchée après un glisser-déposer).
 */
export function useFlip(root: RefObject<HTMLElement | null>, version: number, origins?: Map<string, DropOrigin>): void {
  const previous = useRef<Map<string, DOMRect> | null>(null);
  const previousVersion = useRef(version);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const before = previous.current;
    const next = measure(el);
    const animate = before !== null && version > previousVersion.current && !prefersReducedMotion();
    previousVersion.current = version;
    previous.current = next;
    // Les positions de lâcher ne restent valables que quelques secondes (coup refusé, réseau lent…).
    const now = performance.now();
    origins?.forEach((o, id) => {
      if (now - o.at > ORIGIN_TTL_MS) origins.delete(id);
    });
    if (!animate) return;

    const base = el.getBoundingClientRect();
    const appeared: HTMLElement[] = [];
    el.querySelectorAll<HTMLElement>('[data-card-id]').forEach((node) => {
      const id = node.dataset.cardId as string;
      const to = next.get(id);
      const dropped = origins?.get(id)?.rect;
      const from = dropped ? relative(dropped, base) : before.get(id);
      if (!to) return;
      if (!from) {
        appeared.push(node);
        return;
      }
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: EASING });
    });
    origins?.clear();

    // Une nouvelle donne fait apparaître beaucoup de cartes d'un coup : pas d'animation dans ce cas.
    if (appeared.length > 4) return;
    for (const node of appeared) {
      const pile = node.closest('[data-pile]')?.getAttribute('data-pile') ?? '';
      const to = next.get(node.dataset.cardId as string);
      const talon = pile.startsWith('drawn-') ? el.querySelector(`[data-pile="talon-${pile.slice(6)}"]`) : null;
      if (talon && to) {
        // Carte retournée du talon : elle glisse depuis le talon en se retournant.
        const from = relative(talon.getBoundingClientRect(), base);
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        node.animate([{ transform: `translate(${dx}px, ${dy}px) scaleX(0.05)` }, { transform: 'none' }], { duration: MOVE_MS, easing: EASING });
      } else {
        // Carte révélée (crapette) : simple retournement.
        node.animate([{ transform: 'scaleX(0.05)' }, { transform: 'none' }], { duration: FLIP_MS, easing: EASING });
      }
    }
  });

  // Après un redimensionnement, les anciennes positions ne veulent plus rien dire.
  useEffect(() => {
    const onResize = () => {
      if (root.current) previous.current = measure(root.current);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [root]);
}
