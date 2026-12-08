import { describe, expect, it } from 'vitest';
import { applyAction } from './reducer';
import { A, act, build, expectRejected, ids } from './testkit';
import type { Source, Target } from './types';

const H = (col: number) => ({ zone: 'house', col }) as Source & Target;
const F = (index: number): Target => ({ zone: 'foundation', index }) as Target;
const CRAP: Source = { zone: 'crapette' };
const DRAWN: Source = { zone: 'drawn' };
const QUIET_HOUSE = [['10H'], ['KC'], ['QH'], ['2D'], ['3D'], ['4D'], ['5D'], ['6D']];

describe('talon, défausse et fin de tour', () => {
  it('retourner le talon puis défausser termine le tour', () => {
    let s = build({ p0: { talon: ['2C', '3C'] } });
    s = act(s, A.draw(0));
    expect(s.players[0].drawn?.id).toBe('0-C-3');
    expect(ids(s.players[0].talon)).toEqual(['0-C-2']);
    expectRejected(s, A.draw(0), 'ALREADY_DRAWN');

    const r = applyAction(s, A.discard(0));
    if (!r.ok) throw new Error(r.error.message);
    expect(ids(r.state.players[0].discard)).toEqual(['0-C-3']);
    expect(r.state.players[0].drawn).toBeNull();
    expect(r.state.current).toBe(1);
    expect(r.state.turn).toBe(2);
    expect(r.events.map((e) => e.type)).toEqual(['DISCARDED', 'TURN_STARTED']);
  });

  it('on ne peut défausser qu’une carte retournée', () => {
    expectRejected(build(), A.discard(0), 'NO_DRAWN_CARD');
  });

  it('talon vide : la défausse est retournée pour former un nouveau talon', () => {
    const s = build({ p0: { talon: [], discard: ['2C', '3C', '4C'] } });
    const r = applyAction(s, A.draw(0));
    if (!r.ok) throw new Error(r.error.message);
    // La première carte défaussée (2♣) redevient le dessus du talon.
    expect(r.state.players[0].drawn?.id).toBe('0-C-2');
    expect(ids(r.state.players[0].talon)).toEqual(['0-C-4', '0-C-3']);
    expect(r.state.players[0].discard).toEqual([]);
    expect(r.events).toContainEqual({ type: 'TALON_RECYCLED', player: 0, count: 3 });
  });

  it('talon et défausse vides : on passe son tour', () => {
    const s = build({ p0: { talon: [], discard: [], crapette: ['KS'] }, house: QUIET_HOUSE });
    expectRejected(s, A.draw(0), 'TALON_EMPTY');
    expect(act(s, A.pass(0)).current).toBe(1);
    expectRejected(build(), A.pass(0), 'CANNOT_PASS');
  });

  it('passer reste soumis aux priorités', () => {
    const s = build({ p0: { talon: [], discard: [], crapette: ['9S'] }, house: QUIET_HOUSE });
    expectRejected(s, A.pass(0), 'CRAPETTE_FIRST');
  });
});

describe('victoire', () => {
  it('vider crapette, talon et défausse fait gagner immédiatement', () => {
    const s = build({ p0: { crapette: ['5H'], talon: [], discard: [] }, house: [['6S']] });
    const r = applyAction(s, A.move(0, CRAP, H(0)));
    if (!r.ok) throw new Error(r.error.message);
    expect(r.state.status).toBe('won');
    expect(r.state.winner).toBe(0);
    expect(r.events.at(-1)).toEqual({ type: 'GAME_WON', winner: 0 });
    expectRejected(r.state, A.draw(1), 'GAME_OVER');
  });

  it('pas de victoire tant qu’il reste une carte au talon ou à la défausse', () => {
    expect(act(build({ p0: { crapette: ['5H'], talon: ['2C'] }, house: [['6S']] }), A.move(0, CRAP, H(0))).status).toBe('playing');
    expect(
      act(build({ p0: { crapette: ['5H'], talon: [], discard: ['2C'] }, house: [['6S']] }), A.move(0, CRAP, H(0))).status,
    ).toBe('playing');
  });
});

describe('partie bloquée', () => {
  it('nulle après N tours sans progrès', () => {
    let s = build({ p0: { talon: ['2C', '3C'] }, p1: { talon: ['2D', '3D'] }, rules: { stalemateTurns: 2 } });
    s = act(act(s, A.draw(0)), A.discard(0));
    expect(s.status).toBe('playing');
    const r = applyAction(act(s, A.draw(1)), A.discard(1));
    if (!r.ok) throw new Error(r.error.message);
    expect(r.state.status).toBe('stalemate');
    expect(r.events).toContainEqual({ type: 'STALEMATE' });
  });

  it('une carte posée sur une fondation remet le compteur à zéro', () => {
    let s = build({ p0: { talon: ['2C', '3C'] }, p1: { talon: ['2D', '3D'] }, house: [['AH']], rules: { stalemateTurns: 2 } });
    s = act(act(act(s, A.move(0, H(0), F(0))), A.draw(0)), A.discard(0));
    expect(s.progress.turnsWithout).toBe(0);
    s = act(act(s, A.draw(1)), A.discard(1));
    expect(s.progress.turnsWithout).toBe(1);
    expect(s.status).toBe('playing');
  });
});

