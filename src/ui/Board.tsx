import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { other, type Slot } from '../engine';
import { hintFor, type Hint } from '../ai/hint';
import type { GameSession } from '../app/session/types';
import { BoardContext, type BoardContextValue, type BoardGuide } from './board/BoardContext';
import type { PileId } from './board/pileIds';
import { useBoardInteraction } from './board/useBoardInteraction';
import { useFlip } from './board/useFlip';
import { Card } from './Card';
import { EndOverlay } from './EndOverlay';
import { eventMessages } from './eventText';
import { FoundationPile, HouseColumn } from './Pile';
import { PlayerZone } from './PlayerZone';
import { useRulesUi } from './rules/RulesContext';
import { useSettings } from '../app/settings';
import { useGameFeedback } from '../feedback/useGameFeedback';
import { useGameHistory } from '../app/useGameHistory';
import { ReactionPicker } from './Reactions';
import { Icon } from './Icon';
import { ToastStack, useToasts } from './Toasts';

const ROWS: readonly (readonly [Slot, Slot, Slot, Slot])[] = [
  [0, 0, 1, 4],
  [1, 2, 3, 5],
  [2, 4, 5, 6],
  [3, 6, 7, 7],
];

interface BoardProps {
  readonly session: GameSession;
  readonly onExit: () => void;
  /** Indicateur de connexion (jeu en ligne). */
  readonly status?: ReactNode;
  /** Coup à mettre en valeur (tutoriel, indice). */
  readonly guide?: BoardGuide | null;
  /** Masque l'écran de fin (le tutoriel gère sa propre fin). */
  readonly hideEndOverlay?: boolean;
  /** Panneau d'accompagnement (coach du tutoriel), intégré à la mise en page du plateau. */
  readonly aside?: ReactNode;
}

/**
 * Plateau de jeu, vu depuis `view.me` (en bas). Indépendant du mode de jeu :
 * tout passe par la GameSession (vue, joueur qui agit, envoi d'actions).
 */
