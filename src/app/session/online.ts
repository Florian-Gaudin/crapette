import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { viewFor, type Action, type ActionIntent } from '../../engine';
import { generateCode } from '../../network/code';
import { GuestCore, type GuestSnapshot } from '../../network/guest';
import { GUEST_PLAYER, HOST_PLAYER, HostCore, type HostRecord, type HostSnapshot } from '../../network/host';
import { runGuest, runHost, type PeerStatus } from '../../network/peer';
import { loadGuestRecord, newClientId, removeHostRecord, saveGuestRecord, saveHostRecord } from '../../storage/online';
import { randomSeed } from '../seed';
import { announceHosting, markTabAsHost } from '../tabs';
import type { GameSession } from './types';

/** Retire le joueur d'une action : sur le réseau, c'est la connexion qui désigne le joueur. */
function intentOf(action: Action): ActionIntent {
  const { player: _player, ...intent } = action;
  return intent as ActionIntent;
}

// ---------------------------------------------------------------------------
// Hôte
// ---------------------------------------------------------------------------

export interface HostGame {
  readonly snapshot: HostSnapshot;
  readonly status: PeerStatus;
  /** Null tant que la partie n'a pas commencé (lobby). */
  readonly session: GameSession | null;
  readonly start: () => void;
}

/** Héberge une partie : ouvre l'identifiant PeerJS, sauvegarde à chaque action, sert l'invité. */
export function useHostGame(initial: HostRecord, onCodeChanged: (code: string) => void): HostGame {
  const [core] = useState(
    () => new HostCore(initial, { persist: saveHostRecord, newSeed: randomSeed, now: Date.now }),
  );
  const [status, setStatus] = useState<PeerStatus>({ kind: 'connecting' });
  const snapshot = useSyncExternalStore(core.subscribe, core.getSnapshot);

  useEffect(() => {
    const code = core.record.code;
    markTabAsHost(code);
    const stopAnnounce = announceHosting(code);
    const stop = runHost({
      core,
      onStatus: setStatus,
      onCodeTaken: () => {
        // Collision (très rare) sur un code tout neuf : on en prend un autre.
        const next = generateCode();
        saveHostRecord({ ...core.record, code: next });
        removeHostRecord(code);
        onCodeChanged(next);
      },
    });
    return () => {
      stop();
      stopAnnounce();
    };
  }, [core, onCodeChanged]);

  const { record } = snapshot;
  const game = record.game;
  const session = useMemo<GameSession | null>(() => {
    if (!game) return null;
    const view = viewFor(game, HOST_PLAYER);
    return {
      mode: 'online',
      view,
      actor: game.status === 'playing' && game.current === HOST_PLAYER ? HOST_PLAYER : null,
      callers: [HOST_PLAYER],
      canUndo: view.canUndo,
      rejection: snapshot.rejection,
      events: snapshot.events,
      send: (action) => core.act(intentOf(action)),
      rematch: () => core.offerRematch('host'),
      rematchState: { mine: record.rematch.host, theirs: record.rematch.guest },
      score: record.score,
      gameId: `online-${record.code}-${record.round}`,
      reactions: { last: snapshot.reaction, send: (id) => core.react(id) },
    };
  }, [core, game, record.code, record.round, record.rematch, record.score, snapshot.events, snapshot.rejection, snapshot.reaction]);

  return { snapshot, status, session, start: () => core.startGame() };
}

// ---------------------------------------------------------------------------
// Invité
// ---------------------------------------------------------------------------

export interface GuestGame {
  readonly snapshot: GuestSnapshot;
  readonly status: PeerStatus;
  readonly session: GameSession | null;
}

/** Rejoint la partie `code` et s'y reconnecte automatiquement. */
export function useGuestGame(code: string, name: string): GuestGame {
  const [core] = useState(() => {
    const saved = loadGuestRecord(code);
    const clientId = saved?.clientId ?? newClientId();
    saveGuestRecord(code, { clientId, name });
    return new GuestCore({ code, name, clientId });
  });
  const [status, setStatus] = useState<PeerStatus>({ kind: 'connecting' });
  const snapshot = useSyncExternalStore(core.subscribe, core.getSnapshot);

  useEffect(() => runGuest({ code, core, onStatus: setStatus }), [code, core]);

  const { view } = snapshot;
  const session = useMemo<GameSession | null>(() => {
    if (!view) return null;
    return {
      mode: 'online',
      view,
      actor: view.status === 'playing' && view.current === GUEST_PLAYER && snapshot.connected ? GUEST_PLAYER : null,
      callers: [GUEST_PLAYER],
      canUndo: view.canUndo,
      rejection: snapshot.rejection,
      events: snapshot.events,
      send: (action) => core.act(intentOf(action)),
      rematch: () => core.offerRematch(),
      rematchState: { mine: snapshot.rematch.guest, theirs: snapshot.rematch.host },
      score: snapshot.score,
      gameId: `online-${code}-${snapshot.round}`,
      reactions: { last: snapshot.reaction, send: (id) => core.react(id) },
    };
  }, [core, code, view, snapshot.connected, snapshot.round, snapshot.rejection, snapshot.events, snapshot.rematch, snapshot.score, snapshot.reaction]);

  return { snapshot, status, session };
}
