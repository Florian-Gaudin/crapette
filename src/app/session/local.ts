import { useCallback, useMemo, useRef, useState } from 'react';
import { applyAction, createRematch, viewFor, type Action, type GameEvent, type GameState, type PlayerId, type RuleError } from '../../engine';
import { saveLocalGame } from '../../storage/games';
import { randomSeed } from '../seed';
import type { GameSession } from './types';

interface LocalState {
  readonly game: GameState;
  readonly events: { readonly list: readonly GameEvent[]; readonly nonce: number };
  readonly rejection: { readonly error: RuleError; readonly nonce: number } | null;
}

export interface LocalOptions {
  /** true (défaut) : sauvegarde de la partie locale ; false : rien ; fonction : sauvegarde personnalisée. */
  readonly persist?: boolean | ((game: GameState) => void);
  /** Joueurs humains sur cet écran (défaut : les deux). Le premier est placé en bas. */
  readonly humans?: readonly PlayerId[];
}

export interface LocalSession extends GameSession {
  readonly game: GameState;
  /** Applique une action quel que soit le joueur (utilisé par l'IA). Renvoie le nouvel état ou null. */
  readonly apply: (action: Action) => GameState | null;
}

const BOTH: readonly PlayerId[] = [0, 1];

/**
 * Partie sur cet écran, sans réseau : deux joueurs humains (partie locale) ou un humain contre l'IA.
 * L'état est sauvegardé après chaque action pour pouvoir reprendre la partie.
 */
export function useLocalSession(initial: GameState, options: LocalOptions = {}): LocalSession {
  const { persist = true, humans = BOTH } = options;
  const [state, setState] = useState<LocalState>({ game: initial, events: { list: [], nonce: 0 }, rejection: null });
  // L'état courant est aussi gardé dans une ref : les actions s'enchaînent de façon synchrone.
  const gameRef = useRef(initial);
  const nonce = useRef(0);
  const save = useCallback(
    (game: GameState) => {
      if (persist === true) saveLocalGame(game);
      else if (typeof persist === 'function') persist(game);
    },
    [persist],
  );

  const apply = useCallback(
    (action: Action): GameState | null => {
      const r = applyAction(gameRef.current, action);
      const n = ++nonce.current;
      if (!r.ok) {
        setState((prev) => ({ ...prev, rejection: { error: r.error, nonce: n } }));
        return null;
      }
      gameRef.current = r.state;
      save(r.state);
      setState({ game: r.state, events: { list: r.events, nonce: n }, rejection: null });
      return r.state;
    },
    [save],
  );

  const send = useCallback((action: Action) => void apply(action), [apply]);

  const rematch = useCallback(() => {
    const game = createRematch(gameRef.current, randomSeed());
    gameRef.current = game;
    save(game);
    setState({ game, events: { list: [], nonce: ++nonce.current }, rejection: null });
  }, [save]);

  const { game } = state;
  const bottom = humans[0] ?? 0;
  const view = useMemo(() => viewFor(game, bottom), [game, bottom]);
  const isHuman = humans.includes(game.current);
  return {
    mode: humans.length === 2 ? 'local' : 'ai',
    game,
    view,
    actor: game.status === 'playing' && isHuman ? game.current : null,
    callers: humans,
    canUndo: isHuman && game.status === 'playing' && game.rules.allowUndo && game.undoStack.length > 0,
    rejection: state.rejection,
    events: state.events,
    send,
    apply,
    rematch,
    ...(humans.length === 1 ? { addressAsYou: bottom } : {}),
  };
}
