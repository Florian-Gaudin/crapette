/**
 * Faut-il crier « Crapette ! » ? L'IA compare la vue d'avant et la vue d'après le coup de l'adversaire :
 * le coup joué (public) a-t-il enfreint une priorité, visible sur le plateau d'avant ?
 */
import { isTurnAction, priorityViolation, type PlayerId, type PlayerView } from '../engine';
import type { AiLevel } from './players';

export function faultToCall(before: PlayerView, after: PlayerView, me: PlayerId): boolean {
  if (after.rules.assistedMode || after.status !== 'playing') return false;
  const action = after.lastAction;
  if (!action || action.player === me || !isTurnAction(action)) return false;
  // Uniquement le coup qui vient d'être joué, depuis la position d'avant.
  if (after.seq !== before.seq + 1 || before.current !== action.player) return false;
  if (priorityViolation(before, action) === null) return false;
  // Une faute qui termine le tour n'est sanctionnable qu'avec la variante « passe son prochain tour ».
  const endsTurn = action.type === 'DISCARD' || action.type === 'PASS';
  if (endsTurn && after.rules.turnEndFaultPenalty !== 'skipNextTurn') return false;
  return after.callsBlocked !== me;
}

/** Probabilité de remarquer la faute : le niveau facile « oublie » parfois. */
export const CALL_PROBABILITY: Readonly<Record<AiLevel, number>> = {
  facile: 0.5,
  moyen: 0.85,
  difficile: 1,
};
