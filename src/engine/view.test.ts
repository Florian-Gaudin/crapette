import { describe, expect, it } from 'vitest';
import { PRESETS } from './rules';
import { createGame } from './setup';
import { simulateRandomGame } from './simulate';
import { A, act, build } from './testkit';
import type { Card, GameState, PlayerId } from './types';
import { viewFor } from './view';

/** Cartes que personne ne doit voir : tout le talon et le dessous des crapettes, des deux joueurs. */
function hiddenCards(state: GameState): Card[] {
  return state.players.flatMap((p) => [...p.talon, ...p.crapette.slice(0, -1)]);
}

function expectNoLeak(state: GameState, me: PlayerId): void {
  const json = JSON.stringify(viewFor(state, me));
  for (const card of hiddenCards(state)) {
    expect(json, `la carte cachée ${card.id} fuit dans la vue du joueur ${me}`).not.toContain(`"id":"${card.id}"`);
  }
  expect(json).not.toContain('"seed"');
  expect(json).not.toContain('undoStack');
  expect(json).not.toContain('pendingFault');
  expect(json).not.toContain('"talon"');
}

describe('vue d’un joueur', () => {
  it('ne contient aucune carte cachée au début de la partie', () => {
    const s = createGame({ seed: 99, names: ['A', 'B'] });
    expectNoLeak(s, 0);
    expectNoLeak(s, 1);
    const v = viewFor(s, 1);
    expect(v.players[0].crapetteCount).toBe(13);
    expect(v.players[0].talonCount).toBe(35);
    expect(v.players[0].crapetteTop).toEqual(s.players[0].crapette.at(-1));
    expect(v.me).toBe(1);
  });

  it('ne fuit jamais pendant des parties complètes (avec annulations et fautes)', () => {
    for (const rules of [PRESETS.debutant, PRESETS.classique]) {
      for (let seed = 1; seed <= 3; seed++) {
        simulateRandomGame({
          seed,
          rules,
          onStep: (state) => {
            if (state.seq % 25 === 0) {
              expectNoLeak(state, 0);
              expectNoLeak(state, 1);
            }
          },
        });
      }
    }
  });

  it('ne révèle pas qu’une faute est en attente', () => {
    const s = act(build({ house: [['AS'], ['10H'], ['9S']], rules: { assistedMode: false } }), A.move(0, { zone: 'house', col: 2 }, { zone: 'house', col: 1 }));
    expect(s.pendingFault).not.toBeNull();
    const withFault = viewFor(s, 1);
    const withoutFault = viewFor({ ...s, pendingFault: null }, 1);
    expect(withFault).toEqual(withoutFault);
  });

  it('les instantanés d’annulation (qui contiennent des cartes cachées) restent privés', () => {
    const s = act(build({ house: [['10H'], ['9S']], p0: { talon: ['5C', '6C'] } }), A.move(0, { zone: 'house', col: 1 }, { zone: 'house', col: 0 }));
    expect(s.undoStack.length).toBe(1);
    expect(viewFor(s, 0).canUndo).toBe(true);
    expect(viewFor(s, 1).canUndo).toBe(false);
    expectNoLeak(s, 1);
  });

  it('la défausse, la carte retournée et les dessus visibles sont publics', () => {
    const s = build({ p0: { discard: ['2C', '3C'], drawn: '9S', crapette: ['4H', '5H'] } });
    const v = viewFor(s, 1);
    expect(v.players[0].discard.map((c) => c.id)).toEqual(['0-C-2', '0-C-3']);
    expect(v.players[0].drawn?.id).toBe('0-S-9');
    expect(v.players[0].crapetteTop?.id).toBe('0-H-5');
    expect(JSON.stringify(v)).not.toContain('"id":"0-H-4"');
  });
});
