import { top } from './rules';
import type {
  Action,
  GameState,
  Pile,
  PlayerId,
  PlayerState,
  StarterReason,
  VisibleBoard,
  VisiblePlayer,
} from './types';

/** Informations publiques d'un joueur, telles qu'envoyées sur le réseau. */
export interface PublicPlayer extends VisiblePlayer {
  readonly name: string;
  /** La défausse est face visible : son contenu est public. */
  readonly discard: Pile;
}

/**
 * Ce qu'un joueur a le droit de voir. Ne contient jamais : le seed, le contenu des talons,
 * le dessous des crapettes, les instantanés d'annulation, ni l'existence d'une faute en attente.
 */
export interface PlayerView extends VisibleBoard {
  readonly me: PlayerId;
  readonly players: readonly [PublicPlayer, PublicPlayer];
  readonly seq: number;
  readonly turn: number;
  readonly starter: PlayerId;
  readonly starterReason: StarterReason;
  readonly winner: PlayerId | null;
  readonly skipTurn: PlayerId | null;
  readonly callsBlocked: PlayerId | null;
  readonly hintsUsed: readonly [number, number];
  readonly turnsWithoutProgress: number;
  readonly lastAction: Action | null;
  /** Vrai seulement si c'est mon tour et qu'un coup peut être annulé. */
  readonly canUndo: boolean;
}

function visiblePlayer(p: PlayerState): VisiblePlayer {
  return {
    crapetteTop: top(p.crapette),
    crapetteCount: p.crapette.length,
    talonCount: p.talon.length,
    drawn: p.drawn,
    discardTop: top(p.discard),
    discardCount: p.discard.length,
  };
}

/** Plateau visible, utilisé par les règles. */
export function boardOf(state: GameState): VisibleBoard {
  return {
    rules: state.rules,
    current: state.current,
    status: state.status,
    house: state.house,
    foundations: state.foundations,
    players: [visiblePlayer(state.players[0]), visiblePlayer(state.players[1])],
  };
}

function publicPlayer(p: PlayerState): PublicPlayer {
  return { ...visiblePlayer(p), name: p.name, discard: p.discard };
}

/** Projection de l'état complet pour un joueur. */
export function viewFor(state: GameState, me: PlayerId): PlayerView {
  return {
    rules: state.rules,
    current: state.current,
    status: state.status,
    house: state.house,
    foundations: state.foundations,
    players: [publicPlayer(state.players[0]), publicPlayer(state.players[1])],
    me,
    seq: state.seq,
    turn: state.turn,
    starter: state.starter,
    starterReason: state.starterReason,
    winner: state.winner,
    skipTurn: state.skipTurn,
    callsBlocked: state.callsBlocked,
    hintsUsed: state.hintsUsed,
    turnsWithoutProgress: state.progress.turnsWithout,
    lastAction: state.lastAction,
    canUndo:
      state.status === 'playing' && state.rules.allowUndo && state.current === me && state.undoStack.length > 0,
  };
}
