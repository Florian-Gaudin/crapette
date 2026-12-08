import { ruleError } from './messages';
import { other, top, validateTurnAction } from './rules';
import type {
  Action,
  ApplyResult,
  Card,
  Fault,
  GameEvent,
  GameState,
  Pile,
  PlayerId,
  PlayerState,
  RuleError,
  Source,
  Target,
  TurnAction,
  UndoSnapshot,
} from './types';
import { boardOf } from './view';

// ---------------------------------------------------------------------------
// Aides immuables
// ---------------------------------------------------------------------------

function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  const out = [...items];
  out[index] = value;
  return out;
}

function setPlayer(
  players: GameState['players'],
  p: PlayerId,
  patch: Partial<PlayerState>,
): GameState['players'] {
  const updated = { ...players[p], ...patch };
  return p === 0 ? [updated, players[1]] : [players[0], updated];
}

const withoutTop = (pile: Pile): Pile => pile.slice(0, -1);

/** Succès : le numéro de séquence avance à chaque action appliquée. */
const ok = (state: GameState, events: GameEvent[]): ApplyResult => ({
  ok: true,
  state: { ...state, seq: state.seq + 1 },
  events,
});

const fail = (error: RuleError): ApplyResult => ({ ok: false, error });

const snapshotOf = (s: GameState): UndoSnapshot => ({
  players: s.players,
  house: s.house,
  foundations: s.foundations,
  pendingFault: s.pendingFault,
  progress: s.progress,
});

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------

/**
 * Applique une action et renvoie le nouvel état (l'état reçu n'est jamais modifié),
 * ou une erreur lisible si l'action est refusée.
 */
export function applyAction(state: GameState, action: Action): ApplyResult {
  if (state.status !== 'playing') return fail(ruleError('GAME_OVER'));
  if (action.player !== 0 && action.player !== 1) return fail(ruleError('INVALID_ACTION'));
  switch (action.type) {
    case 'MOVE':
    case 'DRAW':
    case 'DISCARD':
    case 'PASS':
      return turnAction(state, action);
    case 'CALL_CRAPETTE':
      return callCrapette(state, action);
    case 'UNDO':
      return undo(state, action);
    case 'USE_HINT':
      return useHint(state, action);
    default:
      return fail(ruleError('INVALID_ACTION'));
  }
}

// ---------------------------------------------------------------------------
// Actions de jeu
// ---------------------------------------------------------------------------

function turnAction(state: GameState, action: TurnAction): ApplyResult {
  const v = validateTurnAction(boardOf(state), action);
  if (!v.ok) return fail(v.error);

  const p = action.player;
  const events: GameEvent[] = [];
  const fault: Fault | null = v.fault ? { player: p, rule: v.fault, seq: state.seq + 1, endedTurn: false } : null;
  // Toute action de jeu referme la fenêtre d'appel d'une faute précédente.
  let s: GameState = { ...state, pendingFault: null, lastAction: action };

  switch (action.type) {
    case 'MOVE': {
      const moved = doMove(s, p, action.from, action.to, events);
      s = moved.state;
      if (s.status !== 'playing') return ok({ ...s, undoStack: [] }, events);
      return ok(
        {
          ...s,
          pendingFault: fault,
          // Un coup qui révèle une carte cachée ne peut pas être annulé.
          undoStack: moved.revealed ? [] : [...state.undoStack, snapshotOf(state)],
        },
        events,
      );
    }
    case 'DRAW':
      return ok({ ...doDraw(s, p, events), pendingFault: fault, undoStack: [] }, events);
    case 'DISCARD':
    case 'PASS': {
      s = endTurn(s, events);
      if (fault && s.status === 'playing' && s.rules.turnEndFaultPenalty === 'skipNextTurn') {
        s = { ...s, pendingFault: { ...fault, endedTurn: true } };
      }
      return ok(s, events);
    }
  }
}

function takeFrom(s: GameState, p: PlayerId, from: Source): { state: GameState; card: Card; revealed: Card | null } {
  const me = s.players[p];
  switch (from.zone) {
    case 'crapette': {
      const crapette = withoutTop(me.crapette);
      return {
        state: { ...s, players: setPlayer(s.players, p, { crapette }) },
        card: top(me.crapette) as Card,
        revealed: top(crapette),
      };
    }
    case 'drawn':
      return { state: { ...s, players: setPlayer(s.players, p, { drawn: null }) }, card: me.drawn as Card, revealed: null };
    case 'house': {
      const pile = s.house[from.col] ?? [];
      return { state: { ...s, house: replaceAt(s.house, from.col, withoutTop(pile)) }, card: top(pile) as Card, revealed: null };
    }
  }
}

function putOn(s: GameState, p: PlayerId, card: Card, to: Target): GameState {
  const opp = other(p);
  switch (to.zone) {
    case 'foundation':
      return { ...s, foundations: replaceAt(s.foundations, to.index, [...(s.foundations[to.index] ?? []), card]) };
    case 'house':
      return { ...s, house: replaceAt(s.house, to.col, [...(s.house[to.col] ?? []), card]) };
    case 'opponentCrapette':
      return { ...s, players: setPlayer(s.players, opp, { crapette: [...s.players[opp].crapette, card] }) };
    case 'opponentDiscard':
      return { ...s, players: setPlayer(s.players, opp, { discard: [...s.players[opp].discard, card] }) };
  }
}

function hasWon(player: PlayerState): boolean {
  return player.crapette.length === 0 && player.talon.length === 0 && player.discard.length === 0 && player.drawn === null;
}