export function Board({ session, onExit, status, guide = null, hideEndOverlay = false, aside }: BoardProps) {
  const { view, actor, send } = session;
  const interaction = useBoardInteraction(view, actor, send);
  const { toasts, push, dismiss } = useToasts();
  const [shake, setShake] = useState<{ pile: PileId; nonce: number } | null>(null);
  const rulesUi = useRulesUi();
  const settingsUi = useSettings();
  useGameFeedback(session);
  useGameHistory(session);
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, view.seq, interaction.dropOrigins);

  // Indice : mis en valeur jusqu'au prochain coup.
  const [hint, setHint] = useState<Hint | null>(null);
  useEffect(() => {
    if (view.lastAction?.type !== 'USE_HINT') setHint(null);
  }, [view.seq, view.lastAction?.type]);
  const showHint = () => {
    if (actor === null) return;
    const h = hintFor(view, actor);
    if (!h) return;
    send({ type: 'USE_HINT', player: actor });
    setHint(h);
    push('info', h.text);
  };
  const shownGuide = useMemo(() => guide ?? (hint ? { from: hint.from, to: hint.to } : null), [guide, hint]);

  // Le rappel des règles s'adapte aux règles de la partie en cours.
  const { setRules } = rulesUi;
  useEffect(() => {
    setRules(view.rules);
  }, [setRules, view.rules]);
  useEffect(() => () => setRules(null), [setRules]);

  // Coup refusé : message lisible avec un lien « Pourquoi ? » + tremblement de la carte concernée.
  const rejection = session.rejection;
  useEffect(() => {
    if (!rejection) return;
    const ruleId = rejection.error.ruleId;
    push('error', rejection.error.message, { label: 'Pourquoi ?', onClick: () => rulesUi.open(ruleId) });
    const pile = interaction.lastAttempt.current;
    if (pile) setShake({ pile, nonce: rejection.nonce });
    const t = setTimeout(() => setShake(null), 450);
    return () => clearTimeout(t);
    // Seul le nonce déclenche l'effet (nouveau refus).
  }, [rejection?.nonce]);

  // Événements : messages (« Crapette ! », tour suivant…).
  const events = session.events;
  useEffect(() => {
    for (const m of eventMessages(events.list, view, session.mode, session.addressAsYou)) push(m.kind, m.text);
    // Seul le nonce déclenche l'effet (nouveaux événements).
  }, [events.nonce]);

  // Raccourcis clavier : Ctrl/Cmd+Z pour annuler, Échap pour désélectionner.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && actor !== null && session.canUndo) {
        e.preventDefault();
        send({ type: 'UNDO', player: actor });
      } else if (e.key === 'Escape') {
        interaction.clearSelection();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actor, interaction, send, session.canUndo]);

  const context = useMemo<BoardContextValue>(
    () => ({
      selected: interaction.selected,
      targets: interaction.targets,
      hover: interaction.hover,
      dragging: interaction.drag?.pile ?? null,
      shake,
      guide: shownGuide,
      onPileKeyDown: interaction.onPileKeyDown,
    }),
    [interaction.selected, interaction.targets, interaction.hover, interaction.drag?.pile, shake, shownGuide, interaction.onPileKeyDown],
  );

  const bottom = view.me;
  const top = other(view.me);
  const drag = interaction.drag;

  return (
    <BoardContext.Provider value={context}>
      <div ref={root} className={`board${drag ? ' is-dragging' : ''}${aside ? ' has-aside' : ''}`} data-seq={view.seq} onPointerDown={interaction.onPointerDown}>
        <header className="board-bar">
          <div className="bar-side">
            <button type="button" className="hud-btn hud-icon" onClick={onExit} aria-label="Accueil" title="Retour à l’accueil (la partie est sauvegardée)">
              <Icon name="home" />
            </button>
            <span className="bar-title">Crapette</span>
            <span className="bar-turn">Tour {view.turn}</span>
          </div>
          {session.score && (
            <div className="score-pill" title="Score de la soirée">
              <span className="score-name">{view.players[bottom].name}</span>
              <span className="score-digits">
                <span className="score-me">{session.score[bottom]}</span>
                <span className="score-sep">–</span>
                <span className="score-opp">{session.score[top]}</span>
              </span>
              <span className="score-name">{view.players[top].name}</span>
            </div>
          )}
          <div className="bar-side bar-end">
            {status}
            <button type="button" className="hud-btn hud-icon" onClick={() => rulesUi.open()} aria-label="Règles" title="Rappel des règles (la partie continue)">
              <Icon name="help" />
            </button>
            <button type="button" className="hud-btn hud-icon" onClick={settingsUi.open} aria-label="Réglages" title="Réglages">
              <Icon name="settings" />
            </button>
          </div>
        </header>

        <PlayerZone session={session} player={top} position="top" onHint={showHint} />

        <div className="center" role="group" aria-label="Maison et fondations">
          <div className="tray" aria-hidden="true" />
          {ROWS.map(([left, f1, f2, right]) => (
            <div className="center-row" key={left}>
              <HouseColumn index={left} cards={view.house[left] ?? []} align="end" />
              <FoundationPile index={f1} cards={view.foundations[f1] ?? []} />
              <FoundationPile index={f2} cards={view.foundations[f2] ?? []} />
              <HouseColumn index={right} cards={view.house[right] ?? []} align="start" />
            </div>
          ))}
        </div>

        <PlayerZone
          session={session}
          player={bottom}
          position="bottom"
          onHint={showHint}
          extraAction={session.reactions ? <ReactionPicker onSend={session.reactions.send} /> : null}
        />

        {drag && (
          <div className="drag-ghost" style={{ width: drag.width, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px)` }} aria-hidden="true">
            <Card card={drag.card} />
          </div>
        )}

        {aside && <div className="board-aside">{aside}</div>}

        <ToastStack toasts={toasts} onDismiss={dismiss} />
        {!hideEndOverlay && <EndOverlay session={session} onExit={onExit} />}
      </div>
    </BoardContext.Provider>
  );
}
