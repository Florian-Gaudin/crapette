import type { ReactNode } from 'react';
import type { PlayerId } from '../engine';
import { useSettings } from '../app/settings';
import type { GameSession } from '../app/session/types';
import { Card } from './Card';
import { Icon } from './Icon';
import { EmptySlot, FlipCard, Pile, pileLabel } from './Pile';
import { ReactionBubble } from './Reactions';

interface PlayerZoneProps {
  readonly session: GameSession;
  readonly player: PlayerId;
  readonly position: 'top' | 'bottom';
  /** Demande d'indice (affiché seulement pour le joueur qui agit, si les règles le permettent). */
  readonly onHint?: () => void;
  /** Élément ajouté à la plaque du joueur (bouton « Réagir » du joueur local). */
  readonly extraAction?: ReactNode;
}

/** Une pile et son étiquette. */
function Slot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pile-slot">
      {children}
      <span className="pile-label" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}

/**
 * La zone d'un joueur : sa plaque (avatar, nom, état du tour), ses quatre piles étiquetées
 * (crapette, talon, carte retournée, défausse) et ses boutons, toujours au même endroit.
 */
export function PlayerZone({ session, player, position, onHint, extraAction }: PlayerZoneProps) {
  const { settings } = useSettings();
  const { view, actor, send } = session;
  const p = view.players[player];
  const playing = view.status === 'playing';
  const active = playing && view.current === player;
  const isActor = actor === player;
  const isMe = session.mode !== 'local' && player === view.me;
  const canCall = !view.rules.assistedMode && session.callers.includes(player);
  const canPass = isActor && !p.drawn && p.talonCount === 0 && p.discardCount === 0;
  // Réaction de ce joueur (celles de l'adversaire peuvent être masquées dans les réglages).
  const last = session.reactions?.last ?? null;
  const muted = settings.muteReactions && player !== view.me;
  const reaction = last && last.from === player && !muted ? last : null;
  const status = active ? (isMe ? 'À toi de jouer' : session.mode === 'local' ? 'À son tour' : 'Joue…') : playing ? 'En attente' : '';
  const hints = view.rules.allowHints ? view.hintsUsed[player] : 0;

  return (
    <section className={`zone zone-${position}${active ? ' is-active' : ''}`} aria-label={`Jeu de ${p.name}`}>
      <div className="plate">
        <ReactionBubble reaction={reaction} />
        <span className={`avatar deck-${player}`} aria-hidden="true">
          {(p.name.trim()[0] ?? '?').toUpperCase()}
        </span>
        <span className="plate-text">
          <span className="plate-name">{p.name}</span>
          {status && <span className={active ? 'turn-chip' : 'plate-status'}>{status}</span>}
        </span>
        {hints > 0 && (
          <span className="plate-hints" title="Indices utilisés pendant cette partie">
            <Icon name="bulb" size={14} />
            {hints}
          </span>
        )}
        {extraAction}
      </div>

      <div className="zone-piles">
        <Slot label="Crapette">
          <Pile id={`crapette-${player}`} className={`crapette${p.crapetteCount > 1 ? ' is-stacked' : ''}`} label={pileLabel(`Crapette de ${p.name}`, p.crapetteTop, p.crapetteCount)} count={p.crapetteCount}>
            {p.crapetteTop ? <FlipCard card={p.crapetteTop} /> : <EmptySlot />}
          </Pile>
        </Slot>
        <Slot label="Talon">
          <Pile
            id={`talon-${player}`}
            className={`talon${p.talonCount > 1 ? ' is-stacked' : ''}${isActor && !p.drawn ? ' is-drawable' : ''}`}
            label={`Talon de ${p.name} : ${p.talonCount} carte${p.talonCount > 1 ? 's' : ''}${isActor ? ' (toucher pour retourner)' : ''}`}
            count={p.talonCount}
          >
            {p.talonCount > 0 ? <Card card={null} back={player} /> : p.discardCount > 0 ? <EmptySlot icon="↻" /> : <EmptySlot />}
          </Pile>
        </Slot>
        <Slot label="Retournée">
          <Pile id={`drawn-${player}`} className="drawn" label={p.drawn ? `Carte retournée : ${pileLabel('', p.drawn, 1)}` : 'Pas de carte retournée'}>
            {p.drawn ? <FlipCard card={p.drawn} /> : <EmptySlot />}
          </Pile>
        </Slot>
        <Slot label="Défausse">
          <Pile id={`discard-${player}`} className="discard" label={pileLabel(`Défausse de ${p.name}`, p.discardTop, p.discardCount)} count={p.discardCount}>
            {p.discardTop ? <FlipCard card={p.discardTop} /> : <EmptySlot />}
          </Pile>
        </Slot>
      </div>

      <div className="zone-actions">
        {isActor && view.rules.allowHints && onHint && (
          <button type="button" className="hud-btn" onClick={onHint} title="Proposer un coup (visible de l’adversaire)">
            <Icon name="bulb" />
            <span className="hud-btn-label">Indice</span>
          </button>
        )}
        {isActor && view.rules.allowUndo && (
          <button type="button" className="hud-btn" disabled={!session.canUndo} onClick={() => send({ type: 'UNDO', player })} title="Annuler le dernier coup (Ctrl+Z)">
            <Icon name="undo" />
            <span className="hud-btn-label">Annuler</span>
          </button>
        )}
        {isActor && p.drawn && (
          <button type="button" className="hud-btn hud-primary" onClick={() => send({ type: 'DISCARD', player })} title="Poser la carte retournée sur ta défausse et finir le tour">
            Défausser
          </button>
        )}
        {canPass && (
          <button type="button" className="hud-btn hud-primary" onClick={() => send({ type: 'PASS', player })}>
            Passer
          </button>
        )}
        {canCall && (
          <button
            type="button"
            className="hud-btn hud-danger"
            disabled={!playing || view.callsBlocked === player}
            onClick={() => send({ type: 'CALL_CRAPETTE', player })}
            title="Signaler une faute de l’adversaire"
          >
            Crapette !
          </button>
        )}
      </div>
    </section>
  );
}
