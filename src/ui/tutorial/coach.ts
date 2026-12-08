/**
 * Conseils pas à pas du tutoriel : à partir de l'état, propose LE coup à jouer et l'explique.
 * Ordre : fondations (obligatoire), crapette, carte retournée, puis retourner / défausser / passer.
 */
import {
  boardOf,
  onCard,
  theCard,
  listTurnActions,
  sourceCard,
  top,
  type GameState,
  type TurnAction,
  type VisibleBoard,
} from '../../engine';
import { pileOfSource, pileOfTarget, type PileId } from '../board/pileIds';

export interface CoachStep {
  readonly text: string;
  readonly from: PileId | null;
  readonly to: PileId | null;
  readonly action: TurnAction;
}

type Move = Extract<TurnAction, { type: 'MOVE' }>;
const isMove = (a: TurnAction): a is Move => a.type === 'MOVE';

/** Préférence de destination : colonne non vide, puis chez l'adversaire, puis colonne vide. */
function targetRank(board: VisibleBoard, a: Move): number {
  if (a.to.zone === 'house') return (board.house[a.to.col]?.length ?? 0) > 0 ? 0 : 2;
  return 1;
}

function best(board: VisibleBoard, moves: readonly Move[]): Move | undefined {
  return [...moves].sort((a, b) => targetRank(board, a) - targetRank(board, b))[0];
}

export function coach(state: GameState): CoachStep | null {
  if (state.status !== 'playing') return null;
  const board = boardOf(state);
  const p = state.current;
  const actions = listTurnActions(board, p);
  const moves = actions.filter(isMove);
  const step = (action: TurnAction, text: string, from: PileId | null, to: PileId | null): CoachStep => ({ action, text, from, to });
  const fromOf = (a: Move) => pileOfSource(a.from, p);
  const toOf = (a: Move) => pileOfTarget(a.to, p);

  // 1. Fondations (en commençant par la crapette).
  const toFoundation = moves.filter((a) => a.to.zone === 'foundation');
  const order = ['crapette', 'drawn', 'house'];
  toFoundation.sort((a, b) => order.indexOf(a.from.zone) - order.indexOf(b.from.zone));
  const f = toFoundation[0];
  if (f) {
    const card = sourceCard(board, p, f.from);
    const onto = f.to.zone === 'foundation' ? top(board.foundations[f.to.index] ?? []) : null;
    const text =
      card?.rank === 1
        ? 'Pose cet As sur une fondation : une carte qui peut aller sur une fondation doit toujours y aller en premier.'
        : `Pose ${card ? theCard(card) : 'cette carte'} ${onto ? onCard(onto) : 'sur la fondation'} : même enseigne, valeur suivante. Les fondations passent avant tout.`;
    return step(f, text, fromOf(f), toOf(f));
  }

  // 2. La crapette.
  const c = best(board, moves.filter((a) => a.from.zone === 'crapette'));
  if (c) {
    const text =
      c.to.zone === 'opponentCrapette' || c.to.zone === 'opponentDiscard'
        ? 'Ta crapette peut charger ton adversaire : même enseigne, valeur voisine. Ça t’allège et ça l’encombre !'
        : c.to.zone === 'house' && (board.house[c.to.col]?.length ?? 0) === 0
          ? 'Ta crapette peut aller dans cette colonne vide : la crapette passe avant le talon.'
          : 'Ta crapette peut aller ici (en alternant rouge et noir) : c’est elle qu’il faut vider en priorité.';
    return step(c, text, fromOf(c), toOf(c));
  }

  // 3. La carte retournée du talon (si elle va quelque part d'utile).
  const d = best(board, moves.filter((a) => a.from.zone === 'drawn' && !(a.to.zone === 'house' && (board.house[a.to.col]?.length ?? 0) === 0)));
  if (d) return step(d, 'La carte retournée peut aller ici. Joue-la, puis retourne la suivante.', fromOf(d), toOf(d));

  // 4. Fin de tour.
  const me = board.players[p];
  const draw = actions.find((a) => a.type === 'DRAW');
  if (draw) {
    const recycle = me.talonCount === 0 ? ' Ton talon est vide : ta défausse va redevenir ton talon.' : '';
    return step(draw, `Plus rien d’utile à jouer : retourne une carte de ton talon (clique dessus).${recycle}`, `talon-${p}`, null);
  }
  const discard = actions.find((a) => a.type === 'DISCARD');
  if (discard) return step(discard, 'Cette carte ne va nulle part d’utile : pose-la sur ta défausse. Ton tour se termine.', `drawn-${p}`, `discard-${p}`);
  const pass = actions.find((a) => a.type === 'PASS');
  if (pass) return step(pass, 'Ton talon et ta défausse sont vides : appuie sur « Passer ».', null, null);
  return null;
}
