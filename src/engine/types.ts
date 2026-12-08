/**
 * Types du moteur de jeu de la Crapette.
 * Ce dossier est PUR : aucune dépendance à React, au réseau ou au DOM.
 * Toutes les structures sont immuables (readonly) : applyAction renvoie toujours un nouvel état.
 */

/** Enseignes : pique, cœur, carreau, trèfle. */
export type Suit = 'S' | 'H' | 'D' | 'C';
/** Valeurs : As = 1 … Valet = 11, Dame = 12, Roi = 13. */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
/** Joueur 0 = jeu au dos bleu, joueur 1 = jeu au dos terracotta. */
export type PlayerId = 0 | 1;
/** Indice d'une colonne de maison ou d'une fondation (8 de chaque). */
export type Slot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Card {
  /** Identifiant unique parmi les 104 cartes, ex. "1-H-12" (jeu-enseigne-valeur). */
  readonly id: string;
  readonly suit: Suit;
  readonly rank: Rank;
  /** Jeu d'origine (détermine la couleur du dos). */
  readonly deck: PlayerId;
}

/** Une pile : la fin du tableau est le dessus. */
export type Pile = readonly Card[];

/** D'où l'on joue. Les sources appartiennent toujours au joueur qui agit. */
export type Source =
  | { readonly zone: 'crapette' }
  | { readonly zone: 'drawn' }
  | { readonly zone: 'house'; readonly col: Slot };

/** Où l'on pose la carte. */
export type Target =
  | { readonly zone: 'foundation'; readonly index: Slot }
  | { readonly zone: 'house'; readonly col: Slot }
  | { readonly zone: 'opponentCrapette' }
  | { readonly zone: 'opponentDiscard' };

export interface PlayerState {
  readonly name: string;
  /** Seule la carte du dessus est visible. */
  readonly crapette: Pile;
  /** Face cachée. */
  readonly talon: Pile;
  /** Carte retournée du talon, ni jouée ni défaussée. */
  readonly drawn: Card | null;
  /** Face visible. */
  readonly discard: Pile;
}

export interface RulesConfig {
  /** true : le moteur refuse les coups qui violent une priorité. false : mode « Crapette ! ». */
  readonly assistedMode: boolean;
  /** Priorité 2 : la carte de la crapette passe avant celles du talon. */
  readonly crapetteBeforeTalon: boolean;
  /** Autorise à poser des cartes sur la crapette et la défausse de l'adversaire. */
  readonly allowLoadOpponent: boolean;
  /** Pénalité d'un appel « Crapette ! » injustifié. */
  readonly unjustifiedCallPenalty: 'none' | 'blockCallsThisTurn';
  /** Sanction d'une faute commise par le coup qui termine le tour (défausse ou passe). */
  readonly turnEndFaultPenalty: 'none' | 'skipNextTurn';
  /** Qui commence la première donne. */
  readonly firstPlayer: 'highestCrapette' | 'random';
  /** Qui commence une revanche. */
  readonly rematchStarter: 'loser' | 'standard';
  readonly allowUndo: boolean;
  readonly allowHints: boolean;
  /** Nombre de tours consécutifs sans progrès avant de déclarer la partie nulle (0 = jamais). */
  readonly stalemateTurns: number;
}

export type GameStatus = 'playing' | 'won' | 'stalemate';
export type StarterReason = 'crapette' | 'house' | 'random' | 'chosen';
export type PriorityRule = 'FOUNDATION_FIRST' | 'CRAPETTE_FIRST';

/** Faute commise et pas encore sanctionnée (mode « Crapette ! »). Jamais visible dans une vue. */
export interface Fault {
  readonly player: PlayerId;
  readonly rule: PriorityRule;
  /** Numéro de séquence de l'action fautive. */
  readonly seq: number;
  /** La faute a été commise par le coup qui a terminé le tour. */
  readonly endedTurn: boolean;
}

/** Suivi des progrès pour détecter une partie bloquée. */
export interface Progress {
  readonly thisTurn: boolean;
  readonly turnsWithout: number;
  /** Plus petite taille atteinte par la crapette de chaque joueur. */
  readonly bestCrapette: readonly [number, number];
}

export interface GameState {
  readonly schema: 1;
  /** Seed de la donne. Ne doit jamais être transmis à l'invité. */
  readonly seed: number;
  readonly rules: RulesConfig;
  readonly players: readonly [PlayerState, PlayerState];
  /** 8 colonnes communes : 0-3 données par le joueur 0, 4-7 par le joueur 1. */
  readonly house: readonly Pile[];
  /** 8 fondations. */
  readonly foundations: readonly Pile[];
  readonly current: PlayerId;
  readonly starter: PlayerId;
  readonly starterReason: StarterReason;
  /** Numéro du tour, à partir de 1. */
  readonly turn: number;
  /** Incrémenté à chaque action appliquée : sert de numéro de séquence réseau. */
  readonly seq: number;
  readonly status: GameStatus;
  readonly winner: PlayerId | null;
  readonly pendingFault: Fault | null;
  /** Joueur qui ne peut plus crier « Crapette ! » jusqu'à la fin du tour (pénalité). */
  readonly callsBlocked: PlayerId | null;
  /** Joueur qui passera son prochain tour (variante skipNextTurn). */
  readonly skipTurn: PlayerId | null;
  /** États du tour courant pour l'annulation ; vidée à chaque révélation et changement de tour. */
  readonly undoStack: readonly UndoSnapshot[];
  readonly hintsUsed: readonly [number, number];
  readonly progress: Progress;
  readonly lastAction: Action | null;
}

