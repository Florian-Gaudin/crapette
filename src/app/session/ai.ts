import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listTurnActions, viewFor, type GameState, type PlayerId, type PlayerView } from '../../engine';
import { AiClient } from '../../ai/client';
import { CALL_PROBABILITY, faultToCall } from '../../ai/crapette';
import type { AiLevel } from '../../ai/players';
import { signature } from '../../ai/sim';
import { saveAiGame } from '../../storage/ai';
import { scoreKey, useSessionScore } from '../../storage/score';
import type { ReactionEvent, ReactionId } from '../../social/reactions';
import { useLocalSession, type LocalSession } from './local';

export const HUMAN: PlayerId = 0;
export const COMPUTER: PlayerId = 1;
const HUMANS: readonly PlayerId[] = [HUMAN];

/** Délai avant chaque coup de l'IA, pour que le joueur puisse suivre. */
const MOVE_DELAY: readonly [number, number] = [300, 700];
/** Temps de réaction avant de crier « Crapette ! ». */
const CALL_DELAY: readonly [number, number] = [600, 1100];

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

/** Partie contre l'ordinateur : l'humain en bas, l'IA (dans un Web Worker) en haut. */
export function useAiGame(initial: GameState, level: AiLevel): LocalSession {
  const persist = useCallback((game: GameState) => saveAiGame({ v: 1, level, game }), [level]);
  const session = useLocalSession(initial, { persist, humans: HUMANS });
  const { game, apply } = session;
  const [client] = useState(() => new AiClient());
  const visited = useRef<{ turn: number; seen: Set<string> }>({ turn: 0, seen: new Set() });
  const previousView = useRef<PlayerView | null>(null);

  useEffect(() => () => client.dispose(), [client]);

  // Tour de l'IA : elle réfléchit (Web Worker), attend un peu, puis joue.
  useEffect(() => {
    if (game.status !== 'playing' || game.current !== COMPUTER) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const view = viewFor(game, COMPUTER);
    if (visited.current.turn !== game.turn) visited.current = { turn: game.turn, seen: new Set() };
    visited.current.seen.add(signature(view));
    const started = performance.now();

    client
      .choose(view, COMPUTER, level, [...visited.current.seen], (game.seed ^ game.seq) >>> 0)
      .catch(() => listTurnActions(view, COMPUTER)[0]) // repli très improbable
      .then((action) => {
        if (cancelled || !action) return;
        const wait = Math.max(0, between(MOVE_DELAY) - (performance.now() - started));
        timer = setTimeout(() => {
          if (!cancelled) apply(action);
        }, wait);
      });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [game, level, client, apply]);

  // Surveillance des fautes du joueur : « Crapette ! » après un temps de réaction.
  useEffect(() => {
    const view = viewFor(game, COMPUTER);
    const before = previousView.current;
    previousView.current = view;
    if (!before || !faultToCall(before, view, COMPUTER)) return;
    if (Math.random() > CALL_PROBABILITY[level]) return; // le niveau facile « oublie » parfois
    // Si le joueur rejoue avant la fin du délai, l'effet est annulé : trop tard pour crier.
    const t = setTimeout(() => apply({ type: 'CALL_CRAPETTE', player: COMPUTER }), between(CALL_DELAY));
    return () => clearTimeout(t);
  }, [game, level, apply]);

  // Score de la soirée contre cet ordinateur.
  const score = useSessionScore(scoreKey('ai', [game.players[0].name, game.players[1].name]), game);

  // Réactions : celles du joueur, et celles de l'ordinateur, qui réagit parfois.
  const [reaction, setReaction] = useState<ReactionEvent | null>(null);
  const reactionNonce = useRef(0);
  const react = useCallback((from: PlayerId, id: ReactionId) => setReaction({ from, id, nonce: ++reactionNonce.current }), []);
  // Ces minuteries ne dépendent pas des coups suivants (l'IA rejoue vite) : on ne les annule qu'en quittant.
  const reactionTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = reactionTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);
  const events = session.events;
  useEffect(() => {
    for (const e of events.list) {
      let id: ReactionId | null = null;
      let chance = 0;
      if (e.type === 'CRAPETTE_CALLED' && e.justified) [id, chance] = e.caller === HUMAN ? ['sweat', 0.8] : ['lol', 0.4];
      else if (e.type === 'GAME_WON') [id, chance] = e.winner === HUMAN ? ['gg', 0.9] : ['fire', 0.6];
      if (id && Math.random() < chance) {
        const chosen = id;
        const t = setTimeout(() => {
          reactionTimers.current.delete(t);
          react(COMPUTER, chosen);
        }, between([500, 900]));
        reactionTimers.current.add(t);
        return;
      }
    }
  }, [events, react]);
  // L'ordinateur répond parfois à « Bonne chance ! » et à « Bien joué ! ».
  useEffect(() => {
    if (reaction?.from !== HUMAN || (reaction.id !== 'gl' && reaction.id !== 'gg') || Math.random() > 0.7) return;
    const answer: ReactionId = reaction.id === 'gl' ? 'gl' : 'clap';
    const t = setTimeout(() => react(COMPUTER, answer), between([900, 1500]));
    return () => clearTimeout(t);
  }, [reaction, react]);

  return useMemo(
    () => ({ ...session, score, gameId: `ai-${game.seed}`, reactions: { last: reaction, send: (id: ReactionId) => react(HUMAN, id) } }),
    [session, score, game.seed, reaction, react],
  );
}
