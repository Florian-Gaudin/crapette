import { describe, expect, it } from 'vitest';
import { applyAction } from './reducer';
import { detectPreset, isLegalMove, PRESETS } from './rules';
import { listTurnActions, legalTargets } from './moves';
import { A, act, build, c, expectRejected, ids } from './testkit';
import { onCard, theCard } from './deck';
import type { Action, Source, Target } from './types';
import { boardOf } from './view';

const H = (col: number) => ({ zone: 'house', col }) as Source & Target;
const F = (index: number): Target => ({ zone: 'foundation', index }) as Target;
const CRAP: Source = { zone: 'crapette' };
const DRAWN: Source = { zone: 'drawn' };
const OPP_CRAP: Target = { zone: 'opponentCrapette' };
const OPP_DISC: Target = { zone: 'opponentDiscard' };

/** Une maison pleine, sans As, où rien ne se joue par hasard. */
const QUIET_HOUSE = [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']];

describe('préréglages', () => {
  it('Débutant = assisté + annulation + indices ; Strict = rien de tout ça', () => {
    expect(PRESETS.debutant).toMatchObject({ assistedMode: true, allowUndo: true, allowHints: true });
    expect(PRESETS.classique).toMatchObject({ assistedMode: false, allowUndo: true, allowHints: false });
    expect(PRESETS.strict).toMatchObject({ assistedMode: false, allowUndo: false, allowHints: false });
    expect(detectPreset(PRESETS.classique)).toBe('classique');
    expect(detectPreset({ ...PRESETS.classique, stalemateTurns: 0 })).toBeNull();
  });
});

describe('fondations', () => {
  it('reçoivent un As sur un emplacement vide', () => {
    const s = act(build({ house: [['AS']] }), A.move(0, H(0), F(3)));
    expect(ids(s.foundations[3] ?? [])).toEqual(['0-S-1']);
    expect(s.house[0]).toEqual([]);
  });

  it('refusent autre chose qu’un As sur un emplacement vide', () => {
    expectRejected(build({ house: [['2S']] }), A.move(0, H(0), F(0)), 'FOUNDATION_NEEDS_ACE');
  });

  it('montent dans la même enseigne, valeur suivante', () => {
    act(build({ foundations: [['AS']], house: [['2S']] }), A.move(0, H(0), F(0)));
    expectRejected(build({ foundations: [['AS']], house: [['2H']] }), A.move(0, H(0), F(0)), 'FOUNDATION_MISMATCH');
    expectRejected(build({ foundations: [['AS']], house: [['3S']] }), A.move(0, H(0), F(0)), 'FOUNDATION_MISMATCH');
  });

  it('s’arrêtent au Roi', () => {
    const full = ['AS', '2S', '3S', '4S', '5S', '6S', '7S', '8S', '9S', '10S', 'JS', 'QS', 'KS'];
    expectRejected(build({ foundations: [full], house: [['AS@1']] }), A.move(0, H(0), F(0)), 'FOUNDATION_FULL');
  });

  it('acceptent indifféremment les cartes des deux jeux', () => {
    const s = act(build({ foundations: [['AH@1']], house: [['2H']] }), A.move(0, H(0), F(0)));
    expect(ids(s.foundations[0] ?? [])).toEqual(['1-H-1', '0-H-2']);
  });
});

describe('colonnes de la maison', () => {
  it('on descend en alternant rouge et noir (9♠ sur 10♥)', () => {
    const s = act(build({ house: [['10H'], ['9S']] }), A.move(0, H(1), H(0)));
    expect(ids(s.house[0] ?? [])).toEqual(['0-H-10', '0-S-9']);
  });

  it('refuse la même couleur ou une valeur non consécutive', () => {
    expectRejected(build({ house: [['10H'], ['9H']] }), A.move(0, H(1), H(0)), 'HOUSE_MISMATCH');
    expectRejected(build({ house: [['10H'], ['9D']] }), A.move(0, H(1), H(0)), 'HOUSE_MISMATCH');
    expectRejected(build({ house: [['10H'], ['8S']] }), A.move(0, H(1), H(0)), 'HOUSE_MISMATCH');
    expectRejected(build({ house: [['10H'], ['JS']] }), A.move(0, H(1), H(0)), 'HOUSE_MISMATCH');
  });

  it('une colonne vide accepte n’importe quelle carte', () => {
    const s = act(build({ house: [['KH'], [], ['5C']] }), A.move(0, H(0), H(1)));
    expect(ids(s.house[1] ?? [])).toEqual(['0-H-13']);
  });

  it('refuse de jouer une colonne vide ou sur elle-même', () => {
    expectRejected(build({ house: [['KH']] }), A.move(0, H(3), H(0)), 'EMPTY_SOURCE');
    expectRejected(build({ house: [['KH']] }), A.move(0, H(0), H(0)), 'SAME_PILE');
  });

  it('les cartes sont nommées avec le bon article', () => {
    expect(theCard(c('QH'))).toBe('la D♥');
    expect(theCard(c('AC'))).toBe('l’A♣');
    expect(onCard(c('9S'))).toBe('sur le 9♠');
    const r = applyAction(build({ house: [['QH'], ['10S']] }), A.move(0, H(1), H(0)));
    if (!r.ok) expect(r.error.message.startsWith('Sur la D♥, il faut un Valet noir')).toBe(true);
  });

  it('le message explique la carte attendue', () => {
    const r = applyAction(build({ house: [['10H'], ['9H']] }), A.move(0, H(1), H(0)));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.message).toContain('un 9 noir');
      expect(r.error.ruleId).toBe('coups-maison');
    }
  });
});

