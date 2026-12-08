/**
 * Simulation de coups sur le plateau VISIBLE : l'IA ne connaît jamais les cartes cachées.
 * Quand elle joue le dessus de sa crapette, la carte suivante est inconnue (crapetteTop = null).
 */
import { other, sourceCard, type Card, type PlayerId, type Pile, type Source, type Target, type VisibleBoard, type VisiblePlayer } from '../engine';

function replaceAt(piles: readonly Pile[], index: number, pile: Pile): Pile[] {
  const out = [...piles];
  out[index] = pile;
  return out;
}

function setPlayer(players: VisibleBoard['players'], p: PlayerId, patch: Partial<VisiblePlayer>): VisibleBoard['players'] {
  const updated = { ...players[p], ...patch };
  return p === 0 ? [updated, players[1]] : [players[0], updated];
}

/** Plateau après un déplacement (supposé légal). */
export function simulateMove(board: VisibleBoard, player: PlayerId, from: Source, to: Target): VisibleBoard {
  const card = sourceCard(board, player, from) as Card;
  let { players, house, foundations } = board;
  const me = players[player];
  switch (from.zone) {
    case 'crapette':
      // La carte suivante de la crapette est retournée… mais on ne la connaît pas encore.
      players = setPlayer(players, player, { crapetteTop: null, crapetteCount: me.crapetteCount - 1 });
      break;
    case 'drawn':
      players = setPlayer(players, player, { drawn: null });
      break;
    case 'house':
      house = replaceAt(house, from.col, (house[from.col] ?? []).slice(0, -1));
      break;
  }
  const opp = other(player);
  switch (to.zone) {
    case 'foundation':
      foundations = replaceAt(foundations, to.index, [...(foundations[to.index] ?? []), card]);
      break;
    case 'house':
      house = replaceAt(house, to.col, [...(house[to.col] ?? []), card]);
      break;
    case 'opponentCrapette':
      players = setPlayer(players, opp, { crapetteTop: card, crapetteCount: players[opp].crapetteCount + 1 });
      break;
    case 'opponentDiscard':
      players = setPlayer(players, opp, { discardTop: card, discardCount: players[opp].discardCount + 1 });
      break;
  }
  return { ...board, players, house, foundations };
}

/** Empreinte d'une position (pour ne pas tourner en rond dans un tour). */
export function signature(board: VisibleBoard): string {
  const pile = (p: Pile) => p.map((c) => c.id).join(',');
  const pl = (p: VisiblePlayer) => `${p.crapetteTop?.id ?? '?'}:${p.crapetteCount}:${p.drawn?.id ?? '-'}:${p.discardTop?.id ?? '-'}:${p.discardCount}`;
  return `${board.house.map(pile).join('|')}#${board.foundations.map((f) => f.length).join(',')}#${pl(board.players[0])}#${pl(board.players[1])}`;
}
