/**
 * Adaptateur PeerJS : la seule partie du code qui parle au vrai réseau.
 * - Le serveur de signalisation (PeerJS public par défaut) ne sert qu'à mettre les navigateurs en relation.
 * - Les données de jeu passent ensuite en direct (WebRTC), avec des serveurs STUN publics uniquement.
 * Tout est configurable par variables d'environnement (voir src/vite-env.d.ts) pour pointer plus tard
 * vers son propre serveur PeerJS ou ajouter un serveur TURN.
 */
import { Peer, type DataConnection, type PeerOptions } from 'peerjs';
import { hostPeerId } from './code';
import type { GuestCore } from './guest';
import type { HostCore } from './host';
import type { Link, Message } from './protocol';

const HEARTBEAT_MS = 5_000;
const CONNECT_TIMEOUT_MS = 15_000;
/** Le serveur PeerJS peut garder l'ancien identifiant quelques secondes après un rechargement. */
const HOST_RETRY_MS = 2_000;
const HOST_MAX_RETRIES = 30;

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

function iceServers(): RTCIceServer[] {
  const raw = import.meta.env.VITE_ICE_SERVERS;
  if (!raw) return DEFAULT_ICE_SERVERS;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RTCIceServer[]) : DEFAULT_ICE_SERVERS;
  } catch {
    return DEFAULT_ICE_SERVERS;
  }
}

/** Options PeerJS : serveur public par défaut, ou serveur personnel via VITE_PEER_*. */
export function peerOptions(): PeerOptions {
  const env = import.meta.env;
  const options: PeerOptions = { debug: 0, config: { iceServers: iceServers() } };
  if (env.VITE_PEER_HOST) {
    options.host = env.VITE_PEER_HOST;
    options.port = Number(env.VITE_PEER_PORT ?? 443);
    options.path = env.VITE_PEER_PATH ?? '/';
    options.secure = env.VITE_PEER_SECURE !== 'false';
    if (env.VITE_PEER_KEY) options.key = env.VITE_PEER_KEY;
  }
  return options;
}

export type PeerStatus =
  | { readonly kind: 'connecting'; readonly message?: string }
  | { readonly kind: 'online' }
  | { readonly kind: 'reconnecting'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string };

const MESSAGES = {
  offline: 'Pas de connexion internet. Le jeu en ligne reprendra dès le retour du réseau.',
  server: 'Impossible de joindre le serveur de mise en relation. Nouvelle tentative…',
  browser: 'Ce navigateur ne permet pas le jeu en ligne (WebRTC indisponible). Essaie un navigateur récent.',
  notFound: 'Aucune partie trouvée avec ce code, ou l’hôte est hors ligne. Nouvelle tentative…',
  hostGone: 'L’hôte ne répond plus. Reconnexion…',
  webrtc:
    'La connexion directe entre les deux appareils a échoué. Certains réseaux (entreprise, partage 4G) la bloquent : essayez un autre réseau, par exemple un Wi-Fi personnel.',
  slow: 'La connexion à l’hôte met trop de temps. Nouvelle tentative…',
} as const;

const SERVER_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed']);

/** Enveloppe une connexion PeerJS en `Link`. */
function linkOf(conn: DataConnection): Link {
  return {
    send: (m: Message) => {
      if (conn.open) void conn.send(m);
    },
    close: () => conn.close(),
  };
}

/** Petit gestionnaire de minuteries, tout annulable d'un coup. */
function timers() {
  const set = new Set<ReturnType<typeof setTimeout>>();
  return {
    later(fn: () => void, ms: number) {
      const t = setTimeout(() => {
        set.delete(t);
        fn();
      }, ms);
      set.add(t);
      return t;
    },
    cancel(t: ReturnType<typeof setTimeout> | null) {
      if (t !== null) {
        clearTimeout(t);
        set.delete(t);
      }
    },
    clear() {
      set.forEach(clearTimeout);
      set.clear();
    },
  };
}

// ---------------------------------------------------------------------------
// Hôte
// ---------------------------------------------------------------------------

export interface HostRunnerOptions {
  readonly core: HostCore;
  /** Code tout neuf déjà pris sur le serveur : il faut en générer un autre. */
  readonly onCodeTaken: () => void;
  readonly onStatus: (status: PeerStatus) => void;
}

