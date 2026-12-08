import { memo } from 'react';
import { rankLabel, SUIT_NAME, rankName, type Card as CardModel, type PlayerId, type Rank, type Suit } from '../engine';
import { BACKS, useSettings, type BackPattern } from '../app/settings';

/*
 * Cartes dessinées en SVG (viewBox 100 × 140), sans image ni design existant.
 * Les enseignes sont des tracés (et non des caractères ♥ ♦, que certains systèmes
 * affichent en emoji). Couleurs et ombres viennent des variables CSS de theme.css.
 */

/** Enseignes dessinées dans une boîte 100 × 100. */
function SuitShape({ suit }: { suit: Suit }) {
  switch (suit) {
    case 'H':
      return <path d="M50 92 C22 70 4 54 4 32 C4 16 16 6 30 6 C40 6 47 12 50 20 C53 12 60 6 70 6 C84 6 96 16 96 32 C96 54 78 70 50 92 Z" />;
    case 'D':
      return <path d="M50 2 L90 50 L50 98 L10 50 Z" />;
    case 'S':
      return (
        <path d="M50 4 C78 28 96 42 96 60 C96 74 85 82 73 82 C64 82 57 78 53 71 C54 82 58 90 66 96 L34 96 C42 90 46 82 47 71 C43 78 36 82 27 82 C15 82 4 74 4 60 C4 42 22 28 50 4 Z" />
      );
    case 'C':
      return (
        <>
          <circle cx="50" cy="27" r="21" />
          <circle cx="26" cy="58" r="21" />
          <circle cx="74" cy="58" r="21" />
          <circle cx="50" cy="52" r="12" />
          <path d="M45 56 L55 56 L62 96 L38 96 Z" />
        </>
      );
  }
}

export function SuitIcon({ suit, x, y, size }: { suit: Suit; x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 100})`}>
      <SuitShape suit={suit} />
    </g>
  );
}

/** Monogramme géométrique des figures : cercle (Valet), losange (Dame), hexagone (Roi). */
function FaceMonogram({ rank, suit }: { rank: Rank; suit: Suit }) {
  const shape =
    rank === 11 ? (
      <circle cx="50" cy="74" r="27" />
    ) : rank === 12 ? (
      <path d="M50 42 L82 74 L50 106 L18 74 Z" />
    ) : (
      <path d="M50 44 L76 59 L76 89 L50 104 L24 89 L24 59 Z" />
    );
  return (
    <g>
      <g className="card-monogram-shape">{shape}</g>
      <text x="50" y="86" textAnchor="middle" className="card-monogram-letter">
        {rankLabel(rank)}
      </text>
      <SuitIcon suit={suit} x={43} y={106} size={14} />
    </g>
  );
}

function CardIndex({ card }: { card: CardModel }) {
  const label = rankLabel(card.rank);
  return (
    <g>
      <text x={label.length > 1 ? 5 : 8} y="31" className="card-rank" textLength={label.length > 1 ? 40 : undefined}>
        {label}
      </text>
      <SuitIcon suit={card.suit} x={8} y={37} size={22} />
    </g>
  );
}

export interface CardProps {
  /** Carte à afficher face visible ; null = dos. */
  readonly card: CardModel | null;
  /** Couleur du dos (jeu d'origine) quand la carte est face cachée. */
  readonly back?: PlayerId;
  /** Motif du dos imposé (aperçus des réglages) ; sinon celui choisi dans les réglages. */
  readonly motif?: BackPattern;
  readonly className?: string;
}

function CardFace({ card }: { card: CardModel }) {
  const isFace = card.rank >= 11;
  return (
    <>
      <rect className="card-bg" x="0.75" y="0.75" width="98.5" height="138.5" rx="8" />
      <g className={`card-ink suit-${card.suit}`}>
        <CardIndex card={card} />
        <g transform="rotate(180 50 70)">
          <CardIndex card={card} />
        </g>
        {isFace ? (
          <FaceMonogram rank={card.rank} suit={card.suit} />
        ) : card.rank === 1 ? (
          <SuitIcon suit={card.suit} x={22} y={42} size={56} />
        ) : (
          <SuitIcon suit={card.suit} x={30} y={50} size={40} />
        )}
      </g>
    </>
  );
}

function CardBack({ deck, motif }: { deck: PlayerId; motif?: BackPattern | undefined }) {
  const pattern = motif ? `card-back-pattern-${deck}-${motif}` : `card-back-pattern-${deck}`;
  return (
    <>
      <rect x="0.75" y="0.75" width="98.5" height="138.5" rx="8" fill={`url(#card-back-gradient-${deck})`} />
      <rect x="8" y="8" width="84" height="124" rx="5" fill={`url(#${pattern})`} />
      <rect x="8" y="8" width="84" height="124" rx="5" fill="none" className={`card-back-frame back-${deck}`} />
      <path d="M50 52 L68 70 L50 88 L32 70 Z" fill="none" className={`card-back-frame back-${deck}`} />
    </>
  );
}

/** Une carte, face visible ou cachée. Taille fixée par le CSS (--card-w). */
export const Card = memo(function Card({ card, back = 0, motif, className }: CardProps) {
  const label = card ? `${rankName(card.rank)} de ${SUIT_NAME[card.suit]}` : 'Carte face cachée';
  return (
    <svg className={`card ${className ?? ''}`} viewBox="0 0 100 140" role="img" aria-label={label}>
      {card ? <CardFace card={card} /> : <CardBack deck={back} motif={motif} />}
    </svg>
  );
});

/** Motif géométrique d'un dos de carte (lignes fines, dans un carreau répété). */
function BackPatternDef({ id, deck, motif }: { id: string; deck: PlayerId; motif: BackPattern }) {
  const line = { stroke: `var(--back-${deck}-line)`, strokeWidth: 1, fill: 'none' };
  switch (motif) {
    case 'lignes':
      return (
        <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" style={line} />
        </pattern>
      );
    case 'losanges':
      return (
        <pattern id={id} width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 H11 M0 0 V11" style={line} />
        </pattern>
      );
    case 'points':
      return (
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.3" style={{ fill: `var(--back-${deck}-line)` }} />
        </pattern>
      );
    case 'chevrons':
      return (
        <pattern id={id} width="12" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 6 L6 2 L12 6" style={line} />
        </pattern>
      );
  }
}

/**
 * Définitions SVG partagées (dégradés et motifs des dos), à monter une seule fois dans la page.
 * Les couleurs viennent des variables CSS --back-N-* ; le motif, des réglages.
 */
export function CardDefs() {
  const { settings } = useSettings();
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {([0, 1] as const).map((deck) => (
          <g key={deck}>
            <linearGradient id={`card-back-gradient-${deck}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: `var(--back-${deck}-from)` }} />
              <stop offset="1" style={{ stopColor: `var(--back-${deck}-to)` }} />
            </linearGradient>
            <BackPatternDef id={`card-back-pattern-${deck}`} deck={deck} motif={settings.back} />
            {BACKS.map((b) => (
              <BackPatternDef key={b.id} id={`card-back-pattern-${deck}-${b.id}`} deck={deck} motif={b.id} />
            ))}
          </g>
        ))}
      </defs>
    </svg>
  );
}