import type { GameState } from '../engine';
import type { AiLevel } from '../ai/players';
import { isGameState } from './games';
import { load, remove, save } from './persist';

/** Partie contre l'ordinateur sauvegardée (reprise après rechargement). */
export interface AiRecord {
  readonly v: 1;
  readonly level: AiLevel;
  readonly game: GameState;
}

const KEY = 'ai-game';

const isAiRecord = (data: unknown): data is AiRecord => {
  if (typeof data !== 'object' || data === null) return false;
  const r = data as Partial<AiRecord>;
  return r.v === 1 && (r.level === 'facile' || r.level === 'moyen' || r.level === 'difficile') && isGameState(r.game);
};

export const loadAiGame = (): AiRecord | null => load(KEY, isAiRecord);
export const saveAiGame = (record: AiRecord): void => save(KEY, record);
export const clearAiGame = (): void => remove(KEY);