function doMove(
  state: GameState,
  p: PlayerId,
  from: Source,
  to: Target,
  events: GameEvent[],
): { state: GameState; revealed: boolean } {
  const taken = takeFrom(state, p, from);
  let s = putOn(taken.state, p, taken.card, to);
  events.push({ type: 'MOVED', player: p, card: taken.card, from, to });
  if (taken.revealed) events.push({ type: 'CRAPETTE_REVEALED', player: p, card: taken.revealed });

  // Progrès : carte sur une fondation, ou crapette plus petite que jamais.
  const size = s.players[p].crapette.length;
  const best = s.progress.bestCrapette[p];
  if (to.zone === 'foundation' || size < best) {
    const bestCrapette: readonly [number, number] =
      p === 0 ? [Math.min(size, best), s.progress.bestCrapette[1]] : [s.progress.bestCrapette[0], Math.min(size, best)];
    s = { ...s, progress: { ...s.progress, thisTurn: true, bestCrapette } };
  }

  if (hasWon(s.players[p])) {
    s = { ...s, status: 'won', winner: p, pendingFault: null };
    events.push({ type: 'GAME_WON', winner: p });
  }
  return { state: s, revealed: taken.revealed !== null };
}

function doDraw(s: GameState, p: PlayerId, events: GameEvent[]): GameState {
  const me = s.players[p];
  let talon = me.talon;
  let discard = me.discard;
  if (talon.length === 0) {
    // On retourne la défausse : la première carte défaussée redevient le dessus du talon.
    talon = [...discard].reverse();
    discard = [];
    events.push({ type: 'TALON_RECYCLED', player: p, count: talon.length });
  }
  const card = top(talon) as Card;
  events.push({ type: 'DRAWN', player: p, card });
  return { ...s, players: setPlayer(s.players, p, { talon: withoutTop(talon), discard, drawn: card }) };
}

/** Termine le tour du joueur courant : la carte retournée éventuelle va sur sa défausse. */
function endTurn(state: GameState, events: GameEvent[]): GameState {
  const p = state.current;
  const me = state.players[p];
  let players = state.players;
  if (me.drawn) {
    players = setPlayer(players, p, { drawn: null, discard: [...me.discard, me.drawn] });
    events.push({ type: 'DISCARDED', player: p, card: me.drawn });
  }
  const turnsWithout = state.progress.thisTurn ? 0 : state.progress.turnsWithout + 1;
  const s: GameState = {
    ...state,
    players,
    progress: { ...state.progress, thisTurn: false, turnsWithout },
    undoStack: [],
    callsBlocked: null,
    pendingFault: null,
  };

  if (s.rules.stalemateTurns > 0 && turnsWithout >= s.rules.stalemateTurns) {
    events.push({ type: 'STALEMATE' });
    return { ...s, status: 'stalemate' };
  }

  let next = other(p);
  let turn = s.turn + 1;
  let skipTurn = s.skipTurn;
  if (skipTurn === next) {
    events.push({ type: 'TURN_SKIPPED', player: next });
    skipTurn = null;
    next = p;
    turn += 1;
  }
  events.push({ type: 'TURN_STARTED', player: next, turn });
  return { ...s, current: next, turn, skipTurn };
}

// ---------------------------------------------------------------------------
// « Crapette ! », annulation, indice
// ---------------------------------------------------------------------------

function callCrapette(state: GameState, action: Extract<Action, { type: 'CALL_CRAPETTE' }>): ApplyResult {
  const caller = action.player;
  if (state.rules.assistedMode) return fail(ruleError('CALL_DISABLED'));
  if (state.callsBlocked === caller) return fail(ruleError('CALL_BLOCKED'));

  const fault = state.pendingFault;
  const events: GameEvent[] = [];
  let s: GameState = { ...state, lastAction: action };

  if (fault && fault.player !== caller) {
    events.push({ type: 'CRAPETTE_CALLED', caller, justified: true, rule: fault.rule });
    s = fault.endedTurn
      ? // La faute a terminé le tour : le fautif passera son prochain tour (variante).
        { ...s, pendingFault: null, skipTurn: fault.player }
      : // Le tour du fautif s'arrête immédiatement et la main passe.
        endTurn({ ...s, pendingFault: null }, events);
    return ok(s, events);
  }

  events.push({ type: 'CRAPETTE_CALLED', caller, justified: false, rule: null });
  if (s.rules.unjustifiedCallPenalty === 'blockCallsThisTurn') s = { ...s, callsBlocked: caller };
  return ok(s, events);
}

function undo(state: GameState, action: Extract<Action, { type: 'UNDO' }>): ApplyResult {
  if (!state.rules.allowUndo) return fail(ruleError('UNDO_DISABLED'));
  if (action.player !== state.current) return fail(ruleError('NOT_YOUR_TURN'));
  const snapshot = top(state.undoStack);
  if (!snapshot) return fail(ruleError('NOTHING_TO_UNDO'));
  return ok({ ...state, ...snapshot, undoStack: state.undoStack.slice(0, -1), lastAction: action }, [
    { type: 'UNDONE', player: action.player },
  ]);
}

function useHint(state: GameState, action: Extract<Action, { type: 'USE_HINT' }>): ApplyResult {
  if (!state.rules.allowHints) return fail(ruleError('HINTS_DISABLED'));
  if (action.player !== state.current) return fail(ruleError('NOT_YOUR_TURN'));
  const p = action.player;
  const hintsUsed: readonly [number, number] =
    p === 0 ? [state.hintsUsed[0] + 1, state.hintsUsed[1]] : [state.hintsUsed[0], state.hintsUsed[1] + 1];
  return ok({ ...state, hintsUsed, lastAction: action }, [{ type: 'HINT_USED', player: p }]);
}