/** Ouvre l'identifiant PeerJS de l'hôte et y branche la logique d'hôte. Renvoie la fonction d'arrêt. */
export function runHost({ core, onCodeTaken, onStatus }: HostRunnerOptions): () => void {
  const t = timers();
  let peer: Peer | null = null;
  let attempts = 0;
  let stopped = false;

  const open = () => {
    if (stopped) return;
    if (!navigator.onLine) {
      onStatus({ kind: 'failed', message: MESSAGES.offline });
      return;
    }
    onStatus(attempts === 0 ? { kind: 'connecting' } : { kind: 'reconnecting', message: `Reprise de la partie… (tentative ${attempts + 1})` });
    const p = new Peer(hostPeerId(core.record.code), peerOptions());
    peer = p;

    p.on('open', () => {
      attempts = 0;
      core.markRegistered();
      onStatus({ kind: 'online' });
    });

    p.on('connection', (conn) => {
      const link = linkOf(conn);
      conn.on('data', (data) => core.receive(link, data));
      conn.on('close', () => core.disconnected(link));
      conn.on('error', () => core.disconnected(link));
    });

    p.on('disconnected', () => {
      if (stopped || p.destroyed) return;
      onStatus({ kind: 'reconnecting', message: MESSAGES.server });
      t.later(() => {
        if (!stopped && !p.destroyed && p.disconnected) p.reconnect();
      }, 3_000);
    });

    p.on('error', (err) => {
      if (stopped) return;
      if (err.type === 'unavailable-id') {
        p.destroy();
        // Code tout neuf : après deux essais, on considère qu'il appartient à quelqu'un d'autre.
        if (core.record.fresh && attempts >= 2) {
          onCodeTaken();
          return;
        }
        attempts++;
        if (attempts > HOST_MAX_RETRIES) {
          onStatus({ kind: 'failed', message: 'Impossible de reprendre ce code de partie pour le moment. Réessaie dans une minute.' });
          return;
        }
        t.later(open, HOST_RETRY_MS);
      } else if (SERVER_ERRORS.has(err.type)) {
        onStatus({ kind: 'reconnecting', message: navigator.onLine ? MESSAGES.server : MESSAGES.offline });
        if (p.destroyed) t.later(open, 3_000);
      } else if (err.type === 'browser-incompatible') {
        onStatus({ kind: 'failed', message: MESSAGES.browser });
      }
    });
  };

  const heartbeat = setInterval(() => core.heartbeat(), HEARTBEAT_MS);
  const onOnline = () => {
    if (!peer || peer.destroyed) open();
    else if (peer.disconnected) peer.reconnect();
  };
  // Onglet fermé ou rechargé : on prévient l'invité tout de suite.
  const onLeave = () => core.leave();
  window.addEventListener('online', onOnline);
  window.addEventListener('pagehide', onLeave);
  open();

  return () => {
    stopped = true;
    core.leave();
    clearInterval(heartbeat);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('pagehide', onLeave);
    t.clear();
    peer?.destroy();
  };
}

// ---------------------------------------------------------------------------
// Invité
// ---------------------------------------------------------------------------

export interface GuestRunnerOptions {
  readonly code: string;
  readonly core: GuestCore;
  readonly onStatus: (status: PeerStatus) => void;
}

/** Se connecte à l'hôte et se reconnecte automatiquement. Renvoie la fonction d'arrêt. */
export function runGuest({ code, core, onStatus }: GuestRunnerOptions): () => void {
  const t = timers();
  let peer: Peer | null = null;
  let conn: DataConnection | null = null;
  let attempts = 0;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const scheduleRetry = (text: string) => {
    if (stopped || core.refused || retry !== null) return;
    attempts++;
    onStatus({ kind: 'reconnecting', message: text });
    const delay = Math.min(10_000, 1_000 * 2 ** Math.min(attempts, 3));
    retry = t.later(() => {
      retry = null;
      if (!peer || peer.destroyed) startPeer();
      else if (peer.disconnected) peer.reconnect();
      else connect();
    }, delay);
  };

  const dropConnection = () => {
    const c = conn;
    conn = null;
    if (c) {
      core.detached();
      c.close();
    }
  };

  const connect = () => {
    if (stopped || core.refused || !peer) return;
    dropConnection();
    const c = peer.connect(hostPeerId(code), { reliable: true, serialization: 'json' });
    conn = c;
    const timeout = t.later(() => {
      if (conn === c && !c.open) {
        dropConnection();
        scheduleRetry(MESSAGES.slow);
      }
    }, CONNECT_TIMEOUT_MS);

    c.on('open', () => {
      if (conn !== c) return;
      t.cancel(timeout);
      attempts = 0;
      core.attach(linkOf(c));
      onStatus({ kind: 'online' });
    });
    c.on('data', (data) => {
      if (conn === c) core.receive(data);
    });
    c.on('close', () => {
      if (conn !== c) return;
      conn = null;
      core.detached();
      scheduleRetry(MESSAGES.hostGone);
    });
    c.on('iceStateChanged', (state) => {
      if (conn === c && state === 'failed') {
        dropConnection();
        scheduleRetry(MESSAGES.webrtc);
      }
    });
  };

  const startPeer = () => {
    if (stopped) return;
    if (!navigator.onLine) {
      onStatus({ kind: 'failed', message: MESSAGES.offline });
      return;
    }
    peer?.destroy();
    const p = new Peer(peerOptions());
    peer = p;
    p.on('open', () => connect());
    p.on('disconnected', () => {
      if (!stopped && !p.destroyed && !conn?.open) scheduleRetry(MESSAGES.server);
    });
    p.on('error', (err) => {
      if (stopped || peer !== p) return;
      if (err.type === 'peer-unavailable') {
        dropConnection();
        scheduleRetry(MESSAGES.notFound);
      } else if (SERVER_ERRORS.has(err.type)) {
        if (!conn?.open) scheduleRetry(navigator.onLine ? MESSAGES.server : MESSAGES.offline);
      } else if (err.type === 'browser-incompatible') {
        onStatus({ kind: 'failed', message: MESSAGES.browser });
      } else if (err.type === 'webrtc') {
        dropConnection();
        scheduleRetry(MESSAGES.webrtc);
      }
    });
  };

  const heartbeat = setInterval(() => {
    if (core.heartbeat()) {
      dropConnection();
      scheduleRetry(MESSAGES.hostGone);
    }
  }, HEARTBEAT_MS);
  const onOnline = () => {
    if (retry !== null) {
      t.cancel(retry);
      retry = null;
    }
    if (!conn?.open) startPeer();
  };
  const onLeave = () => core.leave();
  window.addEventListener('online', onOnline);
  window.addEventListener('pagehide', onLeave);
  onStatus({ kind: 'connecting' });
  startPeer();

  return () => {
    stopped = true;
    core.leave();
    clearInterval(heartbeat);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('pagehide', onLeave);
    t.clear();
    conn?.close();
    peer?.destroy();
  };
}
