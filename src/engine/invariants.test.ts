import { describe, expect, it } from 'vitest';
import { checkInvariants } from './invariants';
import { PRESETS } from './rules';
import { simulateRandomGame } from './simulate';

/**
 * Parties complètes jouées au hasard : à chaque action, le total des cartes reste 104,
 * aucune carte n'est dupliquée, et toute partie finit (victoire ou nulle par blocage).
 */
describe('invariants sur des parties complètes', () => {
  const cases = [
    ['Débutant (assisté)', PRESETS.debutant],
    ['Classique (« Crapette ! » + fautes)', PRESETS.classique],
    ['Strict', PRESETS.strict],
    ['Variantes', { ...PRESETS.classique, unjustifiedCallPenalty: 'blockCallsThisTurn', turnEndFaultPenalty: 'skipNextTurn', crapetteBeforeTalon: false, allowLoadOpponent: false }],
  ] as const;

  it.each(cases)('%s', (_name, rules) => {
    const outcomes = { won: 0, stalemate: 0 };
    for (let seed = 1; seed <= 15; seed++) {
      const { state } = simulateRandomGame({
        seed,
        rules,
        onStep: (s) => {
          const problems = checkInvariants(s);
          if (problems.length > 0) throw new Error(`seed ${seed}, seq ${s.seq} : ${problems.join(', ')}`);
        },
      });
      expect(state.status, `seed ${seed} : la partie doit se terminer`).not.toBe('playing');
      if (state.status === 'won') outcomes.won++;
      else outcomes.stalemate++;
    }
    expect(outcomes.won + outcomes.stalemate).toBe(15);
  });
});