describe('charger l’adversaire', () => {
  it('sur sa crapette : même enseigne, valeur ±1', () => {
    const base = { p1: { crapette: ['2C', '7H'] }, house: [['8H'], ['6H'], ['7H'], ['8D']] };
    const s = act(build(base), A.move(0, H(0), OPP_CRAP));
    expect(ids(s.players[1].crapette)).toEqual(['1-C-2', '1-H-7', '0-H-8']);
    act(build(base), A.move(0, H(1), OPP_CRAP));
    expectRejected(build(base), A.move(0, H(2), OPP_CRAP), 'LOAD_MISMATCH');
    expectRejected(build(base), A.move(0, H(3), OPP_CRAP), 'LOAD_MISMATCH');
  });

  it('sur sa défausse', () => {
    const s = act(build({ p1: { discard: ['5C'] }, house: [['4C']] }), A.move(0, H(0), OPP_DISC));
    expect(ids(s.players[1].discard)).toEqual(['1-C-5', '0-C-4']);
  });

  it('pas sur une pile vide', () => {
    expectRejected(build({ house: [['4C']] }), A.move(0, H(0), OPP_DISC), 'LOAD_EMPTY');
    expectRejected(build({ house: [['4C']] }), A.move(0, H(0), OPP_CRAP), 'LOAD_EMPTY');
  });

  it('peut être désactivé par les règles', () => {
    const s = build({ p1: { discard: ['5C'] }, house: [['4C']], rules: { allowLoadOpponent: false } });
    expectRejected(s, A.move(0, H(0), OPP_DISC), 'LOAD_DISABLED');
  });

  it('depuis la crapette ou la carte retournée aussi', () => {
    act(build({ p0: { crapette: ['6C'] }, p1: { discard: ['5C'] }, house: QUIET_HOUSE }), A.move(0, CRAP, OPP_DISC));
    act(build({ p0: { drawn: '6C' }, p1: { discard: ['5C'] }, house: QUIET_HOUSE }), A.move(0, DRAWN, OPP_DISC));
  });
});

describe('sources', () => {
  it('jouer le dessus de sa crapette retourne la carte suivante', () => {
    const r = applyAction(build({ p0: { crapette: ['3D', '10S'] }, house: [['JH']] }), A.move(0, CRAP, H(0)));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(ids(r.state.players[0].crapette)).toEqual(['0-D-3']);
      expect(r.events.map((e) => e.type)).toEqual(['MOVED', 'CRAPETTE_REVEALED']);
    }
  });

  it('jouer la carte retournée du talon', () => {
    const s = act(build({ p0: { drawn: '9S' }, house: [['10H']] }), A.move(0, DRAWN, H(0)));
    expect(s.players[0].drawn).toBeNull();
  });

  it('pas de carte retournée : rien à jouer', () => {
    expectRejected(build({ house: [['10H']] }), A.move(0, DRAWN, H(0)), 'EMPTY_SOURCE');
  });

  it('on ne joue jamais depuis sa propre défausse', () => {
    const s = build({ p0: { discard: ['9S'] }, house: [['10H']] });
    const r = applyAction(s, { type: 'MOVE', player: 0, from: { zone: 'discard' }, to: H(0) } as unknown as Action);
    expect(r.ok).toBe(false);
  });

  it('on ne joue pas pendant le tour de l’adversaire', () => {
    expectRejected(build({ house: [['10H'], ['9S']] }), A.move(1, H(1), H(0)), 'NOT_YOUR_TURN');
    expectRejected(build({ house: [['10H'], ['9S']] }), A.draw(1), 'NOT_YOUR_TURN');
  });
});

