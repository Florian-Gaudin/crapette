import { createContext, useContext, type KeyboardEvent } from 'react';
import type { PileId } from './pileIds';

/** État d'interaction partagé par toutes les piles du plateau. */
export interface BoardContextValue {
  readonly selected: PileId | null;
  readonly targets: ReadonlySet<PileId>;
  readonly hover: PileId | null;
  readonly dragging: PileId | null;
  readonly shake: { readonly pile: PileId; readonly nonce: number } | null;
  /** Coup mis en valeur (tutoriel, indice) : source et destination. */
  readonly guide: BoardGuide | null;
  readonly onPileKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
}

export interface BoardGuide {
  readonly from: PileId | null;
  readonly to: PileId | null;
}

export const BoardContext = createContext<BoardContextValue>({
  selected: null,
  targets: new Set(),
  hover: null,
  dragging: null,
  shake: null,
  guide: null,
  onPileKeyDown: () => {},
});

export const useBoardContext = (): BoardContextValue => useContext(BoardContext);
