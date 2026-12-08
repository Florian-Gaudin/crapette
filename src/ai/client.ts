/**
 * Accès à l'IA depuis l'interface : la demande part dans un Web Worker et revient en promesse.
 * Si les workers ne sont pas disponibles, le calcul se fait sur place (repli).
 */
import { mulberry32, type PlayerId, type TurnAction, type VisibleBoard } from '../engine';
import { chooseAction, type AiLevel } from './players';
import type { AiRequest, AiResponse } from './protocol';

export class AiClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, { resolve: (a: TurnAction) => void; reject: (e: Error) => void }>();

  constructor() {
    try {
      this.worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<AiResponse>) => {
        const entry = this.pending.get(e.data.id);
        if (!entry) return;
        this.pending.delete(e.data.id);
        if ('action' in e.data) entry.resolve(e.data.action);
        else entry.reject(new Error(e.data.error));
      };
    } catch {
      this.worker = null;
    }
  }

  choose(board: VisibleBoard, me: PlayerId, level: AiLevel, visited: readonly string[], seed: number): Promise<TurnAction> {
    if (!this.worker) {
      return Promise.resolve(chooseAction(board, me, level, { rng: mulberry32(seed), visited: new Set(visited) }));
    }
    const id = this.nextId++;
    const request: AiRequest = { id, board, me, level, visited, seed };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker?.postMessage(request);
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const p of this.pending.values()) p.reject(new Error('IA arrêtée'));
    this.pending.clear();
  }
}
