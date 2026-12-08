import { describe, expect, it } from 'vitest';
import { applyAction, boardOf, createGame, isLegalMove, PRESETS } from '../../engine';
import { A, act, build } from '../../engine/testkit';
import { coach } from './coach';
import { TUTORIAL_SEED } from './seed';

describe('conseils du tutoriel', () => {
  it('commence par les fondations', () => {
    const s = build({ house: [['AS'], ['10H'], ['9S']] });
    const step = coach(s);
    expect(step?.to).toMatch(/^foundation-/);
    expect(step?.from).toBe('house-0');
    expect(step?.text).toContain('As');
  });

  it('puis la crapette', () => {
    const s = build({ p0: { crapette: ['8C', '9S'] }, house: [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']] });
    const step = coach(s);
    expect(step?.from).toBe('crapette-0');
    expect(step?.to).toBe('house-0');
  });

  it('puis retourner le talon, puis défausser', () => {
    let s = build({ house: [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']], p0: { talon: ['KS'] } });
    expect(coach(s)?.action.type).toBe('DRAW');
    s = act(s, A.draw(0));
    expect(coach(s)?.action.type).toBe('DISCARD');
  });

  it('suivre les conseils permet de jouer toute la donne du tutoriel sans coup refusé', () => {
    let s = createGame({ seed: TUTORIAL_SEED, names: ['Toi', 'Ton adversaire'], rules: PRESETS.debutant, starter: 0 });
    for (let i = 0; i < 3000 && s.status === 'playing'; i++) {
      const step = coach(s);
      expect(step).not.toBeNull();
      if (!step) break;
      expect(isLegalMove(boardOf(s), step.action)).toBe(true);
      const r = applyAction(s, step.action);
      expect(r.ok).toBe(true);
      if (r.ok) s = r.state;
    }
    expect(s.status).not.toBe('playing');
  });

  it('la donne du tutoriel commence par un As à poser, puis une crapette à jouer', () => {
    const s = createGame({ seed: TUTORIAL_SEED, names: ['Toi', 'Ton adversaire'], rules: PRESETS.debutant, starter: 0 });
    const first = coach(s);
    expect(first?.to).toMatch(/^foundation-/);
    const after = act(s, first!.action);
    expect(coach(after)?.from).toBe('crapette-0');
  });
});
