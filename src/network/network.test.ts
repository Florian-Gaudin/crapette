import { describe, expect, it } from 'vitest';
import { boardOf, listTurnActions, PRESETS, type ActionIntent, type GameState } from '../engine';
import { CODE_ALPHABET, generateCode, hostPeerId, isValidCode, normalizeCode, shareLink } from './code';
import { GuestCore } from './guest';
import { GUEST_PLAYER, HOST_PLAYER, HostCore, LINK_TIMEOUT_MS, newHostRecord, type HostRecord } from './host';
import { message, parseMessage, PROTOCOL_VERSION, type Link, type Message } from './protocol';

// ---------------------------------------------------------------------------
// Faux réseau : un lien en mémoire, synchrone, avec journal des messages.
// ---------------------------------------------------------------------------

class FakeLink implements Link {
  sent: Message[] = [];
  closed = false;
  peer: FakeLink | null = null;
  onReceive: (raw: unknown) => void = () => {};
  onClose: () => void = () => {};

  send(m: Message): void {
    if (this.closed) return;
    this.sent.push(m);
    // Passage par JSON, comme sur le vrai réseau ; l'autre côté reçoit le message.
    this.peer?.onReceive(JSON.parse(JSON.stringify(m)));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.onClose();
    if (this.peer && !this.peer.closed) this.peer.close();
  }
}

interface Clock {
  t: number;
}

function setup(rules = PRESETS.debutant, clock: Clock = { t: 0 }) {
  const saved: HostRecord[] = [];
  let seed = 1000;
  const host = new HostCore(newHostRecord('ABCDEF', 'Florian', rules), {
    persist: (r) => saved.push(r),
    newSeed: () => seed++,
    now: () => clock.t,
  });
  return { host, saved, clock };
}

/** Connecte un invité à l'hôte par une paire de faux liens. */
function connectGuest(host: HostCore, clientId = 'client-1', name = 'Marie', clock: Clock = { t: 0 }) {
  const guest = new GuestCore({ code: 'ABCDEF', name, clientId }, () => clock.t);
  const hostSide = new FakeLink();
  const guestSide = new FakeLink();
  hostSide.peer = guestSide;
  guestSide.peer = hostSide;
  // Ce qu'un côté envoie est reçu par l'autre.
  hostSide.onReceive = (raw) => host.receive(hostSide, raw);
  guestSide.onReceive = (raw) => guest.receive(raw);
  hostSide.onClose = () => host.disconnected(hostSide);
  guestSide.onClose = () => guest.detached();
  guest.attach(guestSide);
  return { guest, hostSide, guestSide };
}

const hiddenIds = (g: GameState) => g.players.flatMap((p) => [...p.talon, ...p.crapette.slice(0, -1)].map((c) => c.id));

// ---------------------------------------------------------------------------

describe('codes de partie', () => {
  it('6 caractères sans ambiguïté', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateCode();
      expect(isValidCode(code)).toBe(true);
      expect(code).not.toMatch(/[01OIL]/);
    }
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it('identifiant PeerJS et lien de partage', () => {
    expect(hostPeerId('ABC234')).toBe('crapette-v1-ABC234');
    expect(shareLink('ABC234', { origin: 'https://x.github.io', pathname: '/Crapette/' })).toBe(
      'https://x.github.io/Crapette/#/partie/ABC234',
    );
  });

  it('normalise une saisie', () => {
    expect(normalizeCode(' abc-234 ')).toBe('ABC234');
    expect(normalizeCode('abcdefghjk')).toBe('ABCDEF');
  });
});

describe('protocole', () => {
  it('accepte un message bien formé et refuse le reste', () => {
    expect(parseMessage(message('PING', { t: 1 })).ok).toBe(true);
    expect(parseMessage({ v: PROTOCOL_VERSION, type: 'PING', payload: {} })).toEqual({ ok: false, reason: 'malformed' });
    expect(parseMessage({ v: PROTOCOL_VERSION, type: 'NOPE', payload: {} })).toEqual({ ok: false, reason: 'malformed' });
    expect(parseMessage('bonjour')).toEqual({ ok: false, reason: 'malformed' });
    expect(parseMessage({ v: 99, type: 'PING', payload: { t: 1 } })).toEqual({ ok: false, reason: 'version', version: 99 });
  });

  it('vérifie la forme des actions', () => {
    const bad = { v: PROTOCOL_VERSION, type: 'ACTION', payload: { actionId: 1, action: { type: 'MOVE', from: 'x' } } };
    expect(parseMessage(bad).ok).toBe(false);
    expect(parseMessage(message('ACTION', { actionId: 1, action: { type: 'DRAW' } })).ok).toBe(true);
  });
});

