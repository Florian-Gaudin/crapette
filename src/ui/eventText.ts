import type { GameEvent, PlayerId, PlayerView, PriorityRule } from '../engine';

export type ToastKind = 'info' | 'error' | 'alert';
export interface EventMessage {
  readonly kind: ToastKind;
  readonly text: string;
}

const FAULT_TEXT: Readonly<Record<PriorityRule, string>> = {
  FOUNDATION_FIRST: 'une carte pouvait aller sur une fondation',
  CRAPETTE_FIRST: 'la carte de la crapette passait avant le talon',
};

/** Messages à afficher pour une série d'événements. */
export function eventMessages(events: readonly GameEvent[], view: PlayerView, mode: 'local' | 'online' | 'ai', addressAsYou?: PlayerId): EventMessage[] {
  const name = (p: PlayerId) => view.players[p].name;
  const you = addressAsYou ?? (mode === 'local' ? null : view.me);
  const isMe = (p: PlayerId) => p === you;
  const out: EventMessage[] = [];
  for (const e of events) {
    switch (e.type) {
      case 'CRAPETTE_CALLED': {
        const caller = isMe(e.caller) ? 'Tu as' : `${name(e.caller)} a`;
        out.push(
          e.justified && e.rule
            ? { kind: 'alert', text: `« Crapette ! » ${caller} vu juste : ${FAULT_TEXT[e.rule]}. La main passe.` }
            : { kind: 'info', text: `« Crapette ! » ${caller} crié… mais il n’y avait pas de faute.` },
        );
        break;
      }
      case 'TURN_SKIPPED':
        out.push({ kind: 'info', text: `${isMe(e.player) ? 'Tu passes' : `${name(e.player)} passe`} son tour (faute sanctionnée).` });
        break;
      case 'TALON_RECYCLED':
        out.push({ kind: 'info', text: `${name(e.player)} retourne sa défausse : elle redevient son talon.` });
        break;
      case 'TURN_STARTED':
        out.push({ kind: 'info', text: isMe(e.player) ? 'À toi de jouer !' : `À ${name(e.player)} de jouer.` });
        break;
      default:
        break;
    }
  }
  return out;
}
