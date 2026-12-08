/**
 * Historique des parties terminées, conservé en local sur l'appareil (sans expiration).
 * La logique (ajout, statistiques) est pure et testée ; seules loadHistory/saveHistory touchent au stockage.
 */
import type { PlayerId } from '../engine';
import { load, remove, save } from './persist';

export type HistoryMode = 'local' | 'online' | 'ai';
/** Du point de vue du joueur de cet appareil ; « local » quand les deux joueurs partagent l'écran. */
export type HistoryResult = 'win' | 'loss' | 'draw' | 'local';

export interface HistoryEntry {
  /** Identifiant de la donne : une même partie n'est jamais enregistrée deux fois. */
  readonly id: string;
  readonly endedAt: number;
  /** Durée en millisecondes (inconnue si la partie a commencé sur un autre appareil ou avant la mise à jour). */
  readonly durationMs: number | null;
  readonly mode: HistoryMode;
  readonly players: readonly [string, string];
  /** Joueur de cet appareil (null en partie locale). */
  readonly me: PlayerId | null;
  readonly winner: PlayerId | null;
  readonly result: HistoryResult;
  readonly turns: number;
  /** Cartes restantes (crapette + talon + défausse) de chaque joueur à la fin. */
  readonly remaining: readonly [number, number];
}

export const MAX_HISTORY = 200;

/** Ajoute une partie en tête (la plus récente d'abord), sans doublon, en gardant les 200 dernières. */
export function addEntry(list: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  if (list.some((e) => e.id === entry.id)) return [...list];
  return [entry, ...list].slice(0, MAX_HISTORY);
}

export function resultFor(me: PlayerId | null, winner: PlayerId | null): HistoryResult {
  if (me === null) return 'local';
  if (winner === null) return 'draw';
  return winner === me ? 'win' : 'loss';
}

export interface HistoryStats {
  readonly total: number;
  /** Parties jouées depuis cet appareil contre quelqu'un d'autre (en ligne ou contre l'ordinateur). */
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  /** Pourcentage de victoires parmi les parties gagnées ou perdues (null si aucune). */
  readonly winRate: number | null;
  readonly byMode: Readonly<Record<HistoryMode, number>>;
  /** Durée moyenne des parties dont la durée est connue. */
  readonly averageDurationMs: number | null;
  /** Série de victoires en cours (parties en ligne ou contre l'ordinateur). */
  readonly streak: number;
}

export function summarize(list: readonly HistoryEntry[]): HistoryStats {
  const count = (r: HistoryResult) => list.filter((e) => e.result === r).length;
  const wins = count('win');
  const losses = count('loss');
  const durations = list.map((e) => e.durationMs).filter((d): d is number => d !== null && d > 0);
  let streak = 0;
  for (const e of list) {
    if (e.result === 'local' || e.result === 'draw') continue;
    if (e.result !== 'win') break;
    streak++;
  }
  return {
    total: list.length,
    wins,
    losses,
    draws: count('draw'),
    winRate: wins + losses > 0 ? Math.round((100 * wins) / (wins + losses)) : null,
    byMode: {
      local: list.filter((e) => e.mode === 'local').length,
      online: list.filter((e) => e.mode === 'online').length,
      ai: list.filter((e) => e.mode === 'ai').length,
    },
    averageDurationMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    streak,
  };
}

// ---------------------------------------------------------------------------
// Stockage
// ---------------------------------------------------------------------------

const KEY = 'history';
const STARTS_KEY = 'history-starts';

const isEntryList = (d: unknown): d is HistoryEntry[] =>
  Array.isArray(d) && d.every((e) => typeof e === 'object' && e !== null && typeof (e as HistoryEntry).id === 'string');
const isStarts = (d: unknown): d is Record<string, number> => typeof d === 'object' && d !== null && !Array.isArray(d);

export const loadHistory = (): HistoryEntry[] => load(KEY, isEntryList) ?? [];
export const clearHistory = (): void => remove(KEY);

export function recordGame(entry: HistoryEntry): void {
  save(KEY, addEntry(loadHistory(), entry), null);
}

/** Mémorise le début d'une donne (pour calculer sa durée), si ce n'est pas déjà fait. */
export function markStart(id: string, now = Date.now()): void {
  const starts = load(STARTS_KEY, isStarts) ?? {};
  if (starts[id] !== undefined) return;
  // On ne garde que les 30 débuts les plus récents.
  const kept = Object.entries(starts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 29);
  save(STARTS_KEY, Object.fromEntries([...kept, [id, now]]));
}

/** Début mémorisé d'une donne, puis oubli. */
export function takeStart(id: string): number | null {
  const starts = load(STARTS_KEY, isStarts) ?? {};
  const start = starts[id];
  if (start === undefined) return null;
  delete starts[id];
  save(STARTS_KEY, starts);
  return start;
}
