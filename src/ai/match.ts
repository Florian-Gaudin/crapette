/**
 * Partie complète IA contre IA (sans interface, synchrone). Chaque IA ne reçoit que sa vue.
 * Sert aux tests (légalité des coups, fin des parties) et à régler les niveaux.
 */
import { applyAction, createGame, mulberry32, type GameState, type PlayerId, type RulesConfig, type TurnAction } from '../engine';
import { viewFor } from '../engine/view';
import { faultToCall } from './crapette';
import { chooseAction, type AiLevel } from './players';
import { signature } from './sim';

export interface MatchOptions {
  readonly seed: number;
  readonly levels: readonly [AiLevel, AiLevel];
  readonly rules?: RulesConfig;
  readonly maxActions?: number;
  /** Appelé avant chaque action choisie par une IA (pour vérifier sa légalité). */
  readonly onChoice?: (state: GameState, player: PlayerId, action: TurnAction) => void;
}

export interface MatchResult {
  readonly state: GameState;
  readonly actions: number;
  readonly calls: number;
}

export function playMatch(o: MatchOptions): MatchResult {
  const rng = mulberry32(o.seed ^ 0x5bd1e995);
  let state = createGame({ seed: o.seed, names: ['IA 1', 'IA 2'], ...(o.rules ? { rules: o.rules } : {}) });
  const max = o.maxActions ?? 50_000;
  let actions = 0;
  let calls = 0;
  let turn = state.turn;
  let visited = new Set<string>();

  while (state.status === 'playing' && actions < max) {
    const p = state.current;
    if (state.turn !== turn) {
      turn = state.turn;
      visited = new Set();
    }
    const view = viewFor(state, p);
    visited.add(signature(view));
    const action = chooseAction(view, p, o.levels[p], { rng, visited });
    o.onChoice?.(state, p, action);
    const before = state;
    const r = applyAction(state, action);
    if (!r.ok) throw new Error(`L'IA a proposé un coup refusé (${r.error.code}) : ${JSON.stringify(action)}`);
    state = r.state;
    actions++;

    // L'adversaire surveille les fautes (les IA n'en commettent pas, mais le mécanisme est exercé).
    const watcher: PlayerId = p === 0 ? 1 : 0;
    if (state.status === 'playing' && faultToCall(viewFor(before, watcher), viewFor(state, watcher), watcher)) {
      const c = applyAction(state, { type: 'CALL_CRAPETTE', player: watcher });
      if (c.ok) {
        state = c.state;
        calls++;
      }
    }
  }
  return { state, actions, calls };
}
