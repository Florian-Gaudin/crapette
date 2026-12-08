/**
 * Évaluation d'une position du point de vue de `me` (plus c'est grand, mieux c'est).
 * Partagée par l'IA (niveaux moyen et difficile) et par l'indice.
 */
import { canPlace, ALL_TARGETS, other, type PlayerId, type VisibleBoard } from '../engine';

export const WEIGHTS = {
  /** Une carte dans sa crapette : c'est ce qu'il faut vider avant tout. */
  myCrapette: -12,
  /** Une carte dans son talon, sa défausse ou en main. */
  myStock: -1,
  /** Une carte de plus chez l'adversaire (le charger). */
  oppCrapette: 6,
  oppStock: 0.6,
  /** Une carte posée sur une fondation (progrès commun). */
  foundation: 0.4,
  /**
   * Une colonne vide en fin de tour profite surtout à l'ADVERSAIRE : la priorité de la crapette
   * l'oblige à y vider la sienne. (Pendant son propre tour, la recherche sait l'utiliser.)
   */
  emptyColumn: -1,
  /** Un As ou un 2 enfoui sous d'autres cartes (bloqué). */
  buriedLow: -2,
  /** Profondeur des colonnes (cartes difficiles à dégager). */
  depth: -0.15,
  /** Le dessus de sa crapette pourra être joué au prochain coup. */
  crapetteMobile: 1,
  /** Le dessus (visible) de la crapette adverse trouve une place : on lui facilite la tâche. */
  oppCrapetteMobile: -4,
} as const;

export function evaluate(board: VisibleBoard, me: PlayerId): number {
  const opp = other(me);
  const m = board.players[me];
  const o = board.players[opp];
  let score = 0;

  score += WEIGHTS.myCrapette * m.crapetteCount;
  score += WEIGHTS.myStock * (m.talonCount + m.discardCount + (m.drawn ? 1 : 0));
  score += WEIGHTS.oppCrapette * o.crapetteCount;
  score += WEIGHTS.oppStock * (o.talonCount + o.discardCount + (o.drawn ? 1 : 0));

  for (const f of board.foundations) score += WEIGHTS.foundation * f.length;
  for (const col of board.house) {
    if (col.length === 0) {
      score += WEIGHTS.emptyColumn;
      continue;
    }
    score += WEIGHTS.depth * (col.length - 1);
    for (let i = 0; i < col.length - 1; i++) {
      const c = col[i];
      if (c && c.rank <= 2) score += WEIGHTS.buriedLow;
    }
  }

  if (m.crapetteTop && ALL_TARGETS.some((t) => canPlace(board, me, m.crapetteTop!, t))) score += WEIGHTS.crapetteMobile;
  // Du point de vue de l'adversaire (ses destinations, dont ma crapette et ma défausse).
  if (o.crapetteTop && ALL_TARGETS.some((t) => canPlace(board, opp, o.crapetteTop!, t))) score += WEIGHTS.oppCrapetteMobile;
  return score;
}
