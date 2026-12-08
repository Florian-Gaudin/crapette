/**
 * Logique de l'hôte : il détient l'état complet et fait autorité.
 * Il valide chaque action (les siennes comme celles de l'invité) avec le même moteur,
 * puis envoie à l'invité la VUE de l'état qui lui est destinée (cartes cachées masquées).
 * Aucune dépendance à PeerJS : les connexions arrivent sous forme de `Link`.
 */
import {
  applyAction,
  createGame,
  createRematch,
  viewFor,
  type Action,
  type ActionIntent,
  type GameEvent,
  type GameState,
  type PlayerId,
  type RuleError,
  type RulesConfig,
} from '../engine';
import { REACTION_COOLDOWN_MS, type ReactionEvent, type ReactionId } from '../social/reactions';
import { cleanName, message, parseMessage, PROTOCOL_VERSION, type GuestHello, type Link, type Score } from './protocol';
import { Store } from './store';

export const HOST_PLAYER: PlayerId = 0;
export const GUEST_PLAYER: PlayerId = 1;
/** Sans nouvelles de l'invité pendant ce délai, on le considère déconnecté. */
export const LINK_TIMEOUT_MS = 15_000;

/** Ce que l'hôte sauvegarde dans localStorage (clé par code de partie). */
export interface HostRecord {
  readonly v: 1;
  readonly code: string;
  readonly hostName: string;
  readonly rules: RulesConfig;
  /** Vrai tant que l'identifiant PeerJS n'a jamais été obtenu : un nouveau code reste possible. */
  readonly fresh: boolean;
  readonly guest: { readonly clientId: string; readonly name: string } | null;
  readonly game: GameState | null;
  /** Numéro de donne (0 = pas encore commencée). */
  readonly round: number;
  readonly rematch: { readonly host: boolean; readonly guest: boolean };
  /** Score de la soirée (victoires de l'hôte, de l'invité). */
  readonly score: Score;
  /** Dernière donne déjà comptée dans le score. */
  readonly scoredRound: number;
}

export function newHostRecord(code: string, hostName: string, rules: RulesConfig): HostRecord {
  return {
    v: 1,
    code,
    hostName,
    rules,
    fresh: true,
    guest: null,
    game: null,
    round: 0,
    rematch: { host: false, guest: false },
    score: [0, 0],
    scoredRound: 0,
  };
}

export interface HostSnapshot {
  readonly record: HostRecord;
  readonly guestConnected: boolean;
  readonly events: { readonly list: readonly GameEvent[]; readonly nonce: number };
  readonly rejection: { readonly error: RuleError; readonly nonce: number } | null;
  /** Dernière réaction rapide (de l'un ou l'autre joueur). */
  readonly reaction: ReactionEvent | null;
}

export interface HostDeps {
  readonly persist: (record: HostRecord) => void;
  readonly newSeed: () => number;
  readonly now: () => number;
}

export class HostCore extends Store<HostSnapshot> {
  private guestLink: Link | null = null;
  private lastSeen = 0;
  private nonce = 0;
  private lastGuestReaction = -Infinity;

  constructor(
    record: HostRecord,
    private readonly deps: HostDeps,
  ) {
    super({ record, guestConnected: false, events: { list: [], nonce: 0 }, rejection: null, reaction: null });
  }

  get record(): HostRecord {
    return this.getSnapshot().record;
  }

  private update(patch: Partial<HostSnapshot>): void {
    this.set({ ...this.getSnapshot(), ...patch });
  }

  private save(record: HostRecord, patch: Partial<HostSnapshot> = {}): void {
    this.deps.persist(record);
    this.update({ ...patch, record });
  }

  // ------------------------------------------------------------------ réseau

  /** Message reçu sur un lien (présenté ou non). */
  receive(link: Link, raw: unknown): void {
    const parsed = parseMessage(raw);
    if (!parsed.ok) {
      if (parsed.reason === 'version') this.refuse(link, 'PROTOCOL_MISMATCH');
      return;
    }
    const m = parsed.message;
    if (m.type === 'HELLO') {
      if (m.payload.role === 'guest') this.onHello(link, m.payload);
      return;
    }
    if (link !== this.guestLink) return; // pas encore présenté : on ignore
    this.lastSeen = this.deps.now();
    switch (m.type) {
      case 'ACTION':
        this.apply(GUEST_PLAYER, m.payload.action, m.payload.actionId);
        break;
      case 'PING':
        link.send(message('PONG', { t: m.payload.t }));
        break;
      case 'RESYNC_REQUEST':
        this.sendState([]);
        break;
      case 'REMATCH_OFFER':
        this.offerRematch('guest');
        break;
      case 'REACTION': {
        // Anti-spam côté réception aussi (un client modifié ne doit pas inonder l'écran).
        const now = this.deps.now();
        if (now - this.lastGuestReaction < REACTION_COOLDOWN_MS * 0.75) break;
        this.lastGuestReaction = now;
        this.update({ reaction: { from: GUEST_PLAYER, id: m.payload.id, nonce: ++this.nonce } });
        break;
      }
      case 'BYE':
        this.guestLink = null;
        link.close();
        this.update({ guestConnected: false });
        break;
      default:
        break;
    }
  }

  private refuse(link: Link, code: 'PROTOCOL_MISMATCH' | 'GAME_FULL'): void {
    const text =
      code === 'GAME_FULL'
        ? 'Cette partie est déjà complète : deux joueurs y participent.'
        : 'Version du jeu incompatible avec celle de l’hôte : recharge la page pour mettre le jeu à jour.';
    link.send(message('ERROR', { code, message: text }));
    link.close();
  }

