/**
 * Web Worker de l'IA : la réflexion (surtout au niveau difficile) ne bloque jamais l'interface.
 */
import { mulberry32 } from '../engine';
import { chooseAction } from './players';
import type { AiRequest, AiResponse } from './protocol';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<AiRequest>) => void) | null;
  postMessage(message: AiResponse): void;
};

scope.onmessage = (e) => {
  const { id, board, me, level, visited, seed } = e.data;
  try {
    const action = chooseAction(board, me, level, { rng: mulberry32(seed), visited: new Set(visited) });
    scope.postMessage({ id, action });
  } catch (err) {
    scope.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
