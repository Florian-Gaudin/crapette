/**
 * Outils de test : construction de positions à partir d'une notation compacte.
 * Notation d'une carte : valeur (A, 2…10, J, Q, K) + enseigne (S, H, D, C), suffixe "@1" pour le jeu du joueur 1.
 * Exemples : "AS", "10H", "QD@1".
 */
import { expect } from 'vitest';
import { parseCard } from './notation';
import { applyAction } from './reducer';
import { DEFAULT_RULES } from './rules';
import type { Action, Card, GameState, PlayerId, PlayerState, RuleErrorCode, RulesConfig } from './types';

export const c = (spec: string, defaultDeck: PlayerId = 0): Card => parseCard(spec, defaultDeck);

export interface PlayerSpec {
  readonly crapette?: readonly string[];
  readonly talon?: readonly string[];
  readonly drawn?: string | null;
  readonly discard?: readonly string[];
}

export interface StateSpec {
  readonly p0?: PlayerSpec;
  readonly p1?: PlayerSpec;
  /** Jusqu'à 8 colonnes ; les manquantes sont vides. */
  readonly house?: readonly (readonly string[])[];
  readonly foundations?: readonly (readonly string[])[];
  readonly current?: PlayerId;
  readonly rules?: Partial<RulesConfig>;
}

function player(spec: PlayerSpec | undefined, deck: PlayerId): PlayerState {
  const cards = (list: readonly string[] | undefined) => (list ?? []).map((s) => c(s, deck));
  return {
    name: deck === 0 ? 'Alice' : 'Bob',
    crapette: cards(spec?.crapette),
    // Par défaut, un talon non vide pour éviter une victoire accidentelle.
    talon: spec?.talon ? cards(spec.talon) : [c(deck === 0 ? 'KC' : 'KD', deck)],
    drawn: spec?.drawn ? c(spec.drawn, deck) : null,
    discard: cards(spec?.discard),
  };
}

const pad = (piles: readonly (readonly string[])[] | undefined) =>
  Array.from({ length: 8 }, (_, i) => (piles?.[i] ?? []).map((s) => c(s)));

/** Construit un état de jeu arbitraire (le total de 104 cartes n'est pas respecté). */
export function build(spec: StateSpec = {}): GameState {
  const players = [player(spec.p0, 0), player(spec.p1, 1)] as const;
  const current = spec.current ?? 0;
  return {
    schema: 1,
    seed: 0,
    rules: { ...DEFAULT_RULES, ...spec.rules },
    players,
    house: pad(spec.house),
    foundations: pad(spec.foundations),
    current,
    starter: current,
    starterReason: 'chosen',
    turn: 1,
    seq: 0,
    status: 'playing',
    winner: null,
    pendingFault: null,
    callsBlocked: null,
    skipTurn: null,
    undoStack: [],
    hintsUsed: [0, 0],
    progress: { thisTurn: false, turnsWithout: 0, bestCrapette: [players[0].crapette.length, players[1].crapette.length] },
    lastAction: null,
  };
}

/** Applique une action qui doit réussir. */
export function act(state: GameState, action: Action): GameState {
  const r = applyAction(state, action);
  if (!r.ok) throw new Error(`Action refusée (${r.error.code}) : ${r.error.message}`);
  return r.state;
}

/** Applique une action qui doit échouer avec le code donné. */
export function expectRejected(state: GameState, action: Action, code: RuleErrorCode): void {
  const r = applyAction(state, action);
  expect(r.ok, `l'action aurait dû être refusée (${code})`).toBe(false);
  if (!r.ok) expect(r.error.code).toBe(code);
}

/** Raccourcis pour écrire les actions. */
export const A = {
  move: (player: PlayerId, from: Extract<Action, { type: 'MOVE' }>['from'], to: Extract<Action, { type: 'MOVE' }>['to']): Action => ({
    type: 'MOVE',
    player,
    from,
    to,
  }),
  draw: (player: PlayerId): Action => ({ type: 'DRAW', player }),
  discard: (player: PlayerId): Action => ({ type: 'DISCARD', player }),
  pass: (player: PlayerId): Action => ({ type: 'PASS', player }),
  call: (player: PlayerId): Action => ({ type: 'CALL_CRAPETTE', player }),
  undo: (player: PlayerId): Action => ({ type: 'UNDO', player }),
  hint: (player: PlayerId): Action => ({ type: 'USE_HINT', player }),
};

export const ids = (cards: readonly Card[]): string[] => cards.map((x) => x.id);