/** Ce qu'une annulation restaure (le reste — compteurs, pénalités — n'est pas annulable). */
export type UndoSnapshot = Pick<GameState, 'players' | 'house' | 'foundations' | 'pendingFault' | 'progress'>;

export type Action =
  | { readonly type: 'MOVE'; readonly player: PlayerId; readonly from: Source; readonly to: Target }
  /** Retourne la carte du talon (en recyclant la défausse si le talon est vide). */
  | { readonly type: 'DRAW'; readonly player: PlayerId }
  /** Pose la carte retournée sur sa défausse : fin du tour. */
  | { readonly type: 'DISCARD'; readonly player: PlayerId }
  /** Fin du tour quand le talon et la défausse sont vides. */
  | { readonly type: 'PASS'; readonly player: PlayerId }
  | { readonly type: 'CALL_CRAPETTE'; readonly player: PlayerId }
  | { readonly type: 'UNDO'; readonly player: PlayerId }
  | { readonly type: 'USE_HINT'; readonly player: PlayerId };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** Action sans joueur : ce que l'invité envoie (l'hôte ajoute le joueur lié à la connexion). */
export type ActionIntent = DistributiveOmit<Action, 'player'>;
/** Actions de jeu soumises aux priorités et réservées au joueur dont c'est le tour. */
export type TurnAction = Extract<Action, { type: 'MOVE' | 'DRAW' | 'DISCARD' | 'PASS' }>;

/** Ce qui vient de se passer : pilote sons, animations et messages. Toujours public. */
export type GameEvent =
  | { readonly type: 'MOVED'; readonly player: PlayerId; readonly card: Card; readonly from: Source; readonly to: Target }
  | { readonly type: 'CRAPETTE_REVEALED'; readonly player: PlayerId; readonly card: Card }
  | { readonly type: 'DRAWN'; readonly player: PlayerId; readonly card: Card }
  | { readonly type: 'TALON_RECYCLED'; readonly player: PlayerId; readonly count: number }
  | { readonly type: 'DISCARDED'; readonly player: PlayerId; readonly card: Card }
  | { readonly type: 'TURN_STARTED'; readonly player: PlayerId; readonly turn: number }
  | { readonly type: 'TURN_SKIPPED'; readonly player: PlayerId }
  | { readonly type: 'CRAPETTE_CALLED'; readonly caller: PlayerId; readonly justified: boolean; readonly rule: PriorityRule | null }
  | { readonly type: 'UNDONE'; readonly player: PlayerId }
  | { readonly type: 'HINT_USED'; readonly player: PlayerId }
  | { readonly type: 'GAME_WON'; readonly winner: PlayerId }
  | { readonly type: 'STALEMATE' };

export type RuleErrorCode =
  | 'GAME_OVER'
  | 'NOT_YOUR_TURN'
  | 'INVALID_ACTION'
  | 'EMPTY_SOURCE'
  | 'SAME_PILE'
  | 'FOUNDATION_NEEDS_ACE'
  | 'FOUNDATION_MISMATCH'
  | 'FOUNDATION_FULL'
  | 'HOUSE_MISMATCH'
  | 'LOAD_DISABLED'
  | 'LOAD_EMPTY'
  | 'LOAD_MISMATCH'
  | 'ALREADY_DRAWN'
  | 'TALON_EMPTY'
  | 'NO_DRAWN_CARD'
  | 'CANNOT_PASS'
  | 'FOUNDATION_FIRST'
  | 'CRAPETTE_FIRST'
  | 'CALL_DISABLED'
  | 'CALL_BLOCKED'
  | 'UNDO_DISABLED'
  | 'NOTHING_TO_UNDO'
  | 'HINTS_DISABLED';

/** Identifiant d'une règle du rappel des règles (lien « Pourquoi ? »). */
export type RuleId =
  | 'but'
  | 'mise-en-place'
  | 'coups-sources'
  | 'coups-fondations'
  | 'coups-maison'
  | 'coups-charger'
  | 'priorite-fondations'
  | 'priorite-crapette'
  | 'fin-de-tour'
  | 'crapette'
  | 'victoire'
  | 'annulation'
  | 'indices';

export interface RuleError {
  readonly code: RuleErrorCode;
  /** Message lisible, en français. */
  readonly message: string;
  readonly ruleId: RuleId;
}

export type ApplyResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: RuleError };

/** Informations publiques d'un joueur : tout ce que les règles ont besoin de connaître. */
export interface VisiblePlayer {
  readonly crapetteTop: Card | null;
  readonly crapetteCount: number;
  readonly talonCount: number;
  readonly drawn: Card | null;
  readonly discardTop: Card | null;
  readonly discardCount: number;
}

/**
 * Plateau réduit à l'information visible. Les règles ne lisent que cette structure :
 * l'hôte, l'invité, l'indice et l'IA valident donc les coups avec exactement le même code,
 * sans jamais avoir besoin des cartes cachées.
 */
export interface VisibleBoard {
  readonly rules: RulesConfig;
  readonly current: PlayerId;
  readonly status: GameStatus;
  readonly house: readonly Pile[];
  readonly foundations: readonly Pile[];
  readonly players: readonly [VisiblePlayer, VisiblePlayer];
}
