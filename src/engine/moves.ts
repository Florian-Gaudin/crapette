import { ALL_SOURCES, ALL_TARGETS, priorityContext, verdict } from './rules';
import type { PlayerId, Source, Target, TurnAction, VisibleBoard } from './types';

export interface ListOptions {
  /**
   * true (défaut) : exclut les coups qui violent une priorité, même hors mode assisté.
   * false : inclut tous les coups que le moteur accepterait (fautes comprises).
   */
  readonly respectPriorities?: boolean;
}

/** Toutes les actions de jeu possibles pour `player` sur ce plateau. */
export function listTurnActions(board: VisibleBoard, player: PlayerId, options: ListOptions = {}): TurnAction[] {
  if (board.status !== 'playing' || board.current !== player) return [];
  const respect = options.respectPriorities !== false;
  const ctx = priorityContext(board, player);
  const candidates: TurnAction[] = [
    ...ALL_SOURCES.flatMap((from) => ALL_TARGETS.map((to): TurnAction => ({ type: 'MOVE', player, from, to }))),
    { type: 'DRAW', player },
    { type: 'DISCARD', player },
    { type: 'PASS', player },
  ];
  return candidates.filter((action) => {
    const v = verdict(board, action, ctx);
    return v === 'ok' || (!respect && v === 'fault');
  });
}

/** Destinations possibles pour la carte d'une source (pour la surbrillance). */
export function legalTargets(
  board: VisibleBoard,
  player: PlayerId,
  from: Source,
  options: ListOptions = {},
): Target[] {
  if (board.status !== 'playing' || board.current !== player) return [];
  const respect = options.respectPriorities !== false;
  const ctx = priorityContext(board, player);
  return ALL_TARGETS.filter((to) => {
    const v = verdict(board, { type: 'MOVE', player, from, to }, ctx);
    return v === 'ok' || (!respect && v === 'fault');
  });
}

export const sameSource = (a: Source, b: Source): boolean =>
  a.zone === b.zone && (a.zone !== 'house' || (b.zone === 'house' && a.col === b.col));

export function sameTarget(a: Target, b: Target): boolean {
  switch (a.zone) {
    case 'foundation':
      return b.zone === 'foundation' && a.index === b.index;
    case 'house':
      return b.zone === 'house' && a.col === b.col;
    default:
      return a.zone === b.zone;
  }
}
