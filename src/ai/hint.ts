/**
 * Indice : un coup légal pertinent, choisi avec l'évaluation de l'IA, et son explication.
 * Calculé à partir de la seule vue du joueur (fonctionne aussi pour l'invité en ligne).
 */
import { onCard, sourceCard, theCard, top, type PlayerId, type TurnAction, type VisibleBoard } from '../engine';
import { pileOfSource, pileOfTarget, type PileId } from '../ui/board/pileIds';
import { bestAction } from './players';

export interface Hint {
  readonly action: TurnAction;
  readonly text: string;
  readonly from: PileId | null;
  readonly to: PileId | null;
}

function where(board: VisibleBoard, action: Extract<TurnAction, { type: 'MOVE' }>): string {
  const to = action.to;
  switch (to.zone) {
    case 'foundation': {
      const t = top(board.foundations[to.index] ?? []);
      return t ? `${onCard(t)} (fondation)` : 'sur une fondation vide';
    }
    case 'house': {
      const t = top(board.house[to.col] ?? []);
      return t ? `${onCard(t)} (maison)` : 'dans la colonne vide';
    }
    case 'opponentCrapette':
      return 'sur la crapette de ton adversaire';
    case 'opponentDiscard':
      return 'sur la défausse de ton adversaire';
  }
}

export function hintFor(board: VisibleBoard, me: PlayerId): Hint | null {
  if (board.status !== 'playing' || board.current !== me) return null;
  const action = bestAction(board, me);
  if (!action) return null;
  switch (action.type) {
    case 'MOVE': {
      const card = sourceCard(board, me, action.from);
      return {
        action,
        text: `Indice : joue ${card ? theCard(card) : 'la carte'} ${where(board, action)}.`,
        from: pileOfSource(action.from, me),
        to: pileOfTarget(action.to, me),
      };
    }
    case 'DRAW':
      return { action, text: 'Aucun coup possible : retourne une carte du talon.', from: `talon-${me}`, to: null };
    case 'DISCARD':
      return { action, text: 'Rien de mieux à faire : pose la carte retournée sur ta défausse.', from: `drawn-${me}`, to: `discard-${me}` };
    case 'PASS':
      return { action, text: 'Aucun coup possible : passe ton tour.', from: null, to: null };
  }
}
