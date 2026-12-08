import { describe, expect, it } from 'vitest';
import { ALL_SOURCES, ALL_TARGETS } from '../../engine';
import { isPileId, parsePileId, pileOfSource, pileOfTarget, sourceOf, targetOf } from './pileIds';

describe('identifiants de piles', () => {
  it('reconnaît les identifiants valides', () => {
    expect(isPileId('house-7')).toBe(true);
    expect(isPileId('crapette-1')).toBe(true);
    expect(isPileId('crapette-2')).toBe(false);
    expect(isPileId('house-8')).toBe(false);
    expect(parsePileId('pot-0')).toBeNull();
  });

  it('aller-retour source <-> pile pour chaque joueur', () => {
    for (const actor of [0, 1] as const) {
      for (const source of ALL_SOURCES) expect(sourceOf(pileOfSource(source, actor), actor)).toEqual(source);
      for (const target of ALL_TARGETS) expect(targetOf(pileOfTarget(target, actor), actor)).toEqual(target);
    }
  });

  it('les piles adverses sont des destinations, pas des sources', () => {
    expect(sourceOf('crapette-1', 0)).toBeNull();
    expect(targetOf('crapette-1', 0)).toEqual({ zone: 'opponentCrapette' });
    expect(targetOf('crapette-0', 0)).toBeNull();
    expect(targetOf('discard-0', 0)).toBeNull();
    expect(sourceOf('discard-0', 0)).toBeNull();
    expect(pileOfTarget({ zone: 'opponentDiscard' }, 1)).toBe('discard-0');
  });
});