describe('connexion et lobby', () => {
  it('l’invité se présente, reçoit les règles et attend dans le lobby', () => {
    const { host } = setup(PRESETS.classique);
    const { guest } = connectGuest(host);
    expect(host.getSnapshot().guestConnected).toBe(true);
    expect(host.record.guest?.name).toBe('Marie');
    const g = guest.getSnapshot();
    expect(g.phase).toBe('lobby');
    expect(g.host?.name).toBe('Florian');
    expect(g.host?.rules).toEqual(PRESETS.classique);
  });

  it('la partie démarre quand l’hôte la lance', () => {
    const { host } = setup();
    const { guest } = connectGuest(host);
    host.startGame();
    const g = guest.getSnapshot();
    expect(g.phase).toBe('playing');
    expect(g.view?.me).toBe(GUEST_PLAYER);
    expect(g.view?.players.map((p) => p.name)).toEqual(['Florian', 'Marie']);
    expect(host.record.game?.seq).toBe(g.view?.seq);
  });

  it('refuse une version de protocole incompatible', () => {
    const { host } = setup();
    const link = new FakeLink();
    host.receive(link, { v: PROTOCOL_VERSION + 1, type: 'HELLO', payload: {} });
    expect(link.sent[0]).toMatchObject({ type: 'ERROR', payload: { code: 'PROTOCOL_MISMATCH' } });
    expect(link.closed).toBe(true);
  });

  it('l’invité refuse un hôte d’une autre version', () => {
    const guest = new GuestCore({ code: 'ABCDEF', name: 'M', clientId: 'c' });
    guest.receive({ v: 2, type: 'HELLO', payload: {} });
    expect(guest.getSnapshot().phase).toBe('refused');
    expect(guest.getSnapshot().refusal).toContain('version');
  });

  it('un troisième appareil est refusé', () => {
    const { host } = setup();
    connectGuest(host, 'client-1');
    const { guest: intruder } = connectGuest(host, 'client-2', 'Intrus');
    expect(intruder.getSnapshot().phase).toBe('refused');
    expect(intruder.getSnapshot().refusal).toContain('complète');
    expect(host.record.guest?.clientId).toBe('client-1');
  });
});

