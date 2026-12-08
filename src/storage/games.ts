import type { GameState } from '../engine';
import { load, remove, save } from './persist';

const LOCAL_GAME_KEY = 'local-game';
const LOCAL_NAMES_KEY = 'local-names';

/** Vérification minimale de la forme d'un état sauvegardé. */
export function isGameState(data: unknown): data is GameState {
  if (typeof data !== 'object' || data === null) return false;
  const s = data as Partial<GameState>;
  return (
    s.schema === 1 &&
    Array.isArray(s.players) &&
    s.players.length === 2 &&
    Array.isArray(s.house) &&
    s.house.length === 8 &&
    Array.isArray(s.foundations) &&
    s.foundations.length === 8 &&
    typeof s.seq === 'number' &&
    typeof s.rules === 'object'
  );
}

const isNames = (data: unknown): data is [string, string] =>
  Array.isArray(data) && data.length === 2 && data.every((n) => typeof n === 'string');

export const loadLocalGame = (): GameState | null => load(LOCAL_GAME_KEY, isGameState);
export const saveLocalGame = (state: GameState): void => save(LOCAL_GAME_KEY, state);
export const clearLocalGame = (): void => remove(LOCAL_GAME_KEY);

export const loadLocalNames = (): [string, string] | null => load(LOCAL_NAMES_KEY, isNames);
export const saveLocalNames = (names: readonly [string, string]): void => save(LOCAL_NAMES_KEY, names, null);
