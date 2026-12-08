import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  foundationFor,
  isLegalMove,
  legalTargets,
  sourceCard,
  type Action,
  type Card,
  type PlayerId,
  type PlayerView,
} from '../../engine';
import { isPileId, pileOfTarget, sourceOf, targetOf, type PileId } from './pileIds';
import type { DropOrigin } from './useFlip';

export interface DragState {
  readonly pile: PileId;
  readonly card: Card;
  readonly x: number;
  readonly y: number;
  /** Décalage du pointeur dans la carte, pour qu'elle ne « saute » pas. */
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
}

interface PointerStart {
  readonly pile: PileId;
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
  readonly draggable: boolean;
}

const DRAG_THRESHOLD = 6;
const DOUBLE_CLICK_MS = 350;

/** Pile située sous un point de l'écran (la carte fantôme est ignorée : pointer-events: none). */
function pileAt(x: number, y: number): PileId | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const id = (el as HTMLElement).closest?.('[data-pile]')?.getAttribute('data-pile');
    if (id && isPileId(id)) return id;
  }
  return null;
}

/**
 * Glisser-déposer (Pointer Events : souris, stylet, tactile) et clic-clic.
 * Les deux modes passent par les mêmes fonctions : sélection d'une source, puis tentative vers une pile.
 */
