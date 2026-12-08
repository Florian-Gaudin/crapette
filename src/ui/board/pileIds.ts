import type { PlayerId, Slot, Source, Target } from '../../engine';

/**
 * Identifiant ABSOLU d'une pile affichée (indépendant du joueur qui agit).
 * Les sources et destinations du moteur sont RELATIVES au joueur qui agit :
 * ces fonctions font la conversion dans les deux sens.
 */
export type PileId =
  | `crapette-${PlayerId}`
  | `talon-${PlayerId}`
  | `drawn-${PlayerId}`
  | `discard-${PlayerId}`
  | `house-${Slot}`
  | `foundation-${Slot}`;

type PileKind = 'crapette' | 'talon' | 'drawn' | 'discard' | 'house' | 'foundation';

export function parsePileId(id: string): { kind: PileKind; n: number } | null {
  const m = /^(crapette|talon|drawn|discard|house|foundation)-(\d)$/.exec(id);
  if (!m) return null;
  const kind = m[1] as PileKind;
  const n = Number(m[2]);
  const max = kind === 'house' || kind === 'foundation' ? 7 : 1;
  return n <= max ? { kind, n } : null;
}

export const isPileId = (id: string): id is PileId => parsePileId(id) !== null;

/** Source correspondant à la pile pour le joueur `actor`, ou null (pile adverse, talon, défausse…). */
export function sourceOf(pile: PileId, actor: PlayerId): Source | null {
  const p = parsePileId(pile);
  if (!p) return null;
  switch (p.kind) {
    case 'crapette':
      return p.n === actor ? { zone: 'crapette' } : null;
    case 'drawn':
      return p.n === actor ? { zone: 'drawn' } : null;
    case 'house':
      return { zone: 'house', col: p.n as Slot };
    default:
      return null;
  }
}

/** Destination correspondant à la pile pour le joueur `actor`, ou null. */
export function targetOf(pile: PileId, actor: PlayerId): Target | null {
  const p = parsePileId(pile);
  if (!p) return null;
  switch (p.kind) {
    case 'foundation':
      return { zone: 'foundation', index: p.n as Slot };
    case 'house':
      return { zone: 'house', col: p.n as Slot };
    case 'crapette':
      return p.n !== actor ? { zone: 'opponentCrapette' } : null;
    case 'discard':
      return p.n !== actor ? { zone: 'opponentDiscard' } : null;
    default:
      return null;
  }
}

export function pileOfSource(source: Source, actor: PlayerId): PileId {
  switch (source.zone) {
    case 'crapette':
      return `crapette-${actor}`;
    case 'drawn':
      return `drawn-${actor}`;
    case 'house':
      return `house-${source.col}`;
  }
}

export function pileOfTarget(target: Target, actor: PlayerId): PileId {
  const opp: PlayerId = actor === 0 ? 1 : 0;
  switch (target.zone) {
    case 'foundation':
      return `foundation-${target.index}`;
    case 'house':
      return `house-${target.col}`;
    case 'opponentCrapette':
      return `crapette-${opp}`;
    case 'opponentDiscard':
      return `discard-${opp}`;
  }
}
