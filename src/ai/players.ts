/**
 * Les trois niveaux d'IA. Chacun ne voit que la VUE de son joueur (aucune carte cachée)
 * et ne propose que des coups légaux qui respectent les priorités obligatoires.
 */
import { listTurnActions, randomInt, type PlayerId, type Rng, type TurnAction, type VisibleBoard } from '../engine';
import { evaluate } from './evaluate';
import { signature, simulateMove } from './sim';

export type AiLevel = 'facile' | 'moyen' | 'difficile';

export const AI_LEVEL_LABEL: Readonly<Record<AiLevel, string>> = {
  facile: 'Facile',
  moyen: 'Moyen',
  difficile: 'Difficile',
};

export interface ChooseOptions {
  readonly rng: Rng;
  /** Positions déjà vues pendant ce tour : on évite de tourner en rond. */
  readonly visited?: ReadonlySet<string>;
}

type Move = Extract<TurnAction, { type: 'MOVE' }>;
const isMove = (a: TurnAction): a is Move => a.type === 'MOVE';

/** Coups « utiles » : pas de retour à une position déjà vue, pas de déplacement sans effet. */
function usefulMoves(board: VisibleBoard, me: PlayerId, actions: readonly TurnAction[], visited: ReadonlySet<string>): Move[] {
  return actions.filter(isMove).filter((a) => {
    // Déplacer l'unique carte d'une colonne vers une colonne vide ne sert à rien.
    if (a.from.zone === 'house' && a.to.zone === 'house' && (board.house[a.from.col]?.length ?? 0) === 1 && (board.house[a.to.col]?.length ?? 0) === 0) {
      return false;
    }
    return !visited.has(signature(simulateMove(board, me, a.from, a.to)));
  });
}

/** Action de fin de séquence : retourner le talon, défausser ou passer (si permis). */
function stopAction(actions: readonly TurnAction[]): TurnAction | undefined {
  return actions.find((a) => a.type === 'DRAW') ?? actions.find((a) => a.type === 'DISCARD') ?? actions.find((a) => a.type === 'PASS');
}

const pick = <T>(rng: Rng, items: readonly T[]): T => items[randomInt(rng, items.length)] as T;

// ---------------------------------------------------------------------------
// Facile : un coup légal au hasard
// ---------------------------------------------------------------------------

function easy(board: VisibleBoard, me: PlayerId, actions: readonly TurnAction[], o: ChooseOptions): TurnAction {
  const visited = o.visited ?? new Set<string>();
  const moves = usefulMoves(board, me, actions, visited);
  const stop = stopAction(actions);
  // Les coups obligatoires (fondations) sont les seuls proposés par le moteur dans ce cas.
  if (stop && (moves.length === 0 || o.rng() < 0.35 || visited.size > 12)) return stop;
  return moves.length > 0 ? pick(o.rng, moves) : (actions[0] as TurnAction);
}

// ---------------------------------------------------------------------------
// Moyen : le meilleur coup immédiat selon l'évaluation
// ---------------------------------------------------------------------------

/** Bonus de préférence à évaluation égale : fondations, crapette, carte retournée, chargement. */
function tieBreak(a: Move): number {
  let b = 0;
  if (a.to.zone === 'foundation') b += 0.3;
  if (a.from.zone === 'crapette') b += 0.2;
  if (a.from.zone === 'drawn') b += 0.1;
  if (a.to.zone === 'opponentCrapette' || a.to.zone === 'opponentDiscard') b += 0.05;
  return b;
}

function medium(board: VisibleBoard, me: PlayerId, actions: readonly TurnAction[], o: ChooseOptions): TurnAction {
  const visited = o.visited ?? new Set<string>();
  const moves = usefulMoves(board, me, actions, visited);
  const stop = stopAction(actions);
  const base = evaluate(board, me);
  let best: Move | undefined;
  let bestGain = -Infinity;
  for (const a of moves) {
    const gain = evaluate(simulateMove(board, me, a.from, a.to), me) - base + tieBreak(a);
    if (gain > bestGain) {
      bestGain = gain;
      best = a;
    }
  }
  if (best && (bestGain > 0.05 || !stop)) return best;
  return stop ?? best ?? (actions[0] as TurnAction);
}

