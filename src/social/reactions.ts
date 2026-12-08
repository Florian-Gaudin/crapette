import type { PlayerId } from '../engine';

/** Réactions rapides : une liste fermée (pas de chat libre). */
export const REACTIONS = [
  { id: 'clap', label: '👏' },
  { id: 'sweat', label: '😅' },
  { id: 'fire', label: '🔥' },
  { id: 'wow', label: '😮' },
  { id: 'lol', label: '😂' },
  { id: 'gg', label: 'Bien joué !' },
  { id: 'ouch', label: 'Aïe…' },
  { id: 'gl', label: 'Bonne chance !' },
  { id: 'rematch', label: 'Revanche ?' },
] as const;

export type ReactionId = (typeof REACTIONS)[number]['id'];

export const isReactionId = (x: unknown): x is ReactionId => REACTIONS.some((r) => r.id === x);
export const reactionLabel = (id: ReactionId): string => REACTIONS.find((r) => r.id === id)?.label ?? '';

/** Anti-spam : une réaction au plus toutes les 2 secondes. */
export const REACTION_COOLDOWN_MS = 2000;
/** Durée d'affichage de la bulle. */
export const REACTION_BUBBLE_MS = 3000;

export interface ReactionEvent {
  readonly from: PlayerId;
  readonly id: ReactionId;
  /** Change à chaque réaction (relance l'animation). */
  readonly nonce: number;
}
