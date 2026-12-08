import type { ReactNode } from 'react';
import type { PlayerId } from '../engine';
import { useSettings } from '../app/settings';
import { ReactionBubble } from './Reactions';
import type { GameSession } from '../app/session/types';
import { Card } from './Card';
import { EmptySlot, FlipCard, Pile, pileLabel } from './Pile';

interface PlayerZoneProps {
  readonly session: GameSession;
  readonly player: PlayerId;
  readonly position: 'top' | 'bottom';
  /** Demande d'indice (affiché seulement pour le joueur qui agit, si les règles le permettent). */
  readonly onHint?: () => void;
  /** Élément supplémentaire dans les boutons (bouton « Réagir » du joueur local). */
  readonly extraAction?: ReactNode;
}

/** Les piles d'un joueur (crapette, talon, carte retournée, défausse), ses compteurs et ses boutons. */
export function PlayerZone({ session, player, position, onHint, extraAction }: PlayerZoneProps) {
  const { settings } = useSettings();
  const { view, actor, send } = session;
  const p = view.players[player];
  const playing = view.status === 'playing';
  const active = playing && view.current === player;
  const isActor = actor === player;
  const canCall = !view.rules.assistedMode && session.callers.includes(player);
  const canPass = isActor && !p.drawn && p.talonCount === 0 && p.discardCount === 0;
  // Réaction de ce joueur (celles de l'adversaire peuvent être masquées dans les réglages).
  const last = session.reactions?.last ?? null;
  const muted = settings.muteReactions && player !== view.me;
  const reaction = last && last.from === player && !muted ? last : null;
  const turnLabel = session.mode !== 'local' && player === view.me ? 'À toi !' : 'À son tour';

  return (
    <section className={`zone zone-${position}${active ? ' is-active' : ''}`} aria-label={`Jeu de ${p.name}`}>
      <div className="zone-info">
        <ReactionBubble reaction={reaction} />
        <div className="zone-name">
          <span className={`deck-dot deck-${player}`} aria-hidden="true" />
          <span className="zone-name-text">{p.name}</span>
          {active && <span className="turn-pill">{turnLabel}</span>}
        </div>
        <div className="zone-counts">
          <span title="Cartes dans la crapette">Crapette {p.crapetteCount}</span>
          <span title="Cartes dans le talon">Talon {p.talonCount}</span>
          <span title="Cartes dans la défausse">Défausse {p.discardCount}</span>
          {view.rules.allowHints && view.hintsUsed[player] > 0 && (
            <span title="Indices utilisés pendant cette partie">💡 {view.hintsUsed[player]}</span>
          )}
        </div>
      </div>

      <div className="zone-piles">
        <Pile id={`crapette-${player}`} className={`crapette${p.crapetteCount > 1 ? ' is-stacked' : ''}`} label={pileLabel(`Crapette de ${p.name}`, p.crapetteTop, p.crapetteCount)} count={p.crapetteCount}>
          {p.crapetteTop ? <FlipCard card={p.crapetteTop} /> : <EmptySlot caption="Crapette" />}
        </Pile>
        <Pile
          id={`talon-${player}`}
          className={`talon${p.talonCount > 1 ? ' is-stacked' : ''}${isActor && !p.drawn ? ' is-drawable' : ''}`}
          label={`Talon de ${p.name} : ${p.talonCount} carte${p.talonCount > 1 ? 's' : ''}${isActor ? ' (cliquer pour retourner)' : ''}`}
          count={p.talonCount}
        >
          {p.talonCount > 0 ? (
            <Card card={null} back={player} />
          ) : p.discardCount > 0 ? (
            <EmptySlot icon="↻" caption="Retourner" />
          ) : (
            <EmptySlot caption="Talon" />
          )}
        </Pile>
        <Pile id={`drawn-${player}`} className="drawn" label={p.drawn ? `Carte retournée : ${pileLabel('', p.drawn, 1)}` : 'Pas de carte retournée'}>
          {p.drawn ? <FlipCard card={p.drawn} /> : <EmptySlot />}
        </Pile>
        <Pile id={`discard-${player}`} className="discard" label={pileLabel(`Défausse de ${p.name}`, p.discardTop, p.discardCount)} count={p.discardCount}>
          {p.discardTop ? <FlipCard card={p.discardTop} /> : <EmptySlot caption="Défausse" />}
        </Pile>
      </div>

      <div className="zone-actions">
        {extraAction}
        {canCall && (
          <button
            type="button"
            className="btn btn-crapette"
            disabled={!playing || view.callsBlocked === player}
            onClick={() => send({ type: 'CALL_CRAPETTE', player })}
            title="Signaler une faute de l’adversaire"
          >
            Crapette !
          </button>
        )}
        {isActor && view.rules.allowHints && onHint && (
          <button type="button" className="btn" onClick={onHint} title="Proposer un coup (visible de l’adversaire)">
            💡 Indice
          </button>
        )}
        {isActor && view.rules.allowUndo && (
          <button type="button" className="btn" disabled={!session.canUndo} onClick={() => send({ type: 'UNDO', player })} title="Annuler le dernier coup (Ctrl+Z)">
            ↶ Annuler
          </button>
        )}
        {isActor && p.drawn && (
          <button type="button" className="btn btn-primary" onClick={() => send({ type: 'DISCARD', player })} title="Poser la carte retournée sur ta défausse et finir le tour">
            Défausser
          </button>
        )}
        {canPass && (
          <button type="button" className="btn btn-primary" onClick={() => send({ type: 'PASS', player })}>
            Passer
          </button>
        )}
      </div>
    </section>
  );
}
