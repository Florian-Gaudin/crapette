import type { Card, GameState } from './types';

/** Toutes les cartes présentes sur la table (hors instantanés d'annulation). */
export function allCards(state: GameState): Card[] {
  const out: Card[] = [];
  for (const p of state.players) {
    out.push(...p.crapette, ...p.talon, ...p.discard);
    if (p.drawn) out.push(p.drawn);
  }
  for (const pile of state.house) out.push(...pile);
  for (const pile of state.foundations) out.push(...pile);
  return out;
}

/** Liste des problèmes d'intégrité (vide si tout va bien) : 104 cartes, aucune en double. */
export function checkInvariants(state: GameState): string[] {
  const problems: string[] = [];
  const cards = allCards(state);
  if (cards.length !== 104) problems.push(`${cards.length} cartes en jeu au lieu de 104`);
  const ids = new Set(cards.map((c) => c.id));
  if (ids.size !== cards.length) problems.push('carte en double');
  if (state.house.length !== 8) problems.push('la maison doit avoir 8 colonnes');
  if (state.foundations.length !== 8) problems.push('il doit y avoir 8 fondations');
  return problems;
}