describe('priorité 1 : les fondations d’abord (mode assisté)', () => {
  const s = build({ house: [['AS'], ['10H'], ['9S']] });

  it('refuse tout autre coup tant qu’une carte peut aller sur une fondation', () => {
    expectRejected(s, A.move(0, H(2), H(1)), 'FOUNDATION_FIRST');
    expectRejected(s, A.draw(0), 'FOUNDATION_FIRST');
  });

  it('autorise le coup une fois la fondation servie', () => {
    const s2 = act(s, A.move(0, H(0), F(0)));
    act(s2, A.move(0, H(2), H(1)));
  });

  it('s’applique à la carte retournée et à la crapette', () => {
    expectRejected(build({ p0: { drawn: 'AH' }, house: QUIET_HOUSE }), A.discard(0), 'FOUNDATION_FIRST');
    expectRejected(
      build({ p0: { crapette: ['AD'] }, house: [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['9S']] }),
      A.move(0, H(7), H(0)),
      'FOUNDATION_FIRST',
    );
  });

  it('le message est clair et pointe vers la bonne règle', () => {
    const r = applyAction(s, A.draw(0));
    if (r.ok) throw new Error('attendu : refus');
    expect(r.error.message).toBe('Une carte peut aller sur une fondation : elle doit être jouée en premier.');
    expect(r.error.ruleId).toBe('priorite-fondations');
  });
});

describe('priorité 2 : la crapette avant le talon (mode assisté)', () => {
  // 9♠ de la crapette peut aller sur le 10♥ ; le 8♣ dessous n'est jouable nulle part.
  const s = build({ p0: { crapette: ['8C', '9S'], drawn: null }, house: QUIET_HOUSE });

  it('interdit de retourner le talon tant que la crapette est jouable', () => {
    expectRejected(s, A.draw(0), 'CRAPETTE_FIRST');
  });

  it('interdit de jouer ou défausser la carte retournée', () => {
    const withDrawn = build({ p0: { crapette: ['8C', '9S'], drawn: 'JS' }, house: QUIET_HOUSE });
    expectRejected(withDrawn, A.move(0, DRAWN, H(2)), 'CRAPETTE_FIRST');
    expectRejected(withDrawn, A.discard(0), 'CRAPETTE_FIRST');
  });

  it('laisse jouer les colonnes de la maison entre elles', () => {
    act(s, A.move(0, H(2), H(1))); // D♥ sur R♣
  });

  it('une fois la crapette jouée, le talon redevient accessible', () => {
    const s2 = act(s, A.move(0, CRAP, H(0)));
    act(s2, A.draw(0));
  });

  it('une colonne vide rend la crapette jouable', () => {
    const house = [...QUIET_HOUSE.slice(0, 7), []];
    expectRejected(build({ p0: { crapette: ['5C'] }, house }), A.draw(0), 'CRAPETTE_FIRST');
  });

  it('une fondation passe avant la crapette (priorité 1 > priorité 2)', () => {
    const both = build({ p0: { crapette: ['8C', '9S'], drawn: 'AH' }, house: QUIET_HOUSE });
    act(both, A.move(0, DRAWN, F(0)));
    expectRejected(both, A.move(0, CRAP, H(0)), 'FOUNDATION_FIRST');
  });

  it('peut être désactivée', () => {
    act(build({ p0: { crapette: ['8C', '9S'] }, house: QUIET_HOUSE, rules: { crapetteBeforeTalon: false } }), A.draw(0));
  });
});

describe('listes de coups', () => {
  it('listTurnActions respecte les priorités par défaut', () => {
    const s = build({ house: [['AS'], ['10H'], ['9S']], rules: { assistedMode: false } });
    const board = boardOf(s);
    const fair = listTurnActions(board, 0);
    expect(fair.every((a) => a.type === 'MOVE' && a.to.zone === 'foundation')).toBe(true);
    expect(fair.length).toBeGreaterThan(0);
    const all = listTurnActions(board, 0, { respectPriorities: false });
    expect(all.length).toBeGreaterThan(fair.length);
  });

  it('legalTargets liste les destinations d’une carte', () => {
    const s = build({ p1: { crapette: ['10S'] }, house: [['10H'], ['10D'], [], ...QUIET_HOUSE.slice(3)], p0: { drawn: '9S' } });
    const targets = legalTargets(boardOf(s), 0, DRAWN);
    expect(targets).toContainEqual(H(0));
    expect(targets).toContainEqual(H(1));
    expect(targets).toContainEqual(H(2));
    expect(targets).toContainEqual(OPP_CRAP);
    expect(targets).not.toContainEqual(F(0));
  });

  it('isLegalMove distingue coup légal et faute', () => {
    const board = boardOf(build({ house: [['AS'], ['10H'], ['9S']], rules: { assistedMode: false } }));
    const faulty = { type: 'MOVE', player: 0, from: H(2), to: H(1) } as const;
    expect(isLegalMove(board, faulty)).toBe(false);
    expect(isLegalMove(board, faulty, { respectPriorities: false })).toBe(true);
  });
});
