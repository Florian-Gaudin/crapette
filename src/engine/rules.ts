import { isRed } from './deck';
import { ruleError } from './messages';
import type {
  Action,
  Card,
  Pile,
  PlayerId,
  PriorityRule,
  RuleError,
  RuleErrorCode,
  RulesConfig,
  Slot,
  Source,
  Target,
  TurnAction,
  VisibleBoard,
} from './types';

// ---------------------------------------------------------------------------
// Configuration des règles et préréglages
// ---------------------------------------------------------------------------

export type PresetId = 'debutant' | 'classique' | 'strict';

const BASE_RULES = {
  crapetteBeforeTalon: true,
  allowLoadOpponent: true,
  unjustifiedCallPenalty: 'none',
  turnEndFaultPenalty: 'none',
  firstPlayer: 'highestCrapette',
  rematchStarter: 'loser',
  stalemateTurns: 40,
} as const satisfies Partial<RulesConfig>;

export const PRESETS: Readonly<Record<PresetId, RulesConfig>> = {
  debutant: { ...BASE_RULES, assistedMode: true, allowUndo: true, allowHints: true },
  classique: { ...BASE_RULES, assistedMode: false, allowUndo: true, allowHints: false },
  strict: { ...BASE_RULES, assistedMode: false, allowUndo: false, allowHints: false },
};

export const DEFAULT_RULES: RulesConfig = PRESETS.debutant;