describe('« Crapette ! » (mode non assisté)', () => {
  const rules = { assistedMode: false } as const;
  // Le joueur 0 déplace le 9♠ alors que l'As de pique peut aller en fondation : faute.
  const faultyStart = build({ house: [['AS'], ['10H'], ['9S'], ...QUIET_HOUSE.slice(3)], rules });
  const afterFault = act(faultyStart, A.move(0, H(2), H(1)));

  it('le coup fautif est accepté et la faute mémorisée', () => {
    expect(afterFault.pendingFault).toMatchObject({ player: 0, rule: 'FOUNDATION_FIRST' });
  });

  it('appel justifié : le tour du fautif s’arrête, la main passe, le coup reste joué', () => {
    const r = applyAction(afterFault, A.call(1));
    if (!r.ok) throw new Error(r.error.message);
    expect(r.state.current).toBe(1);
    expect(r.state.pendingFault).toBeNull();
    expect(ids(r.state.house[1] ?? [])).toEqual(['0-H-10', '0-S-9']);
    expect(r.events[0]).toEqual({ type: 'CRAPETTE_CALLED', caller: 1, justified: true, rule: 'FOUNDATION_FIRST' });
  });

  it('la carte retournée du fautif va sur sa défausse', () => {
    const s = act(build({ p0: { drawn: 'AH' }, house: [['10H'], ['9S'], ...QUIET_HOUSE.slice(2)], rules }), A.move(0, H(1), H(0)));
    const after = act(s, A.call(1));
    expect(after.players[0].drawn).toBeNull();
    expect(ids(after.players[0].discard)).toEqual(['0-H-1']);
  });

  it('appel injustifié : aucun effet', () => {
    const s = build({ house: QUIET_HOUSE, rules });
    const r = applyAction(s, A.call(1));
    if (!r.ok) throw new Error(r.error.message);
    expect(r.events).toEqual([{ type: 'CRAPETTE_CALLED', caller: 1, justified: false, rule: null }]);
    expect(r.state.current).toBe(0);
    expect(r.state.players).toBe(s.players);
  });

  it('variante : un appel injustifié bloque les appels jusqu’à la fin du tour', () => {
    let s = build({ house: QUIET_HOUSE, p0: { talon: ['2C'] }, rules: { ...rules, unjustifiedCallPenalty: 'blockCallsThisTurn' } });
    s = act(s, A.call(1));
    expectRejected(s, A.call(1), 'CALL_BLOCKED');
    s = act(act(s, A.draw(0)), A.discard(0));
    expect(s.callsBlocked).toBeNull();
  });

  it('on ne peut pas crier sur sa propre faute', () => {
    const r = applyAction(afterFault, A.call(0));
    if (!r.ok) throw new Error(r.error.message);
    expect(r.events[0]).toMatchObject({ justified: false });
  });

  it('la fenêtre se referme dès le coup suivant du fautif', () => {
    const s = act(afterFault, A.move(0, H(0), F(0)));
    expect(s.pendingFault).toBeNull();
    expect(applyAction(s, A.call(1))).toMatchObject({ ok: true, events: [{ justified: false }] });
  });

  it('en mode assisté, crier « Crapette ! » est inutile', () => {
    expectRejected(build(), A.call(1), 'CALL_DISABLED');
  });

  it('faute commise en défaussant : non sanctionnée par défaut', () => {
    const s = act(build({ p0: { drawn: 'AH' }, house: QUIET_HOUSE, rules }), A.discard(0));
    expect(s.current).toBe(1);
    expect(s.pendingFault).toBeNull();
    expect(applyAction(s, A.call(1))).toMatchObject({ ok: true, events: [{ justified: false }] });
  });

  it('variante : faute en défaussant => le fautif passe son prochain tour', () => {
    const r2 = { ...rules, turnEndFaultPenalty: 'skipNextTurn' } as const;
    let s = act(build({ p0: { drawn: 'AH' }, p1: { talon: ['5S', '4S'] }, house: QUIET_HOUSE, rules: r2 }), A.discard(0));
    expect(s.pendingFault).toMatchObject({ player: 0, endedTurn: true });
    s = act(s, A.call(1));
    expect(s.skipTurn).toBe(0);
    expect(s.current).toBe(1);
    s = act(act(s, A.draw(1)), A.discard(1));
    expect(s.current).toBe(1); // le joueur 0 a passé son tour
    expect(s.skipTurn).toBeNull();
  });
});

