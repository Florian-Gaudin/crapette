import { describe, expect, it } from 'vitest';
import { addEntry, MAX_HISTORY, resultFor, summarize, type HistoryEntry } from './history';

const entry = (id: string, patch: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  endedAt: 0,
  durationMs: 60_000,
  mode: 'ai',
  players: ['Florian', 'Ordinateur (moyen)'],
  me: 0,
  winner: 0,
  result: 'win',
  turns: 30,
  remaining: [0, 20],
  ...patch,
});

describe('historique des parties', () => {
  it('ajoute en tête, sans doublon, et garde les 200 dernières', () => {
    let list = addEntry([], entry('a'));
    list = addEntry(list, entry('b'));
    expect(list.map((e) => e.id)).toEqual(['b', 'a']);
    expect(addEntry(list, entry('a')).map((e) => e.id)).toEqual(['b', 'a']);
    for (let i = 0; i < MAX_HISTORY + 10; i++) list = addEntry(list, entry(`x${i}`));
    expect(list).toHaveLength(MAX_HISTORY);
    expect(list[0]?.id).toBe(`x${MAX_HISTORY + 9}`);
  });

  it('résultat du point de vue du joueur de l’appareil', () => {
    expect(resultFor(0, 0)).toBe('win');
    expect(resultFor(1, 0)).toBe('loss');
    expect(resultFor(0, null)).toBe('draw');
    expect(resultFor(null, 1)).toBe('local');
  });

  it('statistiques : victoires, taux, série en cours, durée moyenne', () => {
    const list = [
      entry('5', { result: 'win' }),
      entry('4', { result: 'local', mode: 'local', me: null, durationMs: null }),
      entry('3', { result: 'win', mode: 'online', durationMs: 120_000 }),
      entry('2', { result: 'loss' }),
      entry('1', { result: 'draw', winner: null }),
    ];
    const s = summarize(list);
    expect(s).toMatchObject({ total: 5, wins: 2, losses: 1, draws: 1, winRate: 67, streak: 2 });
    expect(s.byMode).toEqual({ local: 1, online: 1, ai: 3 });
    expect(s.averageDurationMs).toBe(75_000);
    expect(summarize([]).winRate).toBeNull();
  });
});
