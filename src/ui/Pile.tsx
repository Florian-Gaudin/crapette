import { useRef, type ReactNode } from 'react';
import { cardLabel, type Card as CardModel, type Pile as PileModel, type Slot } from '../engine';
import { useBoardContext } from './board/BoardContext';
import type { PileId } from './board/pileIds';
import { useSize } from './board/useSize';
import { Card } from './Card';

interface PileProps {
  readonly id: PileId;
  readonly label: string;
  readonly className?: string;
  readonly count?: number;
  readonly children: ReactNode;
}

/** Conteneur d'une pile : cible de dépôt, état visuel (sélection, cible, tremblement). */
export function Pile({ id, label, className, count, children }: PileProps) {
  const ctx = useBoardContext();
  const isTarget = ctx.targets.has(id);
  const shaking = ctx.shake?.pile === id;
  const classes = [
    'pile',
    className,
    ctx.selected === id && 'is-selected',
    isTarget && 'is-target',
    isTarget && ctx.hover === id && 'is-hover',
    ctx.dragging === id && 'is-dragging',
    shaking && 'is-shaking',
    ctx.guide?.from === id && 'is-guide-from',
    ctx.guide?.to === id && 'is-guide-to',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} data-pile={id} role="button" tabIndex={0} aria-label={label} title={label} onKeyDown={ctx.onPileKeyDown}>
      {/* La clé change à chaque refus pour rejouer l'animation de tremblement. */}
      <div className="pile-inner" key={shaking ? `shake-${ctx.shake?.nonce}` : 'still'}>
        {children}
      </div>
      {count !== undefined && count > 0 && <span className="pile-count">{count}</span>}
    </div>
  );
}

/** Carte animable : l'identifiant permet de la suivre d'une pile à l'autre (animation FLIP). */
export function FlipCard({ card }: { card: CardModel }) {
  return (
    <div className="flip" data-card-id={card.id}>
      <Card card={card} />
    </div>
  );
}

/** Emplacement vide, en pointillés, avec une icône discrète. */
export function EmptySlot({ icon, caption }: { icon?: string; caption?: string }) {
  return (
    <div className="empty-slot">
      {icon && <span className="empty-slot-icon">{icon}</span>}
      {caption && <span className="empty-slot-caption">{caption}</span>}
    </div>
  );
}

export function pileLabel(name: string, top: CardModel | null, count: number): string {
  if (count === 0) return `${name} : vide`;
  return top ? `${name} : ${cardLabel(top)} (${count} carte${count > 1 ? 's' : ''})` : `${name} : ${count} carte${count > 1 ? 's' : ''}`;
}

/**
 * Colonne de la maison : les cartes se chevauchent horizontalement (valeur lisible en haut à gauche),
 * l'écart s'adapte à la place. `align="end"` : la carte du dessus reste collée au bord droit,
 * près des fondations, et la colonne s'allonge vers la gauche.
 */
export function HouseColumn({ index, cards, align }: { index: Slot; cards: PileModel; align: 'start' | 'end' }) {
  const track = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(track);
  const cardW = height / 1.4;
  const n = cards.length;
  // Écart maximal : assez pour lire la valeur ; réduit si la colonne devient longue.
  const offset = n <= 1 || cardW === 0 ? 0 : Math.max(cardW * 0.12, Math.min(cardW * 0.4, (width - cardW) / (n - 1)));
  const fanWidth = cardW + (n - 1) * offset;
  const start = align === 'end' ? Math.max(0, width - fanWidth) : 0;
  const top = cards[n - 1] ?? null;
  return (
    <Pile id={`house-${index}`} className="house" label={pileLabel(`Colonne ${index + 1} de la maison`, top, n)}>
      <div className="house-track" ref={track}>
        {n === 0 ? (
          <div className="house-card" style={{ transform: `translateX(${start}px)` }}>
            <EmptySlot />
          </div>
        ) : (
          cards.map((card, i) => (
            <div key={card.id} className="house-card" style={{ transform: `translateX(${start + i * offset}px)`, zIndex: i }}>
              <FlipCard card={card} />
            </div>
          ))
        )}
      </div>
    </Pile>
  );
}

export function FoundationPile({ index, cards }: { index: Slot; cards: PileModel }) {
  const top = cards[cards.length - 1] ?? null;
  return (
    <Pile id={`foundation-${index}`} className="foundation" label={pileLabel(`Fondation ${index + 1}`, top, cards.length)}>
      {top ? <FlipCard card={top} /> : <EmptySlot icon="A" />}
    </Pile>
  );
}