describe('annulation', () => {
  const s0 = build({ house: [['10H'], ['9S'], ['KC'], ['QH']], p0: { talon: ['2C'] } });

  it('annule les coups du tour un par un', () => {
    const s1 = act(s0, A.move(0, H(1), H(0)));
    const s2 = act(s1, A.move(0, H(3), H(2)));
    const u1 = act(s2, A.undo(0));
    expect(u1.house).toEqual(s1.house);
    const u2 = act(u1, A.undo(0));
    expect(u2.house).toEqual(s0.house);
    expectRejected(u2, A.undo(0), 'NOTHING_TO_UNDO');
  });

  it('impossible après avoir retourné une carte du talon', () => {
    const s = act(act(s0, A.move(0, H(1), H(0))), A.draw(0));
    expectRejected(s, A.undo(0), 'NOTHING_TO_UNDO');
  });

  it('impossible après avoir révélé une carte de la crapette', () => {
    const s = act(build({ p0: { crapette: ['3D', '10S'] }, house: [['JH']] }), A.move(0, CRAP, H(0)));
    expectRejected(s, A.undo(0), 'NOTHING_TO_UNDO');
  });

  it('possible si la crapette jouée était la dernière (rien de révélé)', () => {
    const s = act(build({ p0: { crapette: ['10S'] }, house: [['JH']] }), A.move(0, CRAP, H(0)));
    expect(ids(act(s, A.undo(0)).players[0].crapette)).toEqual(['0-S-10']);
  });

  it('jouer la carte retournée du talon est annulable', () => {
    const s = act(build({ p0: { drawn: '9S' }, house: [['10H']] }), A.move(0, DRAWN, H(0)));
    expect(act(s, A.undo(0)).players[0].drawn?.id).toBe('0-S-9');
  });

  it('pas de retour sur le tour précédent', () => {
    const s = act(act(act(s0, A.move(0, H(1), H(0))), A.draw(0)), A.discard(0));
    expectRejected(s, A.undo(1), 'NOTHING_TO_UNDO');
    expectRejected(s, A.undo(0), 'NOT_YOUR_TURN');
  });

  it('désactivable par les règles', () => {
    const s = act(build({ house: [['10H'], ['9S']], rules: { allowUndo: false } }), A.move(0, H(1), H(0)));
    expectRejected(s, A.undo(0), 'UNDO_DISABLED');
  });

  it('annuler une faute avant l’appel l’efface ; après l’appel, c’est trop tard', () => {
    const start = build({ house: [['AS'], ['10H'], ['9S'], ...QUIET_HOUSE.slice(3)], rules: { assistedMode: false } });
    const faulty = act(start, A.move(0, H(2), H(1)));
    const undone = act(faulty, A.undo(0));
    expect(undone.pendingFault).toBeNull();
    expect(undone.house).toEqual(start.house);

    const called = act(faulty, A.call(1));
    expectRejected(called, A.undo(0), 'NOT_YOUR_TURN');
    expectRejected(called, A.undo(1), 'NOTHING_TO_UNDO');
  });

  it('une annulation ne lève pas la pénalité d’un appel injustifié', () => {
    const rules = { assistedMode: false, unjustifiedCallPenalty: 'blockCallsThisTurn' } as const;
    let s = act(build({ house: [['10H'], ['9S'], ...QUIET_HOUSE.slice(2)], rules }), A.move(0, H(1), H(0)));
    s = act(s, A.call(1));
    s = act(s, A.undo(0));
    expect(s.callsBlocked).toBe(1);
  });
});

describe('indices', () => {
  it('le compteur d’indices augmente', () => {
    const s = act(act(build(), A.hint(0)), A.hint(0));
    expect(s.hintsUsed).toEqual([2, 0]);
  });

  it('désactivables', () => {
    expectRejected(build({ rules: { allowHints: false } }), A.hint(0), 'HINTS_DISABLED');
  });
});

describe('immuabilité et séquence', () => {
  it('l’état d’origine n’est jamais modifié et seq augmente', () => {
    const s = build({ house: [['10H'], ['9S']] });
    const copy = structuredClone(s);
    const s2 = act(s, A.move(0, H(1), H(0)));
    expect(s).toEqual(copy);
    expect(s2.seq).toBe(s.seq + 1);
    expect(s2.lastAction).toEqual(A.move(0, H(1), H(0)));
  });

  it('un coup refusé ne change rien', () => {
    const r = applyAction(build(), A.discard(0));
    expect(r.ok).toBe(false);
  });
});