// ---------------------------------------------------------------------------
// Difficile : recherche sur plusieurs coups dans le tour
// ---------------------------------------------------------------------------

const SEARCH_DEPTH = 3;
const BEAM = 5;

interface Child {
  readonly move: Move;
  readonly next: VisibleBoard;
  readonly quick: number;
}

/** Coups candidats d'une position, évalués d'un coup et triés du plus prometteur au moins prometteur. */
function children(board: VisibleBoard, me: PlayerId, moves: readonly Move[]): Child[] {
  return moves
    .map((move) => {
      const next = simulateMove(board, me, move.from, move.to);
      return { move, next, quick: evaluate(next, me) + tieBreak(move) };
    })
    .sort((a, b) => b.quick - a.quick);
}

/** Déplacements sans effet (dernière carte d'une colonne vers une colonne vide). */
function pointless(board: VisibleBoard, a: Move): boolean {
  return a.from.zone === 'house' && a.to.zone === 'house' && (board.house[a.from.col]?.length ?? 0) === 1 && (board.house[a.to.col]?.length ?? 0) === 0;
}

/** Meilleure valeur atteignable en enchaînant jusqu'à `depth` coups (on peut s'arrêter à tout moment). */
function search(board: VisibleBoard, me: PlayerId, depth: number): number {
  const here = evaluate(board, me);
  const moves = listTurnActions(board, me).filter(isMove).filter((a) => !pointless(board, a));
  if (moves.length === 0) return here;
  let best = here;
  // On n'explore en profondeur que les coups les plus prometteurs (faisceau).
  for (const child of children(board, me, moves).slice(0, BEAM)) {
    best = Math.max(best, depth > 1 ? search(child.next, me, depth - 1) : child.quick);
  }
  return best;
}

function hard(board: VisibleBoard, me: PlayerId, actions: readonly TurnAction[], o: ChooseOptions, depth = SEARCH_DEPTH): TurnAction {
  const moves = usefulMoves(board, me, actions, o.visited ?? new Set());
  const stop = stopAction(actions);
  const stopValue = stop ? evaluate(board, me) : -Infinity;
  let best: Move | undefined;
  let bestValue = -Infinity;
  for (const child of children(board, me, moves)) {
    const value = (depth > 1 ? search(child.next, me, depth - 1) : child.quick) + tieBreak(child.move);
    if (value > bestValue) {
      bestValue = value;
      best = child.move;
    }
  }
  if (best && (bestValue > stopValue + 0.05 || !stop)) return best;
  return stop ?? best ?? (actions[0] as TurnAction);
}
// ---------------------------------------------------------------------------

/** Choisit l'action de l'IA `me` dans la position visible `board` (c'est forcément son tour). */
export function chooseAction(board: VisibleBoard, me: PlayerId, level: AiLevel, options: ChooseOptions): TurnAction {
  const actions = listTurnActions(board, me);
  if (actions.length === 0) throw new Error('Aucune action possible pour l’IA');
  // Un seul choix (souvent un coup obligatoire) : inutile de réfléchir.
  if (actions.length === 1) return actions[0] as TurnAction;
  switch (level) {
    case 'facile':
      return easy(board, me, actions, options);
    case 'moyen':
      return medium(board, me, actions, options);
    case 'difficile':
      return hard(board, me, actions, options);
  }
}

/** Le meilleur coup selon une recherche rapide : sert à l'indice. */
export function bestAction(board: VisibleBoard, me: PlayerId): TurnAction {
  const actions = listTurnActions(board, me);
  if (actions.length <= 1) return actions[0] as TurnAction;
  return hard(board, me, actions, { rng: () => 0 }, 2);
}
