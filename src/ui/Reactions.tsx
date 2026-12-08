import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { REACTION_BUBBLE_MS, REACTION_COOLDOWN_MS, REACTIONS, reactionLabel, type ReactionEvent, type ReactionId } from '../social/reactions';

/** Bouton « Réagir » et sa palette (emojis + messages tout faits). Anti-spam : une réaction toutes les 2 s. */
export function ReactionPicker({ onSend }: { onSend: (id: ReactionId) => void }) {
  const [open, setOpen] = useState(false);
  const [cooling, setCooling] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Fermer la palette en cliquant ailleurs.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  const send = (id: ReactionId) => {
    if (cooling) return;
    onSend(id);
    setOpen(false);
    setCooling(true);
    setTimeout(() => setCooling(false), REACTION_COOLDOWN_MS);
  };

  return (
    <div className="reaction-picker" ref={root}>
      <button
        type="button"
        className="hud-btn hud-icon"
        onClick={() => setOpen((o) => !o)}
        disabled={cooling}
        aria-expanded={open}
        aria-label="Réagir"
        title={cooling ? 'Patiente un instant…' : 'Envoyer une réaction'}
      >
        <Icon name="smile" />
      </button>
      {open && (
        <div className="reaction-palette" role="menu" aria-label="Réactions">
          {REACTIONS.map((r) => (
            <button key={r.id} type="button" role="menuitem" className={`reaction-choice${r.label.length > 2 ? ' is-text' : ''}`} onClick={() => send(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Bulle animée près de la zone du joueur qui a réagi ; disparaît après 3 secondes. */
export function ReactionBubble({ reaction }: { reaction: ReactionEvent | null }) {
  const [shown, setShown] = useState<ReactionEvent | null>(null);
  useEffect(() => {
    if (!reaction) return;
    setShown(reaction);
    const t = setTimeout(() => setShown(null), REACTION_BUBBLE_MS);
    return () => clearTimeout(t);
  }, [reaction]);
  if (!shown) return null;
  const label = reactionLabel(shown.id);
  return (
    <span key={shown.nonce} className={`reaction-bubble${label.length > 2 ? ' is-text' : ''}`} role="status">
      {label}
    </span>
  );
}
