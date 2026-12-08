import { makeCard } from './deck';
import type { Card, PlayerId, Rank, Suit } from './types';

const RANK_OF: Readonly<Record<string, Rank>> = { A: 1, J: 11, Q: 12, K: 13 };

/**
 * Notation compacte d'une carte : valeur (A, 2…10, J, Q, K) + enseigne (S, H, D, C),
 * suffixe facultatif "@1" pour une carte du jeu du joueur 2. Ex. "AS", "10H", "QD@1".
 */
export function parseCard(spec: string, defaultDeck: PlayerId = 0): Card {
  const [body = '', deckPart] = spec.split('@');
  const suit = body.slice(-1) as Suit;
  const rankText = body.slice(0, -1);
  const rank = (RANK_OF[rankText] ?? Number(rankText)) as Rank;
  if (!['S', 'H', 'D', 'C'].includes(suit) || !(rank >= 1 && rank <= 13)) throw new Error(`Carte invalide : ${spec}`);
  const deck: PlayerId = deckPart === undefined ? defaultDeck : deckPart === '1' ? 1 : 0;
  return makeCard(deck, suit, rank);
}
