import { createDeck } from './deck';
import { mulberry32, randomInt, shuffle, type Rng } from './random';
import { DEFAULT_RULES, top } from './rules';
import type { Card, GameState, Pile, PlayerId, PlayerState, RulesConfig, StarterReason } from './types';

export const CRAPETTE_SIZE = 13;
export const HOUSE_PER_PLAYER = 4;
export const TALON_SIZE = 52 - CRAPETTE_SIZE - HOUSE_PER_PLAYER; // 35

export interface NewGameOptions {
  /** Seed de la donne (entier 32 bits). */
  readonly seed: number;
  readonly names: readonly [string, string];
  readonly rules?: RulesConfig;
  /** Impose le premier joueur (ex. le perdant de la partie précédente). */
  readonly starter?: PlayerId;
}

interface Dealt {
  readonly player: PlayerState;
  readonly house: readonly Card[];
}

function deal(cards: readonly Card[], name: string): Dealt {
  const crapette = cards.slice(0, CRAPETTE_SIZE);
  const house = cards.slice(CRAPETTE_SIZE, CRAPETTE_SIZE + HOUSE_PER_PLAYER);
  const talon = cards.slice(CRAPETTE_SIZE + HOUSE_PER_PLAYER);
  return { player: { name, crapette, talon, drawn: null, discard: [] }, house };
}

/**
 * Qui commence : la carte visible de crapette la plus forte (As faible, Roi fort) ;
 * en cas d'égalité, on compare les cartes de maison dans l'ordre de distribution ; sinon tirage au sort.
 */
export function determineStarter(
  crapetteTops: readonly [Card, Card],
  houses: readonly [Pile, Pile],
  mode: RulesConfig['firstPlayer'],
  rng: Rng,
): { starter: PlayerId; reason: StarterReason } {
  const random = (): { starter: PlayerId; reason: StarterReason } => ({
    starter: randomInt(rng, 2) === 0 ? 0 : 1,
    reason: 'random',
  });
  if (mode === 'random') return random();

  const diff = crapetteTops[0].rank - crapetteTops[1].rank;
  if (diff !== 0) return { starter: diff > 0 ? 0 : 1, reason: 'crapette' };

  const n = Math.min(houses[0].length, houses[1].length);
  for (let i = 0; i < n; i++) {
    const d = (houses[0][i]?.rank ?? 0) - (houses[1][i]?.rank ?? 0);
    if (d !== 0) return { starter: d > 0 ? 0 : 1, reason: 'house' };
  }
  return random();
}

/**
 * Nouvelle donne après une partie : mêmes joueurs, mêmes règles.
 * Le perdant commence si les règles le prévoient (et s'il y a un perdant).
 */
export function createRematch(previous: GameState, seed: number): GameState {
  const names = [previous.players[0].name, previous.players[1].name] as const;
  const loser: PlayerId | null = previous.winner === null ? null : previous.winner === 0 ? 1 : 0;
  const base = { seed, names, rules: previous.rules };
  return previous.rules.rematchStarter === 'loser' && loser !== null
    ? createGame({ ...base, starter: loser })
    : createGame(base);
}

/** Crée une nouvelle partie, entièrement déterminée par le seed (et le premier joueur imposé). */
export function createGame(options: NewGameOptions): GameState {
  const rules = options.rules ?? DEFAULT_RULES;
  const rng = mulberry32(options.seed);
  const a = deal(shuffle(createDeck(0), rng), options.names[0]);
  const b = deal(shuffle(createDeck(1), rng), options.names[1]);

  const tops = [top(a.player.crapette), top(b.player.crapette)] as const;
  const { starter, reason } =
    options.starter !== undefined
      ? { starter: options.starter, reason: 'chosen' as const }
      : determineStarter([tops[0] as Card, tops[1] as Card], [a.house, b.house], rules.firstPlayer, rng);

  return {
    schema: 1,
    seed: options.seed >>> 0,
    rules,
    players: [a.player, b.player],
    house: [...a.house, ...b.house].map((card) => [card]),
    foundations: Array.from({ length: 8 }, () => []),
    current: starter,
    starter,
    starterReason: reason,
    turn: 1,
    seq: 0,
    status: 'playing',
    winner: null,
    pendingFault: null,
    callsBlocked: null,
    skipTurn: null,
    undoStack: [],
    hintsUsed: [0, 0],
    progress: { thisTurn: false, turnsWithout: 0, bestCrapette: [CRAPETTE_SIZE, CRAPETTE_SIZE] },
    lastAction: null,
  };
}