export function useBoardInteraction(view: PlayerView, actor: PlayerId | null, send: (action: Action) => void) {
  const [selected, setSelected] = useState<PileId | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hover, setHover] = useState<PileId | null>(null);
  const lastAttempt = useRef<PileId | null>(null);
  /** Où les cartes ont été lâchées : l'animation part de là plutôt que de leur pile d'origine. */
  const dropOrigins = useRef(new Map<string, DropOrigin>());
  const lastClick = useRef<{ pile: PileId; at: number } | null>(null);
  const pointer = useRef<PointerStart | null>(null);

  // La sélection n'a plus de sens quand l'état change (coup joué, tour suivant…).
  useEffect(() => {
    setSelected(null);
  }, [view.seq, actor]);

  /** Carte jouable par `actor` depuis cette pile, ou null. */
  const playableCard = useCallback(
    (pile: PileId): Card | null => {
      if (actor === null) return null;
      const source = sourceOf(pile, actor);
      return source ? sourceCard(view, actor, source) : null;
    },
    [view, actor],
  );

  /** Piles où la carte sélectionnée (ou glissée) peut être posée. */
  const targets = useMemo(() => {
    const from = drag?.pile ?? selected;
    const set = new Set<PileId>();
    if (!from || actor === null) return set;
    const source = sourceOf(from, actor);
    if (!source) return set;
    // On montre tout ce que le moteur accepte : en mode « Crapette ! », surligner seulement
    // les coups sans faute reviendrait à souffler la réponse.
    for (const t of legalTargets(view, actor, source, { respectPriorities: false })) set.add(pileOfTarget(t, actor));
    if (source.zone === 'drawn' && isLegalMove(view, { type: 'DISCARD', player: actor }, { respectPriorities: false })) {
      set.add(`discard-${actor}`);
    }
    return set;
  }, [view, actor, selected, drag?.pile]);

  /** Tente de jouer la carte de `from` sur `to`. */
  const attempt = useCallback(
    (from: PileId, to: PileId) => {
      if (actor === null) return;
      lastAttempt.current = from;
      const source = sourceOf(from, actor);
      if (!source) return;
      if (to === `discard-${actor}` && source.zone === 'drawn') {
        send({ type: 'DISCARD', player: actor });
        return;
      }
      const target = targetOf(to, actor);
      if (target) send({ type: 'MOVE', player: actor, from: source, to: target });
    },
    [actor, send],
  );

  /** Double-clic sur une carte : l'envoyer sur une fondation si possible. */
  const autoFoundation = useCallback(
    (pile: PileId): boolean => {
      const card = playableCard(pile);
      const source = actor === null ? null : sourceOf(pile, actor);
      if (!card || !source || actor === null) return false;
      const target = foundationFor(view, card);
      if (!target) return false;
      lastAttempt.current = pile;
      send({ type: 'MOVE', player: actor, from: source, to: target });
      return true;
    },
    [actor, playableCard, send, view],
  );

  const click = useCallback(
    (pile: PileId) => {
      if (actor === null) return;
      const now = Date.now();
      const isDouble = lastClick.current?.pile === pile && now - lastClick.current.at < DOUBLE_CLICK_MS;
      lastClick.current = { pile, at: now };

      if (isDouble && autoFoundation(pile)) {
        setSelected(null);
        return;
      }
      if (selected) {
        if (pile === selected) {
          setSelected(null);
        } else if (targetOf(pile, actor) || (pile === `discard-${actor}` && selected === `drawn-${actor}`)) {
          attempt(selected, pile);
          setSelected(null);
        } else {
          setSelected(playableCard(pile) ? pile : null);
        }
        return;
      }
      if (pile === `talon-${actor}`) {
        lastAttempt.current = pile;
        send({ type: 'DRAW', player: actor });
      } else if (playableCard(pile)) {
        setSelected(pile);
      }
    },
    [actor, attempt, autoFoundation, playableCard, selected, send],
  );

  // Suivi du pointeur pendant un appui : écouteurs sur window pour ne rien perdre.
  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      const start = pointer.current;
      if (!start || e.pointerId !== start.pointerId || !start.draggable) return;
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_THRESHOLD;
      if (!moved && !drag) return;
      const card = playableCard(start.pile);
      if (!card) return;
      setDrag({ pile: start.pile, card, x: e.clientX, y: e.clientY, dx: start.dx, dy: start.dy, width: start.width });
      setHover(pileAt(e.clientX, e.clientY));
    };
    const onUp = (e: globalThis.PointerEvent) => {
      const start = pointer.current;
      if (!start || e.pointerId !== start.pointerId) return;
      pointer.current = null;
      if (drag) {
        const to = pileAt(e.clientX, e.clientY);
        if (to && to !== drag.pile) {
          const rect = new DOMRect(drag.x - drag.dx, drag.y - drag.dy, drag.width, drag.width * 1.4);
          dropOrigins.current.set(drag.card.id, { rect, at: performance.now() });
          attempt(drag.pile, to);
        }
        setDrag(null);
        setHover(null);
        setSelected(null);
      } else if (pileAt(e.clientX, e.clientY) === start.pile) {
        click(start.pile);
      }
    };
    const onCancel = () => {
      pointer.current = null;
      setDrag(null);
      setHover(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [attempt, click, drag, playableCard]);

  /** À brancher sur la racine du plateau (délégation d'événements). */
  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const el = (e.target as HTMLElement).closest('[data-pile]');
      const id = el?.getAttribute('data-pile');
      if (!el || !id || !isPileId(id)) {
        setSelected(null);
        return;
      }
      // La carte du dessus (dernier enfant .card) sert de référence pour la carte fantôme.
      const cards = el.querySelectorAll('.card');
      const cardEl = cards[cards.length - 1] ?? el;
      const rect = cardEl.getBoundingClientRect();
      pointer.current = {
        pile: id,
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        dx: e.clientX - rect.left,
        dy: e.clientY - rect.top,
        width: rect.width,
        draggable: playableCard(id) !== null,
      };
      e.preventDefault();
    },
    [playableCard],
  );

  const onPileKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const id = e.currentTarget.getAttribute('data-pile');
      if (id && isPileId(id)) {
        e.preventDefault();
        click(id);
      }
    },
    [click],
  );

  return {
    selected,
    targets,
    drag,
    hover,
    lastAttempt,
    dropOrigins: dropOrigins.current,
    clearSelection: () => setSelected(null),
    onPointerDown,
    onPileKeyDown,
  };
}
