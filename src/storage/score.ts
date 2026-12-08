import { useEffect, useState } from 'react';
import type { GameState } from '../engine';
import { load, save } from './persist';

/**
 * Score de la soirée hors ligne (partie locale, contre l'ordinateur) : victoires cumulées,
 * conservées 7 jours en local. Chaque donne (identifiée par son seed) n'est comptée qu'une fois.
 */
interface ScoreRecord {
  readonly score: readonly [number, number];
  readonly counted: readonly number[];
}

const isScoreRecord = (d: unknown): d is ScoreRecord =>
  typeof d === 'object' && d !== null && Array.isArray((d as ScoreRecord).score) && Array.isArray((d as ScoreRecord).counted);

export function useSessionScore(key: string, game: GameState): readonly [number, number] {
  const [score, setScore] = useState<readonly [number, number]>(() => load(key, isScoreRecord)?.score ?? [0, 0]);

  useEffect(() => {
    if (game.status !== 'won' || game.winner === null) return;
    const rec = load(key, isScoreRecord) ?? { score: [0, 0] as const, counted: [] };
    if (rec.counted.includes(game.seed)) return;
    const next: readonly [number, number] = game.winner === 0 ? [rec.score[0] + 1, rec.score[1]] : [rec.score[0], rec.score[1] + 1];
    // On ne garde que les derniers seeds comptés.
    save(key, { score: next, counted: [...rec.counted, game.seed].slice(-50) });
    setScore(next);
  }, [key, game.status, game.winner, game.seed]);

  return score;
}

export const scoreKey = (mode: 'local' | 'ai', names: readonly [string, string]): string => `score:${mode}:${names[0]}|${names[1]}`;
