import { useEffect, useRef } from 'react';
import type { PlayerId } from '../engine';
import { markStart, recordGame, resultFor, takeStart } from '../storage/history';
import type { GameSession } from './session/types';

/**
 * Enregistre la partie dans l'historique quand elle se termine (victoire ou partie nulle).
 * Le déclencheur est l'événement de fin de partie : il n'arrive qu'une fois, au moment où la donne
 * se termine (pas en rouvrant une partie déjà finie). L'identifiant de donne évite tout doublon.
 */
export function useGameHistory(session: GameSession): void {
  const { gameId, view, mode } = session;
  const latest = useRef(session);
  latest.current = session;

  // Début de la donne, pour en calculer la durée (conservé si la page est rechargée).
  useEffect(() => {
    if (gameId && view.status === 'playing') markStart(gameId);
  }, [gameId, view.status]);

  const events = session.events;
  useEffect(() => {
    const s = latest.current;
    if (!s.gameId) return;
    const ended = events.list.some((e) => e.type === 'GAME_WON' || e.type === 'STALEMATE');
    if (!ended) return;
    const v = s.view;
    const me = s.addressAsYou ?? (mode === 'local' ? null : v.me);
    const start = takeStart(s.gameId);
    const left = (p: PlayerId) => {
      const pl = v.players[p];
      return pl.crapetteCount + pl.talonCount + pl.discardCount + (pl.drawn ? 1 : 0);
    };
    recordGame({
      id: s.gameId,
      endedAt: Date.now(),
      durationMs: start === null ? null : Date.now() - start,
      mode: s.mode,
      players: [v.players[0].name, v.players[1].name],
      me,
      winner: v.winner,
      result: resultFor(me, v.status === 'stalemate' ? null : v.winner),
      turns: v.turn,
      remaining: [left(0), left(1)],
    });
    // Seul le nonce déclenche l'effet.
  }, [events.nonce]);
}
