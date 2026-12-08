import type { PlayerId, TurnAction, VisibleBoard } from '../engine';
import type { AiLevel } from './players';

/** Demande envoyée au Web Worker : uniquement des informations visibles. */
export interface AiRequest {
  readonly id: number;
  readonly board: VisibleBoard;
  readonly me: PlayerId;
  readonly level: AiLevel;
  readonly visited: readonly string[];
  readonly seed: number;
}

export type AiResponse =
  | { readonly id: number; readonly action: TurnAction }
  | { readonly id: number; readonly error: string };
