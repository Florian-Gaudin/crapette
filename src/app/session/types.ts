import type { Action, GameEvent, PlayerId, PlayerView, RuleError } from '../../engine';
import type { ReactionEvent, ReactionId } from '../../social/reactions';

/**
 * Ce dont le plateau a besoin, quel que soit le mode (local, en ligne, contre l'IA).
 * Le plateau ne connaît que cette interface : il ne sait pas d'où vient l'état.
 */
export interface GameSession {
  readonly mode: 'local' | 'online' | 'ai';
  /** Vue affichée ; `view.me` est le joueur placé en bas de l'écran. */
  readonly view: PlayerView;
  /** Joueur au nom duquel on peut jouer maintenant, ou null (tour adverse, partie finie…). */
  readonly actor: PlayerId | null;
  /** Joueurs qui disposent d'un bouton « Crapette ! » sur cet écran. */
  readonly callers: readonly PlayerId[];
  /** L'acteur peut-il annuler son dernier coup ? */
  readonly canUndo: boolean;
  /** Dernier refus ; `nonce` change à chaque refus pour relancer l'animation. */
  readonly rejection: { readonly error: RuleError; readonly nonce: number } | null;
  /** Derniers événements appliqués (sons, animations, messages). */
  readonly events: { readonly list: readonly GameEvent[]; readonly nonce: number };
  send(action: Action): void;
  /** Nouvelle donne avec les mêmes joueurs et les mêmes règles (en ligne : proposition de revanche). */
  rematch(): void;
  /** Joueur à qui l'on dit « tu » dans les messages (en ligne : soi-même ; tutoriel : le joueur du bas). */
  readonly addressAsYou?: PlayerId;
  /** En ligne : qui a déjà accepté la revanche. Absent en local (la nouvelle donne est immédiate). */
  readonly rematchState?: { readonly mine: boolean; readonly theirs: boolean };
  /** Identifiant de la donne en cours : si présent, la partie est enregistrée dans l'historique. */
  readonly gameId?: string;
  /** Score de la soirée (victoires du joueur 0, du joueur 1). */
  readonly score?: readonly [number, number];
  /** Réactions rapides (en ligne et contre l'IA). */
  readonly reactions?: {
    readonly last: ReactionEvent | null;
    readonly send: (id: ReactionId) => void;
  };
}
