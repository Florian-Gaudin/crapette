import type { Card, PlayerId, Rank, Suit } from './types';

export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const DECK_SIZE = 52;
export const TOTAL_CARDS = 2 * DECK_SIZE;

export const SUIT_SYMBOL: Readonly<Record<Suit, string>> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME: Readonly<Record<Suit, string>> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };

export const isRed = (suit: Suit): boolean => suit === 'H' || suit === 'D';

export const cardId = (deck: PlayerId, suit: Suit, rank: Rank): string => `${deck}-${suit}-${rank}`;

export function makeCard(deck: PlayerId, suit: Suit, rank: Rank): Card {
  return { id: cardId(deck, suit, rank), suit, rank, deck };
}

/** Un jeu complet de 52 cartes, non mélangé. */
export function createDeck(deck: PlayerId): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => makeCard(deck, suit, rank)));
}

/** Valeur courte : A, 2…10, V, D, R. */
export function rankLabel(rank: Rank): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'V';
    case 12:
      return 'D';
    case 13:
      return 'R';
    default:
      return String(rank);
  }
}

/** Nom complet de la valeur : As, 2…10, Valet, Dame, Roi. */
export function rankName(rank: Rank): string {
  switch (rank) {
    case 1:
      return 'As';
    case 11:
      return 'Valet';
    case 12:
      return 'Dame';
    case 13:
      return 'Roi';
    default:
      return String(rank);
  }
}

/** « un 9 », « une Dame »… */
export function rankWithArticle(rank: Rank): string {
  return `${rank === 12 ? 'une' : 'un'} ${rankName(rank)}`;
}

/** Libellé court d'une carte, ex. « 10♥ », « D♠ ». */
export function cardLabel(card: Card): string {
  return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

/** Carte avec l'article défini : « le 9♠ », « la D♥ », « l’A♣ ». */
export function theCard(card: Card): string {
  const label = cardLabel(card);
  if (card.rank === 1) return `l’${label}`;
  return card.rank === 12 ? `la ${label}` : `le ${label}`;
}

/** « sur » + carte : « sur le 9♠ », « sur la D♥ », « sur l’A♣ ». */
export const onCard = (card: Card): string => `sur ${theCard(card)}`;
