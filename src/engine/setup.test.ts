import { describe, expect, it } from 'vitest';
import { createDeck, TOTAL_CARDS } from './deck';
import { checkInvariants, allCards } from './invariants';
import { mulberry32, shuffle } from './random';
import { PRESETS } from './rules';
import { createGame, createRematch, determineStarter } from './setup';
import { c, ids } from './testkit';

const names = ['Alice', 'Bob'] as const;

describe('jeux de cartes', () => {
  it('un jeu contient 52 cartes distinctes, 13 par enseigne', () => {
    for (const deck of [0, 1] as const) {
      const cards = createDeck(deck);
      expect(cards).toHaveLength(52);
      expect(new Set(ids(cards)).size).toBe(52);
      expect(cards.every((x) => x.deck === deck)).toBe(true);
      for (const suit of ['S', 'H', 'D', 'C']) expect(cards.filter((x) => x.suit === suit)).toHaveLength(13);
    }
  });

  it('les deux jeux sont distincts (dos différents)', () => {
    const all = [...createDeck(0), ...createDeck(1)];
    expect(new Set(ids(all)).size).toBe(TOTAL_CARDS);
  });

  it('le mélange est déterministe et ne perd aucune carte', () => {
    const a = shuffle(createDeck(0), mulberry32(42));
    const b = shuffle(createDeck(0), mulberry32(42));
    const d = shuffle(createDeck(0), mulberry32(43));
    expect(ids(a)).toEqual(ids(b));
    expect(ids(a)).not.toEqual(ids(d));
    expect([...ids(a)].sort()).toEqual([...ids(createDeck(0))].sort());
  });
});

describe('distribution initiale', () => {
  it.each([1, 2, 3, 123456, 0xffffffff])('seed %i : 13 / 4 / 35 par joueur, 104 cartes, aucune en double', (seed) => {
    const s = createGame({ seed, names });
    expect(checkInvariants(s)).toEqual([]);
    expect(allCards(s)).toHaveLength(104);
    for (const p of [0, 1] as const) {
      const pl = s.players[p];
      expect(pl.crapette).toHaveLength(13);
      expect(pl.talon).toHaveLength(35);
      expect(pl.discard).toHaveLength(0);
      expect(pl.drawn).toBeNull();
      expect([...pl.crapette, ...pl.talon].every((x) => x.deck === p)).toBe(true);
      // Les colonnes 0-3 viennent du joueur 0, 4-7 du joueur 1, une carte chacune.
      for (let i = 0; i < 4; i++) {
        const col = s.house[p * 4 + i];
        expect(col).toHaveLength(1);
        expect(col?.[0]?.deck).toBe(p);
      }
    }
    expect(s.foundations.every((f) => f.length === 0)).toBe(true);
    expect(s.turn).toBe(1);
    expect(s.status).toBe('playing');
  });

  it('même seed => même donne ; seed différent => donne différente', () => {
    expect(createGame({ seed: 7, names })).toEqual(createGame({ seed: 7, names }));
    expect(ids(createGame({ seed: 7, names }).players[0].talon)).not.toEqual(
      ids(createGame({ seed: 8, names }).players[0].talon),
    );
  });

  it('enregistre les règles, les noms et le seed', () => {
    const s = createGame({ seed: 5, names, rules: PRESETS.strict });
    expect(s.rules).toBe(PRESETS.strict);
    expect(s.players[0].name).toBe('Alice');
    expect(s.players[1].name).toBe('Bob');
    expect(s.seed).toBe(5);
  });

  it('le premier joueur peut être imposé (revanche)', () => {
    const s = createGame({ seed: 5, names, starter: 1 });
    expect(s.current).toBe(1);
    expect(s.starterReason).toBe('chosen');
  });

  it('le premier joueur est cohérent avec les cartes visibles', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = createGame({ seed, names });
      const [a, b] = [s.players[0].crapette.at(-1)?.rank ?? 0, s.players[1].crapette.at(-1)?.rank ?? 0];
      if (a !== b) {
        expect(s.starterReason).toBe('crapette');
        expect(s.current).toBe(a > b ? 0 : 1);
      }
    }
  });
});

describe('revanche', () => {
  it('le perdant commence, avec les mêmes règles et les mêmes noms', () => {
    const prev = { ...createGame({ seed: 1, names, rules: PRESETS.classique }), status: 'won' as const, winner: 0 as const };
    const next = createRematch(prev, 2);
    expect(next.current).toBe(1);
    expect(next.starterReason).toBe('chosen');
    expect(next.rules).toBe(PRESETS.classique);
    expect(next.players.map((p) => p.name)).toEqual(['Alice', 'Bob']);
    expect(next.seed).toBe(2);
  });

  it('règle standard ou partie nulle : on revient à la règle de départ', () => {
    const prev = { ...createGame({ seed: 1, names }), status: 'stalemate' as const };
    expect(createRematch(prev, 3).starterReason).not.toBe('chosen');
    const std = { ...createGame({ seed: 1, names, rules: { ...PRESETS.debutant, rematchStarter: 'standard' } }), winner: 0 as const };
    expect(createRematch(std, 3).starterReason).not.toBe('chosen');
  });
});

describe('qui commence', () => {
  const rng = () => mulberry32(1);
  it('la crapette la plus forte commence (As faible, Roi fort)', () => {
    expect(determineStarter([c('KH'), c('QS')], [[], []], 'highestCrapette', rng())).toEqual({ starter: 0, reason: 'crapette' });
    expect(determineStarter([c('AH'), c('2S')], [[], []], 'highestCrapette', rng())).toEqual({ starter: 1, reason: 'crapette' });
  });

  it('en cas d’égalité, on compare les cartes de maison dans l’ordre', () => {
    const houses = [
      [c('5H'), c('9C'), c('2D'), c('2S')],
      [c('5D'), c('JC'), c('KD'), c('KS')],
    ] as const;
    expect(determineStarter([c('7H'), c('7S')], houses, 'highestCrapette', rng())).toEqual({ starter: 1, reason: 'house' });
  });

  it('égalité complète : tirage au sort déterministe', () => {
    const house = [c('5H'), c('9C'), c('2D'), c('2S')];
    const r1 = determineStarter([c('7H'), c('7S')], [house, house], 'highestCrapette', mulberry32(9));
    const r2 = determineStarter([c('7H'), c('7S')], [house, house], 'highestCrapette', mulberry32(9));
    expect(r1.reason).toBe('random');
    expect(r1).toEqual(r2);
  });

  it('variante : premier joueur tiré au sort', () => {
    expect(determineStarter([c('KH'), c('2S')], [[], []], 'random', rng()).reason).toBe('random');
  });
});