/** Préréglage correspondant exactement à une configuration, sinon null (« personnalisé »). */
export function detectPreset(rules: RulesConfig): PresetId | null {
  const keys = Object.keys(rules) as (keyof RulesConfig)[];
  for (const id of Object.keys(PRESETS) as PresetId[]) {
    const preset = PRESETS[id];
    if (keys.every((k) => preset[k] === rules[k])) return id;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

export const SLOTS: readonly Slot[] = [0, 1, 2, 3, 4, 5, 6, 7];

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);

export function top<T>(pile: readonly T[]): T | null {
  return pile.length > 0 ? (pile[pile.length - 1] as T) : null;
}

const isSlot = (n: unknown): n is Slot => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 7;

/** Toutes les sources possibles d'un joueur. */
export const ALL_SOURCES: readonly Source[] = [
  { zone: 'crapette' },
  { zone: 'drawn' },
  ...SLOTS.map((col): Source => ({ zone: 'house', col })),
];

/** Toutes les destinations possibles. */
export const ALL_TARGETS: readonly Target[] = [
  ...SLOTS.map((index): Target => ({ zone: 'foundation', index })),
  ...SLOTS.map((col): Target => ({ zone: 'house', col })),
  { zone: 'opponentCrapette' },
  { zone: 'opponentDiscard' },
];

// ---------------------------------------------------------------------------
// Légalité élémentaire d'un déplacement
// ---------------------------------------------------------------------------

/** Carte jouable depuis une source, ou null si la source est vide ou invalide. */
export function sourceCard(board: VisibleBoard, player: PlayerId, from: Source): Card | null {
  const me = board.players[player];
  switch (from.zone) {
    case 'crapette':
      return me.crapetteTop;
    case 'drawn':
      return me.drawn;
    case 'house':
      return isSlot(from.col) ? top(board.house[from.col] ?? []) : null;
    default:
      return null;
  }
}

/*
 * Les vérifications renvoient un simple CODE (rapide) ; le message lisible n'est construit
 * qu'en cas de refus. L'IA évalue ainsi des milliers de coups sans fabriquer de messages.
 */

function foundationCode(card: Card, pile: Pile): RuleErrorCode | null {
  const t = top(pile);
  if (!t) return card.rank === 1 ? null : 'FOUNDATION_NEEDS_ACE';
  if (t.rank === 13) return 'FOUNDATION_FULL';
  if (t.suit !== card.suit || card.rank !== t.rank + 1) return 'FOUNDATION_MISMATCH';
  return null;
}

function houseCode(card: Card, pile: Pile): RuleErrorCode | null {
  const t = top(pile);
  if (!t) return null; // une colonne vide accepte n'importe quelle carte
  if (isRed(t.suit) === isRed(card.suit) || card.rank !== t.rank - 1) return 'HOUSE_MISMATCH';
  return null;
}

function loadCode(board: VisibleBoard, card: Card, onto: Card | null): RuleErrorCode | null {
  if (!board.rules.allowLoadOpponent) return 'LOAD_DISABLED';
  if (!onto) return 'LOAD_EMPTY';
  if (onto.suit !== card.suit || Math.abs(onto.rank - card.rank) !== 1) return 'LOAD_MISMATCH';
  return null;
}

/** Carte du dessus de la pile visée (pour expliquer un refus). */
function targetTop(board: VisibleBoard, player: PlayerId, to: Target): Card | null {
  const opp = board.players[other(player)];
  switch (to.zone) {
    case 'foundation':
      return top(board.foundations[to.index] ?? []);
    case 'house':
      return top(board.house[to.col] ?? []);
    case 'opponentCrapette':
      return opp.crapetteTop;
    case 'opponentDiscard':
      return opp.discardTop;
    default:
      return null;
  }
}

/** Code de refus si `card` ne peut pas être posée sur `to` (null si elle le peut). */
export function placementCode(board: VisibleBoard, player: PlayerId, card: Card, to: Target): RuleErrorCode | null {
  const opp = board.players[other(player)];
  switch (to.zone) {
    case 'foundation':
      return isSlot(to.index) ? foundationCode(card, board.foundations[to.index] ?? []) : 'INVALID_ACTION';
    case 'house':
      return isSlot(to.col) ? houseCode(card, board.house[to.col] ?? []) : 'INVALID_ACTION';
    case 'opponentCrapette':
      return loadCode(board, card, opp.crapetteTop);
    case 'opponentDiscard':
      return loadCode(board, card, opp.discardTop);
    default:
      return 'INVALID_ACTION';
  }
}

/** Pourquoi `card` ne peut pas être posée sur `to` (null si elle le peut). */
export function placementError(board: VisibleBoard, player: PlayerId, card: Card, to: Target): RuleError | null {
  const code = placementCode(board, player, card, to);
  return code ? ruleError(code, { card, onto: targetTop(board, player, to) }) : null;
}

export function canPlace(board: VisibleBoard, player: PlayerId, card: Card, to: Target): boolean {
  return placementCode(board, player, card, to) === null;
}

function moveCode(board: VisibleBoard, player: PlayerId, from: Source, to: Target): RuleErrorCode | null {
  if (from.zone === 'house' && to.zone === 'house' && from.col === to.col) return 'SAME_PILE';
  const card = sourceCard(board, player, from);
  if (!card) return 'EMPTY_SOURCE';
  return placementCode(board, player, card, to);
}

/** Erreur élémentaire d'un déplacement (sans tenir compte des priorités). */
export function moveError(board: VisibleBoard, player: PlayerId, from: Source, to: Target): RuleError | null {
  const code = moveCode(board, player, from, to);
  if (!code) return null;
  const card = sourceCard(board, player, from);
  return ruleError(code, { card, onto: targetTop(board, player, to) });
}

/** Fondation pouvant recevoir la carte (celle de son enseigne en priorité), ou null. */
export function foundationFor(board: VisibleBoard, card: Card): Target | null {
  for (const index of SLOTS) {
    if (foundationCode(card, board.foundations[index] ?? []) === null) return { zone: 'foundation', index };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Priorités obligatoires
// ---------------------------------------------------------------------------

export interface PriorityContext {
  /** Une carte jouable (crapette, carte retournée, dessus de colonne) peut aller sur une fondation. */
  readonly foundationMoveAvailable: boolean;
  /** La carte du dessus de la crapette peut être jouée quelque part. */
  readonly crapettePlayable: boolean;
}

export function hasFoundationMove(board: VisibleBoard, player: PlayerId): boolean {
  return ALL_SOURCES.some((from) => {
    const card = sourceCard(board, player, from);
    return card !== null && foundationFor(board, card) !== null;
  });
}

export function crapetteIsPlayable(board: VisibleBoard, player: PlayerId): boolean {
  const card = board.players[player].crapetteTop;
  return card !== null && ALL_TARGETS.some((to) => canPlace(board, player, card, to));
}

export function priorityContext(board: VisibleBoard, player: PlayerId): PriorityContext {
  return {
    foundationMoveAvailable: hasFoundationMove(board, player),
    crapettePlayable: crapetteIsPlayable(board, player),
  };
}

/**
 * Priorité violée par une action de jeu (supposée élémentairement légale), ou null.
 * Un coup vers une fondation ne viole jamais rien : la priorité 1 l'emporte sur la priorité 2.
 */
export function priorityViolation(board: VisibleBoard, action: TurnAction, ctx?: PriorityContext): PriorityRule | null {
  if (action.type === 'MOVE' && action.to.zone === 'foundation') return null;
  const c = ctx ?? priorityContext(board, action.player);
  if (c.foundationMoveAvailable) return 'FOUNDATION_FIRST';
  if (board.rules.crapetteBeforeTalon && c.crapettePlayable) {
    const usesTalon = action.type !== 'MOVE' || action.from.zone === 'drawn';
    if (usesTalon) return 'CRAPETTE_FIRST';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Validation complète d'une action de jeu
// ---------------------------------------------------------------------------

export type Validation =
  | { readonly ok: true; /** Priorité enfreinte (uniquement hors mode assisté). */ readonly fault: PriorityRule | null }
  | { readonly ok: false; readonly error: RuleError };

/** Code de refus élémentaire d'une action de jeu (sans les priorités), ou null. */
export function basicCode(board: VisibleBoard, action: TurnAction): RuleErrorCode | null {
  if (board.status !== 'playing') return 'GAME_OVER';
  if (action.player !== board.current) return 'NOT_YOUR_TURN';
  const me = board.players[action.player];
  switch (action.type) {
    case 'MOVE':
      if (!action.from || !action.to) return 'INVALID_ACTION';
      return moveCode(board, action.player, action.from, action.to);
    case 'DRAW':
      if (me.drawn) return 'ALREADY_DRAWN';
      if (me.talonCount === 0 && me.discardCount === 0) return 'TALON_EMPTY';
      return null;
    case 'DISCARD':
      return me.drawn ? null : 'NO_DRAWN_CARD';
    case 'PASS':
      return me.drawn || me.talonCount > 0 || me.discardCount > 0 ? 'CANNOT_PASS' : null;
    default:
      return 'INVALID_ACTION';
  }
}

/** Légalité élémentaire d'une action de jeu, sans les priorités. */
export function basicError(board: VisibleBoard, action: TurnAction): RuleError | null {
  const code = basicCode(board, action);
  if (!code) return null;
  if (action.type === 'MOVE' && action.from && action.to) {
    // Contexte (carte jouée, carte visée) pour un message précis.
    const card = sourceCard(board, action.player, action.from);
    return ruleError(code, { card, onto: targetTop(board, action.player, action.to) });
  }
  return ruleError(code);
}

export function validateTurnAction(board: VisibleBoard, action: TurnAction, ctx?: PriorityContext): Validation {
  const error = basicError(board, action);
  if (error) return { ok: false, error };
  const fault = priorityViolation(board, action, ctx);
  if (fault && board.rules.assistedMode) return { ok: false, error: ruleError(fault) };
  return { ok: true, fault };
}

/**
 * Verdict rapide (sans message) : 'illegal', 'fault' (accepté hors mode assisté mais viole une priorité) ou 'ok'.
 * Utilisé pour énumérer les coups (IA, indices, surbrillance).
 */
export function verdict(board: VisibleBoard, action: TurnAction, ctx?: PriorityContext): 'ok' | 'fault' | 'illegal' {
  if (basicCode(board, action)) return 'illegal';
  const fault = priorityViolation(board, action, ctx);
  if (!fault) return 'ok';
  return board.rules.assistedMode ? 'illegal' : 'fault';
}
export const isTurnAction = (action: Action): action is TurnAction =>
  action.type === 'MOVE' || action.type === 'DRAW' || action.type === 'DISCARD' || action.type === 'PASS';

/**
 * Le coup est-il permis ? Par défaut, un coup qui viole une priorité est considéré comme illégal,
 * même hors mode assisté (c'est le sens « fair-play » utilisé par l'indice et l'IA).
 */
export function isLegalMove(
  board: VisibleBoard,
  action: TurnAction,
  options: { readonly respectPriorities?: boolean } = {},
): boolean {
  const v = validateTurnAction(board, action);
  if (!v.ok) return false;
  return options.respectPriorities === false || v.fault === null;
}
