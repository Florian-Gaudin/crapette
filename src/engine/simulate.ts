/**
 * Joueur aléatoire, utilisé par les tests pour faire tourner des milliers de parties
 * et vérifier les invariants du moteur. Pur et déterministe (seed).
 */
import { listTurnActions } from './moves';
import { mulberry32, randomInt, type Rng } from './random';
import { applyAction } from './reducer';
import { other } from './rules';
import { createGame } from './setup';
import type { Action, GameState, RulesConfig, TurnAction } from './types';
import { boardOf } from './view';

export interface SimulationOptions {
  readonly seed: number;
  readonly rules: RulesConfig;
  /** Nombre maximal d'actions avant d'abandonner. */
  readonly maxActions?: number;
  /** Appelé après chaque action appliquée. */
  readonly onStep?: (state: GameState, action: Action) => void;
}

export interface SimulationResult {
  readonly state: GameState;
  readonly actions: number;
}

const pick = <T>(rng: Rng, items: readonly T[]): T => items[randomInt(rng, items.length)] as T;

function chooseTurnAction(rng: Rng, options: readonly TurnAction[], tired: boolean): TurnAction {
  if (!tired) return pick(rng, options);
  // Après de nombreux coups dans le tour, on force la progression pour finir le tour.
  const toFoundation = options.filter((a) => a.type === 'MOVE' && a.to.zone === 'foundation');
  const fromCrapette = options.filter((a) => a.type === 'MOVE' && a.from.zone === 'crapette');
  const ending = options.filter((a) => a.type !== 'MOVE');
  const preferred = [toFoundation, fromCrapette, ending].find((list) => list.length > 0) ?? options;
  return pick(rng, preferred);
}

export function simulateRandomGame(options: SimulationOptions): SimulationResult {
  const rng = mulberry32(options.seed ^ 0x9e3779b9);
  const maxActions = options.maxActions ?? 200_000;
  let state = createGame({ seed: options.seed, names: ['A', 'B'], rules: options.rules });
  let actions = 0;
  let movesThisTurn = 0;
  let turn = state.turn;

  const apply = (action: Action): boolean => {
    const r = applyAction(state, action);
    if (!r.ok) return false;
    state = r.state;
    actions++;
    options.onStep?.(state, action);
    return true;
  };

  while (state.status === 'playing' && actions < maxActions) {
    const p = state.current;
    const rules = state.rules;

    // L'adversaire crie parfois « Crapette ! », à tort ou à raison.
    if (!rules.assistedMode && rng() < 0.05) apply({ type: 'CALL_CRAPETTE', player: other(p) });
    if (state.status !== 'playing' || state.current !== p) continue;

    if (rules.allowUndo && rng() < 0.03) apply({ type: 'UNDO', player: p });

    // Hors mode assisté, on commet parfois une faute.
    const respectPriorities = rules.assistedMode || rng() > 0.1;
    const list = listTurnActions(boardOf(state), p, { respectPriorities });
    if (list.length === 0) throw new Error(`Aucun coup possible (seed ${options.seed}, seq ${state.seq})`);
    const action = chooseTurnAction(rng, list, movesThisTurn > 15);
    if (!apply(action)) throw new Error(`Coup listé mais refusé (seed ${options.seed}) : ${JSON.stringify(action)}`);

    if (state.turn !== turn) {
      turn = state.turn;
      movesThisTurn = 0;
    } else {
      movesThisTurn++;
    }
  }
  return { state, actions };
}