describe('déroulement d’une partie', () => {
  function started() {
    const ctx = setup();
    const link = connectGuest(ctx.host);
    ctx.host.startGame();
    return { ...ctx, ...link };
  }

  /** Une action légale pour le joueur courant. */
  function legalIntent(game: GameState): ActionIntent {
    const action = listTurnActions(boardOf(game), game.current)[0];
    if (!action) throw new Error('aucun coup');
    const { player: _player, ...intent } = action;
    return intent as ActionIntent;
  }

  it('les coups de l’invité sont validés par l’hôte et la vue revient à l’invité', () => {
    const { host, guest } = started();
    let game = host.record.game as GameState;
    // On fait jouer le bon joueur jusqu'à ce que ce soit à l'invité.
    while (game.current !== GUEST_PLAYER) {
      host.act(legalIntent(game));
      game = host.record.game as GameState;
    }
    const before = game.seq;
    guest.act(legalIntent(game));
    expect(host.record.game?.seq).toBe(before + 1);
    expect(guest.getSnapshot().view?.seq).toBe(before + 1);
  });

  it('un coup refusé renvoie une raison lisible à l’invité', () => {
    const { host, guest } = started();
    const game = host.record.game as GameState;
    // Défausser sans carte retournée est toujours refusé.
    if (game.current === GUEST_PLAYER) guest.act({ type: 'DISCARD' });
    else guest.act({ type: 'DRAW' });
    const rej = guest.getSnapshot().rejection;
    expect(rej?.error.message.length).toBeGreaterThan(5);
    expect(host.record.game?.seq).toBe(game.seq);
  });

  it('l’invité ne peut pas jouer à la place de l’hôte', () => {
    const { host, guestSide } = started();
    const game = host.record.game as GameState;
    // Message forgé avec un faux joueur : le champ est ignoré, c'est la connexion qui décide.
    guestSide.send({ v: 1, type: 'ACTION', payload: { actionId: 9, action: { type: 'USE_HINT', player: HOST_PLAYER } } } as unknown as Message);
    expect(host.record.game?.hintsUsed[HOST_PLAYER]).toBe(game.hintsUsed[HOST_PLAYER]);
  });

  it('aucune carte cachée ne transite vers l’invité', () => {
    const { host, hostSide } = started();
    for (let i = 0; i < 30; i++) {
      const g = host.record.game as GameState;
      if (g.current !== HOST_PLAYER) break;
      host.act(legalIntent(g));
    }
    const g = host.record.game as GameState;
    const json = JSON.stringify(hostSide.sent);
    for (const id of hiddenIds(g)) expect(json).not.toContain(`"id":"${id}"`);
    expect(json).not.toContain('"seed"');
  });

  it('l’invité ignore un état plus ancien', () => {
    const { host, guest } = started();
    const current = guest.getSnapshot().view;
    const g = host.record.game as GameState;
    host.act(legalIntent(g));
    const newer = guest.getSnapshot().view;
    // On rejoue un vieil état : il doit être ignoré.
    guest.receive(message('STATE', { round: 1, seq: current?.seq ?? 0, view: current!, events: [], score: [0, 0] }));
    expect(guest.getSnapshot().view).toBe(newer);
  });

  it('la partie est sauvegardée à chaque action (de l’hôte comme de l’invité)', () => {
    const { host, guest, saved } = started();
    for (let i = 0; i < 10; i++) {
      const g = host.record.game as GameState;
      const n = saved.length;
      if (g.current === HOST_PLAYER) host.act(legalIntent(g));
      else guest.act(legalIntent(g));
      expect(saved.length).toBe(n + 1);
      expect(saved.at(-1)?.game?.seq).toBe(g.seq + 1);
    }
  });
});

describe('reconnexion', () => {
  it('l’invité qui revient avec le même identifiant retrouve la partie', () => {
    const { host } = setup();
    const first = connectGuest(host, 'client-1');
    host.startGame();
    first.guestSide.close();
    expect(host.getSnapshot().guestConnected).toBe(false);

    const again = connectGuest(host, 'client-1');
    expect(host.getSnapshot().guestConnected).toBe(true);
    expect(again.guest.getSnapshot().phase).toBe('playing');
    expect(again.guest.getSnapshot().view?.seq).toBe(host.record.game?.seq);
  });

  it('l’hôte qui recharge reprend la partie sauvegardée', () => {
    const { host, saved } = setup();
    connectGuest(host, 'client-1');
    host.startGame();
    const record = saved.at(-1) as HostRecord;
    const reloaded = new HostCore(record, { persist: () => {}, newSeed: () => 1, now: () => 0 });
    const { guest } = connectGuest(reloaded, 'client-1');
    expect(guest.getSnapshot().phase).toBe('playing');
    expect(guest.getSnapshot().view?.seq).toBe(record.game?.seq);
  });

  it('un invité silencieux est considéré comme déconnecté', () => {
    const clock = { t: 0 };
    const { host } = setup(PRESETS.debutant, clock);
    const { guestSide } = connectGuest(host, 'client-1', 'Marie', clock);
    clock.t = LINK_TIMEOUT_MS + 1;
    host.heartbeat();
    expect(host.getSnapshot().guestConnected).toBe(false);
    expect(guestSide.closed).toBe(true);
  });

  it('l’invité détecte un hôte silencieux', () => {
    const clock = { t: 0 };
    const { host } = setup(PRESETS.debutant, clock);
    const { guest } = connectGuest(host, 'client-1', 'Marie', clock);
    expect(guest.heartbeat()).toBe(false);
    clock.t = LINK_TIMEOUT_MS + 1;
    expect(guest.heartbeat()).toBe(true);
  });

  it('un départ volontaire (BYE) est vu immédiatement des deux côtés', () => {
    const { host } = setup();
    const a = connectGuest(host, 'client-1');
    a.guest.leave();
    expect(host.getSnapshot().guestConnected).toBe(false);

    const b = connectGuest(host, 'client-1');
    expect(b.guest.getSnapshot().connected).toBe(true);
    host.leave();
    expect(b.guest.getSnapshot().connected).toBe(false);
    expect(b.guestSide.closed).toBe(true);
  });

  it('un coup tenté sans connexion est signalé', () => {
    const guest = new GuestCore({ code: 'ABCDEF', name: 'M', clientId: 'c' });
    guest.act({ type: 'DRAW' });
    expect(guest.getSnapshot().rejection?.error.message).toContain('Connexion perdue');
  });
});