  private onHello(link: Link, hello: GuestHello): void {
    if (hello.protocol !== PROTOCOL_VERSION) return this.refuse(link, 'PROTOCOL_MISMATCH');
    const record = this.record;
    const known = record.guest;
    if (known && known.clientId !== hello.clientId) return this.refuse(link, 'GAME_FULL');

    // Reconnexion : la nouvelle connexion remplace l'ancienne.
    if (this.guestLink && this.guestLink !== link) this.guestLink.close();
    this.guestLink = link;
    this.lastSeen = this.deps.now();

    const name = cleanName(hello.name, 'Invité');
    if (!known || (known.name !== name && record.game === null)) {
      this.save({ ...record, guest: { clientId: hello.clientId, name } }, { guestConnected: true });
    } else {
      this.update({ guestConnected: true });
    }

    const r = this.record;
    link.send(
      message('HELLO', {
        role: 'host',
        name: r.hostName,
        protocol: PROTOCOL_VERSION,
        code: r.code,
        rules: r.rules,
        you: GUEST_PLAYER,
        started: r.game !== null,
        score: r.score,
      }),
    );
    if (r.game) {
      this.sendState([]);
      link.send(message('REMATCH_STATUS', r.rematch));
    }
  }

  /** Le lien s'est fermé (déconnexion de l'invité). */
  disconnected(link: Link): void {
    if (link !== this.guestLink) return;
    this.guestLink = null;
    this.update({ guestConnected: false });
  }

  /** À appeler régulièrement : ping, et détection d'un invité silencieux. */
  heartbeat(): void {
    const link = this.guestLink;
    if (!link) return;
    if (this.deps.now() - this.lastSeen > LINK_TIMEOUT_MS) {
      this.guestLink = null;
      link.close();
      this.update({ guestConnected: false });
      return;
    }
    link.send(message('PING', { t: this.deps.now() }));
  }

  /** Réaction rapide de l'hôte. */
  react(id: ReactionId): void {
    this.update({ reaction: { from: HOST_PLAYER, id, nonce: ++this.nonce } });
    this.guestLink?.send(message('REACTION', { id }));
  }

  /** L'hôte quitte la page : on prévient l'invité (il se reconnectera au retour de l'hôte). */
  leave(): void {
    this.guestLink?.send(message('BYE', {}));
  }

  /** L'identifiant PeerJS est obtenu : le code est désormais définitif. */
  markRegistered(): void {
    if (this.record.fresh) this.save({ ...this.record, fresh: false });
  }

  // ------------------------------------------------------------------ partie

  /** Lance la partie depuis le lobby (une fois l'invité arrivé). */
  startGame(): void {
    const r = this.record;
    if (!r.guest || r.game) return;
    const game = createGame({ seed: this.deps.newSeed(), names: [r.hostName, r.guest.name], rules: r.rules });
    this.save({ ...r, game, round: r.round + 1 }, { events: { list: [], nonce: ++this.nonce } });
    this.sendState([]);
  }

  /** Action de l'hôte lui-même. */
  act(intent: ActionIntent): void {
    this.apply(HOST_PLAYER, intent, null);
  }

  private apply(player: PlayerId, intent: ActionIntent, actionId: number | null): void {
    const game = this.record.game;
    if (!game) return;
    // Le joueur est imposé par la connexion : on ne fait jamais confiance au message.
    const action = { ...intent, player } as Action;
    const r = applyAction(game, action);
    if (!r.ok) {
      if (actionId === null) this.update({ rejection: { error: r.error, nonce: ++this.nonce } });
      else this.guestLink?.send(message('ACTION_REJECTED', { actionId, error: r.error }));
      return;
    }
    // Fin de donne : le score de la soirée est mis à jour une seule fois par donne.
    const rec = this.record;
    let score = rec.score;
    let scoredRound = rec.scoredRound;
    if (r.state.status === 'won' && r.state.winner !== null && rec.scoredRound !== rec.round) {
      score = r.state.winner === 0 ? [score[0] + 1, score[1]] : [score[0], score[1] + 1];
      scoredRound = rec.round;
    }
    this.save({ ...rec, game: r.state, score, scoredRound }, { events: { list: r.events, nonce: ++this.nonce }, rejection: null });
    this.sendState(r.events);
    if (r.state.status !== 'playing') {
      this.guestLink?.send(message('GAME_OVER', { round: this.record.round, status: r.state.status, winner: r.state.winner }));
    }
  }

  private sendState(events: readonly GameEvent[]): void {
    const r = this.record;
    if (!this.guestLink || !r.game) return;
    this.guestLink.send(message('STATE', { round: r.round, seq: r.game.seq, view: viewFor(r.game, GUEST_PLAYER), events, score: r.score }));
  }

  /** Revanche : la nouvelle donne démarre quand les deux joueurs ont accepté. */
  offerRematch(who: 'host' | 'guest'): void {
    const r = this.record;
    if (!r.game || r.game.status === 'playing') return;
    const rematch = { ...r.rematch, [who]: true };
    if (rematch.host && rematch.guest) {
      const game = createRematch(r.game, this.deps.newSeed());
      this.save({ ...r, game, round: r.round + 1, rematch: { host: false, guest: false } }, { events: { list: [], nonce: ++this.nonce } });
      this.sendState([]);
    } else {
      this.save({ ...r, rematch });
    }
    this.guestLink?.send(message('REMATCH_STATUS', this.record.rematch));
  }
}
