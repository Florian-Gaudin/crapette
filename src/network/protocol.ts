/**
 * Protocole réseau, versionné. Tout message a la forme { v, type, payload }.
 * Les données reçues du réseau ne sont jamais crues sur parole : parseMessage vérifie leur forme.
 */
import type { ActionIntent, GameEvent, PlayerId, PlayerView, RuleError, RulesConfig } from '../engine';
import { isReactionId, type ReactionId } from '../social/reactions';

/** Score de la soirée : victoires de chaque joueur depuis la création de la partie. */
export type Score = readonly [number, number];

export const PROTOCOL_VERSION = 1;
export const MAX_NAME_LENGTH = 20;

export interface GuestHello {
  readonly role: 'guest';
  readonly name: string;
  readonly protocol: number;
  /** Identifiant persistant de l'invité : permet de reconnaître une reconnexion. */
  readonly clientId: string;
}

export interface HostHello {
  readonly role: 'host';
  readonly name: string;
  readonly protocol: number;
  readonly code: string;
  readonly rules: RulesConfig;
  /** Place attribuée à l'invité. */
  readonly you: PlayerId;
  /** La partie a-t-elle commencé ? (sinon : lobby) */
  readonly started: boolean;
  readonly score: Score;
}

export interface StatePayload {
  /** Numéro de donne : augmente à chaque revanche. */
  readonly round: number;
  readonly seq: number;
  readonly view: PlayerView;
  readonly events: readonly GameEvent[];
  readonly score: Score;
}

export type ErrorCode = 'PROTOCOL_MISMATCH' | 'GAME_FULL' | 'BAD_MESSAGE';

export interface Payloads {
  HELLO: GuestHello | HostHello;
  STATE: StatePayload;
  ACTION: { readonly actionId: number; readonly action: ActionIntent };
  ACTION_REJECTED: { readonly actionId: number; readonly error: RuleError };
  PING: { readonly t: number };
  PONG: { readonly t: number };
  RESYNC_REQUEST: { readonly round: number; readonly seq: number };
  GAME_OVER: { readonly round: number; readonly status: 'won' | 'stalemate'; readonly winner: PlayerId | null };
  /** Proposition de revanche (invité -> hôte). */
  REMATCH_OFFER: Record<string, never>;
  /** Qui a accepté la revanche (hôte -> invité). */
  REMATCH_STATUS: { readonly host: boolean; readonly guest: boolean };
  ERROR: { readonly code: ErrorCode; readonly message: string };
  /** Départ volontaire (onglet fermé ou rechargé) : l'autre côté le sait tout de suite. */
  BYE: Record<string, never>;
  /** Réaction rapide (emoji ou message tout fait, dans une liste fermée). */
  REACTION: { readonly id: ReactionId };
}

export type MessageType = keyof Payloads;
export type Message = { [K in MessageType]: { readonly v: number; readonly type: K; readonly payload: Payloads[K] } }[MessageType];
export type MessageOf<K extends MessageType> = Extract<Message, { type: K }>;

export function message<K extends MessageType>(type: K, payload: Payloads[K]): MessageOf<K> {
  return { v: PROTOCOL_VERSION, type, payload } as MessageOf<K>;
}

// ---------------------------------------------------------------------------
// Lecture défensive
// ---------------------------------------------------------------------------

export type ParseResult =
  | { readonly ok: true; readonly message: Message }
  | { readonly ok: false; readonly reason: 'version'; readonly version: unknown }
  | { readonly ok: false; readonly reason: 'malformed' };

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isPlayer = (x: unknown): x is PlayerId => x === 0 || x === 1;
const isScore = (x: unknown): x is Score => Array.isArray(x) && x.length === 2 && x.every(isNum);

const ACTION_TYPES = new Set(['MOVE', 'DRAW', 'DISCARD', 'PASS', 'CALL_CRAPETTE', 'UNDO', 'USE_HINT']);

function validAction(a: unknown): boolean {
  if (!isObj(a) || !isStr(a.type) || !ACTION_TYPES.has(a.type)) return false;
  if (a.type !== 'MOVE') return true;
  // La légalité fine (zones, indices) est vérifiée par le moteur.
  return isObj(a.from) && isStr(a.from.zone) && isObj(a.to) && isStr(a.to.zone);
}

const VALIDATORS: { readonly [K in MessageType]: (p: Obj) => boolean } = {
  HELLO: (p) =>
    isStr(p.name) &&
    isNum(p.protocol) &&
    ((p.role === 'guest' && isStr(p.clientId) && p.clientId.length <= 64) ||
      (p.role === 'host' && isStr(p.code) && isObj(p.rules) && isPlayer(p.you) && typeof p.started === 'boolean' && isScore(p.score))),
  STATE: (p) => isNum(p.round) && isNum(p.seq) && isObj(p.view) && Array.isArray(p.events) && isScore(p.score),
  ACTION: (p) => isNum(p.actionId) && validAction(p.action),
  ACTION_REJECTED: (p) => isNum(p.actionId) && isObj(p.error) && isStr(p.error.message),
  PING: (p) => isNum(p.t),
  PONG: (p) => isNum(p.t),
  RESYNC_REQUEST: (p) => isNum(p.round) && isNum(p.seq),
  GAME_OVER: (p) => isNum(p.round) && (p.status === 'won' || p.status === 'stalemate') && (p.winner === null || isPlayer(p.winner)),
  REMATCH_OFFER: () => true,
  REMATCH_STATUS: (p) => typeof p.host === 'boolean' && typeof p.guest === 'boolean',
  ERROR: (p) => isStr(p.code) && isStr(p.message),
  BYE: () => true,
  REACTION: (p) => isReactionId(p.id),
};

export function parseMessage(raw: unknown): ParseResult {
  if (!isObj(raw)) return { ok: false, reason: 'malformed' };
  if (raw.v !== PROTOCOL_VERSION) return { ok: false, reason: 'version', version: raw.v };
  const type = raw.type;
  if (!isStr(type) || !(type in VALIDATORS) || !isObj(raw.payload)) return { ok: false, reason: 'malformed' };
  if (!VALIDATORS[type as MessageType](raw.payload)) return { ok: false, reason: 'malformed' };
  return { ok: true, message: raw as unknown as Message };
}

/** Pseudo nettoyé (longueur bornée, espaces normalisés). */
export function cleanName(name: string, fallback: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
  return clean || fallback;
}

/** Lien bidirectionnel vers l'autre joueur (une connexion PeerJS, ou un faux lien en test). */
export interface Link {
  send(message: Message): void;
  close(): void;
}