describe('revanche', () => {
  it('la nouvelle donne démarre quand les deux ont accepté', () => {
    const { host } = setup();
    const { guest } = connectGuest(host);
    host.startGame();
    // On force la fin de partie.
    const ended = { ...(host.record.game as GameState), status: 'won' as const, winner: HOST_PLAYER };
    (host as unknown as { save(r: HostRecord): void }).save({ ...host.record, game: ended });

    host.offerRematch('host');
    expect(guest.getSnapshot().rematch).toEqual({ host: true, guest: false });
    expect(host.record.round).toBe(1);

    guest.offerRematch();
    expect(host.record.round).toBe(2);
    expect(host.record.game?.status).toBe('playing');
    // Le perdant (l'invité) commence.
    expect(host.record.game?.current).toBe(GUEST_PLAYER);
    const g = guest.getSnapshot();
    expect(g.round).toBe(2);
    expect(g.view?.status).toBe('playing');
    expect(g.rematch).toEqual({ host: false, guest: false });
  });
});

describe('score de la soirée', () => {
  it('chaque victoire est comptée une fois et transmise à l’invité', () => {
    const { host, saved } = setup();
    const { guest } = connectGuest(host);
    host.startGame();
    // On amène l'hôte au bord de la victoire : une seule carte en crapette, talon et défausse vides.
    const g = host.record.game as GameState;
    const five = { id: '0-H-5', suit: 'H', rank: 5, deck: 0 } as const;
    const six = { id: '1-S-6', suit: 'S', rank: 6, deck: 1 } as const;
    const nearWin: GameState = {
      ...g,
      current: HOST_PLAYER,
      house: g.house.map((col, i) => (i === 0 ? [six] : col.filter((c) => c.rank !== 1))),
      players: [{ ...g.players[0], crapette: [five], talon: [], discard: [], drawn: null }, g.players[1]],
    };
    (host as unknown as { save(r: HostRecord): void }).save({ ...host.record, game: nearWin });
    host.act({ type: 'MOVE', from: { zone: 'crapette' }, to: { zone: 'house', col: 0 } });
    expect(host.record.game?.status).toBe('won');
    expect(host.record.score).toEqual([1, 0]);
    expect(guest.getSnapshot().score).toEqual([1, 0]);
    expect(saved.at(-1)?.score).toEqual([1, 0]);
    // Revanche : le score est conservé.
    host.offerRematch('host');
    guest.offerRematch();
    expect(host.record.score).toEqual([1, 0]);
    expect(host.record.round).toBe(2);
  });
});

describe('réactions rapides', () => {
  it('passent dans les deux sens, avec un anti-spam', () => {
    const clock = { t: 0 };
    const { host } = setup(PRESETS.debutant, clock);
    const { guest } = connectGuest(host, 'client-1', 'Marie', clock);
    host.react('clap');
    expect(guest.getSnapshot().reaction).toMatchObject({ from: HOST_PLAYER, id: 'clap' });
    guest.react('gg');
    expect(host.getSnapshot().reaction).toMatchObject({ from: GUEST_PLAYER, id: 'gg' });
    // Une seconde réaction immédiate est ignorée par l'hôte.
    const before = host.getSnapshot().reaction;
    guest.react('lol');
    expect(host.getSnapshot().reaction).toBe(before);
    clock.t += 2000;
    guest.react('lol');
    expect(host.getSnapshot().reaction).toMatchObject({ id: 'lol' });
  });

  it('une réaction hors liste est refusée par le protocole', () => {
    expect(parseMessage({ v: PROTOCOL_VERSION, type: 'REACTION', payload: { id: 'insulte' } }).ok).toBe(false);
    expect(parseMessage(message('REACTION', { id: 'fire' })).ok).toBe(true);
  });
});