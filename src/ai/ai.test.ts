import { describe, expect, it } from 'vitest';
import { applyAction, boardOf, checkInvariants, createGame, isLegalMove, PRESETS, viewFor, type PlayerView } from '../engine';
import { signature } from './sim';
import { A, act, build } from '../engine/testkit';
import { faultToCall } from './crapette';
import { hintFor } from './hint';
import { playMatch } from './match';
import { chooseAction, type AiLevel } from './players';

const LEVELS: AiLevel[] = ['facile', 'moyen', 'difficile'];

describe('IA contre IA', () => {
  it('100 parties (tous niveaux) : aucun coup illégal, et chaque partie se termine', () => {
    const outcomes = { won: 0, stalemate: 0 };
    for (let seed = 1; seed <= 100; seed++) {
      const levels = [LEVELS[seed % 3], LEVELS[(seed + 1) % 3]] as [AiLevel, AiLevel];
      const rules = seed % 2 === 0 ? PRESETS.debutant : PRESETS.classique;
      const { state } = playMatch({
        seed,
        levels,
        rules,
        onChoice: (s, p, action) => {
          // Toujours légal ET conforme aux priorités (l'IA ne commet pas de faute).
          if (!isLegalMove(viewFor(s, p), action)) throw new Error(`seed ${seed} : coup illégal ${JSON.stringify(action)}`);
        },
      });
      expect(checkInvariants(state)).toEqual([]);
      expect(state.status, `seed ${seed}`).not.toBe('playing');
      outcomes[state.status === 'won' ? 'won' : 'stalemate']++;
    }
    // La grande majorité des parties doit aller jusqu'à la victoire.
    expect(outcomes.won).toBeGreaterThan(80);
  }, 120_000);

  it('le niveau difficile bat le niveau facile la plupart du temps', () => {
    let hardWins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      // On alterne les places pour ne pas favoriser un joueur.
      const hardFirst = seed % 2 === 0;
      const { state } = playMatch({ seed, levels: hardFirst ? ['difficile', 'facile'] : ['facile', 'difficile'] });
      if (state.winner === (hardFirst ? 0 : 1)) hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(16);
  }, 120_000);
});

describe('l’IA ne triche pas', () => {
  it('elle ne reçoit que la vue (aucune carte cachée) et choisit pareil quelles que soient les cartes cachées', () => {
    const base = build({
      p1: { crapette: ['3C', '9S'], talon: ['KS', 'QS', 'JS'] },
      house: [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']],
      current: 1,
    });
    // Mêmes cartes visibles, cartes cachées différentes.
    const other = { ...base, players: [base.players[0], { ...base.players[1], talon: [base.players[1].talon[2]!, base.players[1].talon[0]!, base.players[1].talon[1]!], crapette: [base.players[1].crapette[0]!, base.players[1].crapette[1]!] }] as const };
    for (const level of LEVELS) {
      const a = chooseAction(viewFor(base, 1), 1, level, { rng: () => 0.3 });
      const b = chooseAction(viewFor(other, 1), 1, level, { rng: () => 0.3 });
      expect(a).toEqual(b);
    }
  });
});

describe('« Crapette ! » par l’IA', () => {
  const rules = { assistedMode: false } as const;
  const before = build({ house: [['AS'], ['10H'], ['9S']], rules });
  const after = act(before, A.move(0, { zone: 'house', col: 2 }, { zone: 'house', col: 1 }));
  const v = (s: typeof before): PlayerView => viewFor(s, 1);

  it('repère une faute de l’adversaire', () => {
    expect(faultToCall(v(before), v(after), 1)).toBe(true);
    // Et l'appel est bien justifié pour le moteur.
    const r = applyAction(after, A.call(1));
    expect(r.ok && r.events[0]).toMatchObject({ justified: true });
  });

  it('ne crie pas sans faute, ni en mode assisté, ni sur un coup ancien', () => {
    const fair = act(before, A.move(0, { zone: 'house', col: 0 }, { zone: 'foundation', index: 0 }));
    expect(faultToCall(v(before), v(fair), 1)).toBe(false);
    const assisted = build({ house: [['AS'], ['10H'], ['9S']] });
    expect(faultToCall(v(assisted), { ...v(after), rules: assisted.rules }, 1)).toBe(false);
    const later = act(after, A.move(0, { zone: 'house', col: 0 }, { zone: 'foundation', index: 0 }));
    expect(faultToCall(v(before), v(later), 1)).toBe(false);
  });

  it('ne signale pas une faute de fin de tour non sanctionnable', () => {
    const s = build({ p0: { drawn: 'AH' }, house: [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']], rules });
    const discarded = act(s, A.discard(0));
    expect(faultToCall(v(s), v(discarded), 1)).toBe(false);
    const skip = { ...rules, turnEndFaultPenalty: 'skipNextTurn' } as const;
    const s2 = { ...s, rules: { ...s.rules, ...skip } };
    expect(faultToCall(v(s2), v(act(s2, A.discard(0))), 1)).toBe(true);
  });
});

describe('indice', () => {
  it('propose toujours un coup légal conforme aux priorités', () => {
    for (let seed = 1; seed <= 10; seed++) {
      playMatch({
        seed,
        levels: ['moyen', 'moyen'],
        maxActions: 300,
        onChoice: (s, p) => {
          const hint = hintFor(viewFor(s, p), p);
          expect(hint).not.toBeNull();
          if (hint) expect(isLegalMove(boardOf(s), hint.action)).toBe(true);
        },
      });
    }
  });

  it('suivre les indices ne fait jamais tourner en rond dans un tour', () => {
    for (let seed = 1; seed <= 15; seed++) {
      let s = createGame({ seed, names: ['A', 'B'] });
      let seen = new Set<string>();
      let turn = s.turn;
      for (let i = 0; i < 2000 && s.status === 'playing'; i++) {
        if (s.turn !== turn) {
          turn = s.turn;
          seen = new Set();
        }
        const view = viewFor(s, s.current);
        const sig = signature(view);
        expect(seen.has(sig), `seed ${seed}, tour ${s.turn} : position répétée`).toBe(false);
        seen.add(sig);
        const hint = hintFor(view, s.current);
        if (!hint) break;
        const r = applyAction(s, hint.action);
        if (!r.ok) throw new Error(r.error.message);
        s = r.state;
      }
    }
  });

  it('sans coup utile : « retourne une carte du talon »', () => {
    // Que des cartes rouges dans la maison : aucun déplacement possible.
    const s = build({ house: [['10H'], ['KD'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']], p0: { talon: ['KS'] } });
    const hint = hintFor(viewFor(s, 0), 0);
    expect(hint?.action.type).toBe('DRAW');
    expect(hint?.text).toBe('Aucun coup possible : retourne une carte du talon.');
  });

  it('montre la carte et sa destination', () => {
    const hint = hintFor(viewFor(build({ house: [['AS']] }), 0), 0);
    expect(hint?.from).toBe('house-0');
    expect(hint?.to).toMatch(/^foundation-/);
  });
});
