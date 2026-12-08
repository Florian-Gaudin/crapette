/**
 * Logique de l'invité : il n'envoie que des INTENTIONS d'action ; c'est l'hôte qui décide
 * et lui renvoie sa vue de l'état. Les états plus anciens que le dernier reçu sont ignorés.
 * Aucune dépendance à PeerJS : la connexion arrive sous forme de `Link`.
 */
import type { ActionIntent, GameEvent, PlayerView, RuleError } from '../engine';
import { LINK_TIMEOUT_MS } from './host';
import { REACTION_COOLDOWN_MS, type ReactionEvent, type ReactionId } from '../social/reactions';
import { cleanName, message, parseMessage, PROTOCOL_VERSION, type HostHello, type Link, type Score } from './protocol';
import { Store } from './store';

export interface GuestSnapshot {
  /** connecting : en attente de l'hôte ; lobby : présenté, partie pas commencée ; refused : refus définitif. */
  readonly phase: 'connecting' | 'lobby' | 'playing' | 'refused';
  readonly connected: boolean;
  readonly host: HostHello | null;
  readonly round: number;
  readonly view: PlayerView | null;
  readonly events: { readonly list: readonly GameEvent[]; readonly nonce: number };
  readonly rejection: { readonly error: RuleError; readonly nonce: number } | null;
  readonly rematch: { readonly host: boolean; readonly guest: boolean };
  readonly refusal: string | null;
  readonly score: Score;
  readonly reaction: ReactionEvent | null;
}

export interface GuestOptions {
  readonly code: string;
  readonly name: string;
  readonly clientId: string;
}

const INCOMPATIBLE = 'Cette partie a été créée avec une autre version du jeu : rechargez la page des deux côtés.';

export class GuestCore extends Store<GuestSnapshot> {
  private link: Link | null = null;
  private lastSeen = 0;
  private nextActionId = 1;
  private nonce = 0;
  private lastHostReaction = -Infinity;

  constructor(
    private readonly options: GuestOptions,
    private readonly now: () => number = Date.now,
  ) {
    super({
      phase: 'connecting',
      connected: false,
      host: null,
      round: 0,
      view: null,
      events: { list: [], nonce: 0 },
      rejection: null,
      rematch: { host: false, guest: false },
      refusal: null,
      score: [0, 0],
      reaction: null,
    });
  }

  private update(patch: Partial<GuestSnapshot>): void {
    this.set({ ...this.getSnapshot(), ...patch });
  }

  get refused(): boolean {
    return this.getSnapshot().phase === 'refused';
  }

  /** Connexion établie : on se présente. */
  attach(link: Link): void {
    this.link = link;
    this.lastSeen = this.now();
    link.send(
      message('HELLO', {
        role: 'guest',
        name: cleanName(this.options.name, 'Invité'),
        protocol: PROTOCOL_VERSION,
        clientId: this.options.clientId,
      }),
    );
  }

  detached(): void {
    this.link = null;
    if (this.getSnapshot().connected) this.update({ connected: false });
  }

  private refuse(text: string): void {
    this.update({ phase: 'refused', connected: false, refusal: text });
    this.link?.close();
    this.link = null;
  }

  receive(raw: unknown): void {
    const parsed = parseMessage(raw);
    if (!parsed.ok) {
      if (parsed.reason === 'version') this.refuse(INCOMPATIBLE);
      return;
    }
    this.lastSeen = this.now();
    const m = parsed.message;
    const snap = this.getSnapshot();
    switch (m.type) {
      case 'HELLO': {
        if (m.payload.role !== 'host') return;
        if (m.payload.protocol !== PROTOCOL_VERSION) return this.refuse(INCOMPATIBLE);
        const phase = snap.view && m.payload.started ? 'playing' : 'lobby';
        this.update({ host: m.payload, connected: true, phase: snap.phase === 'playing' ? 'playing' : phase, score: m.payload.score });
        return;
      }
      case 'STATE': {
        const { round, seq, view, events, score } = m.payload;
        // Un état plus ancien (ou déjà reçu) est ignoré.
        if (round < snap.round || (round === snap.round && snap.view !== null && seq <= snap.view.seq)) return;
        const newRound = round !== snap.round;
        this.update({
          phase: 'playing',
          round,
          view,
          events: { list: newRound ? [] : events, nonce: ++this.nonce },
          rejection: null,
          rematch: newRound ? { host: false, guest: false } : snap.rematch,
          score,
        });
        return;
      }
      case 'ACTION_REJECTED':
        this.update({ rejection: { error: m.payload.error, nonce: ++this.nonce } });
        return;
      case 'PING':
        this.link?.send(message('PONG', { t: m.payload.t }));
        return;
      case 'REMATCH_STATUS':
        this.update({ rematch: m.payload });
        return;
      case 'ERROR':
        this.refuse(m.payload.message);
        return;
      case 'REACTION': {
        const now = this.now();
        if (now - this.lastHostReaction < REACTION_COOLDOWN_MS * 0.75) return;
        this.lastHostReaction = now;
        const from = snap.host?.you === 1 ? 0 : 1;
        this.update({ reaction: { from, id: m.payload.id, nonce: ++this.nonce } });
        return;
      }
      case 'BYE': {
        // L'hôte s'en va (rechargement…) : on coupe, la reconnexion automatique prendra le relais.
        const link = this.link;
        this.detached();
        link?.close();
        return;
      }
      default:
        return;
    }
  }

  /** Envoie une intention d'action à l'hôte. */
  act(action: ActionIntent): void {
    if (!this.link) {
      this.update({
        rejection: {
          error: { code: 'INVALID_ACTION', message: 'Connexion perdue : ton coup n’a pas été envoyé. Reconnexion en cours…', ruleId: 'fin-de-tour' },
          nonce: ++this.nonce,
        },
      });
      return;
    }
    this.link.send(message('ACTION', { actionId: this.nextActionId++, action }));
  }

  /** Réaction rapide de l'invité. */
  react(id: ReactionId): void {
    if (!this.link) return;
    const me = this.getSnapshot().host?.you ?? 1;
    this.update({ reaction: { from: me, id, nonce: ++this.nonce } });
    this.link.send(message('REACTION', { id }));
  }

  /** L'invité quitte la page : on prévient l'hôte. */
  leave(): void {
    this.link?.send(message('BYE', {}));
  }

  offerRematch(): void {
    if (!this.link) return;
    // État local d'abord : la réponse de l'hôte (nouvelle donne) peut arriver aussitôt et doit primer.
    this.update({ rematch: { ...this.getSnapshot().rematch, guest: true } });
    this.link.send(message('REMATCH_OFFER', {}));
  }

  /** À appeler régulièrement. Renvoie true si l'hôte ne répond plus (le lien doit être recréé). */
  heartbeat(): boolean {
    if (!this.link) return false;
    if (this.now() - this.lastSeen > LINK_TIMEOUT_MS) return true;
    this.link.send(message('PING', { t: this.now() }));
    return false;
  }
}
