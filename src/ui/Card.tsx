import { memo } from 'react';
import { rankLabel, SUIT_NAME, rankName, type Card as CardModel, type PlayerId, type Rank, type Suit } from '../engine';
import { BACKS, resolveBack, useSettings, type BackPattern, type ResolvedBack, type VisualStyle } from '../app/settings';

/*
 * Cartes dessinées en SVG (viewBox 100 × 140), sans image ni design existant.
 * Leur dessin suit le style choisi (Minuit, Salon, Atelier) ; couleurs, polices et ombres
 * viennent des variables CSS de theme.css. Les enseignes sont des tracés (et non des
 * caractères ♥ ♦, que certains systèmes affichent en emoji).
 */

/** Arrondi des coins dans la viewBox (largeur 100), par style. */
const RADIUS: Readonly<Record<VisualStyle, number>> = { minuit: 11, salon: 9, atelier: 14 };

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

/** Figures (V, D, R) : un monogramme propre à chaque style, jamais de portrait. */
function Figure({ rank, suit, look }: { rank: Rank; suit: Suit; look: VisualStyle }) {
  const letter = rankLabel(rank);
  switch (look) {
    case 'minuit':
      return (
        <g>
          <circle cx="50" cy="70" r="25" className="card-figure-ring" />
          <text x="50" y="81" textAnchor="middle" className="card-figure-letter">
            {letter}
          </text>
        </g>
      );
    case 'salon':
      return (
        <g>
          <text x="50" y="86" textAnchor="middle" className="card-figure-letter">
            {letter}
          </text>
          <SuitIcon suit={suit} x={43} y={95} size={14} />
        </g>
      );
    case 'atelier':
      return (
        <g>
          <rect x="22" y="42" width="56" height="56" rx="16" className="card-figure-tile" />
          <text x="50" y="82" textAnchor="middle" className="card-figure-letter">
            {letter}
          </text>
        </g>
      );
  }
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

function CardFace({ card, look }: { card: CardModel; look: VisualStyle }) {
  const r = RADIUS[look];
  return (
    <>
      <rect className="card-bg" x="0.75" y="0.75" width="98.5" height="138.5" rx={r} />
      <g className={`card-ink suit-${card.suit}`}>
        <CardIndex card={card} />
        <g transform="rotate(180 50 70)">
          <CardIndex card={card} />
        </g>
        {card.rank >= 11 ? (
          <Figure rank={card.rank} suit={card.suit} look={look} />
        ) : card.rank === 1 ? (
          <SuitIcon suit={card.suit} x={21} y={41} size={58} />
        ) : (
          <SuitIcon suit={card.suit} x={30} y={50} size={40} />
        )}
      </g>
    </>
  );
}

function CardBack({ deck, motif, look }: { deck: PlayerId; motif: ResolvedBack; look: VisualStyle }) {
  const r = RADIUS[look];
  const frame = `card-back-frame back-${deck}`;
  return (
    <>
      <rect x="0.75" y="0.75" width="98.5" height="138.5" rx={r} fill={`url(#card-back-gradient-${deck})`} />
      {look === 'atelier' ? (
        <>
          <rect x="6" y="6" width="88" height="128" rx={r - 5} fill={`url(#card-back-pattern-${deck}-${motif})`} />
          <rect x="3" y="3" width="94" height="134" rx={r - 2} fill="none" className="card-back-border" />
        </>
      ) : (
        <>
          <rect x="7" y="7" width="86" height="126" rx={Math.max(3, r - 5)} fill={`url(#card-back-pattern-${deck}-${motif})`} />
          <rect x="7" y="7" width="86" height="126" rx={Math.max(3, r - 5)} fill="none" className={frame} />
          {look === 'salon' && <path d="M50 54 L66 70 L50 86 L34 70 Z" fill="none" className={frame} />}
        </>
      )}
    </>
  );
}

export interface CardProps {
  /** Carte à afficher face visible ; null = dos. */
  readonly card: CardModel | null;
  /** Couleur du dos (jeu d'origine) quand la carte est face cachée. */
  readonly back?: PlayerId;
  /** Motif du dos imposé (aperçus des réglages) ; sinon celui des réglages. */
  readonly motif?: BackPattern;
  /** Style imposé (aperçus des réglages) ; sinon celui des réglages. */
  readonly look?: VisualStyle;
  readonly className?: string;
}

/** Une carte, face visible ou cachée. Taille fixée par le CSS (--card-w). */
export const Card = memo(function Card({ card, back = 0, motif, look, className }: CardProps) {
  const { settings } = useSettings();
  const style = look ?? settings.style;
  const resolved = resolveBack({ back: motif ?? settings.back, style });
  const label = card ? `${rankName(card.rank)} de ${SUIT_NAME[card.suit]}` : 'Carte face cachée';
  return (
    <svg className={`card ${className ?? ''}`} viewBox="0 0 100 140" role="img" aria-label={label} data-look={look}>
      {card ? <CardFace card={card} look={style} /> : <CardBack deck={back} motif={resolved} look={style} />}
    </svg>
  );
});

/** Motif géométrique d'un dos de carte (lignes fines, dans un carreau répété). */
function BackPatternDef({ id, deck, motif }: { id: string; deck: PlayerId; motif: ResolvedBack }) {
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
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 H10 M0 0 V10" style={line} />
        </pattern>
      );
    case 'points':
      return (
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.2" style={{ fill: `var(--back-${deck}-line)` }} />
        </pattern>
      );
    case 'chevrons':
      return (
        <pattern id={id} width="12" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 6 L6 2 L12 6" style={line} />
        </pattern>
      );
    case 'vagues':
      return (
        <pattern id={id} width="16" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q4 1 8 6 T16 6" style={{ ...line, strokeWidth: 1.4 }} />
        </pattern>
      );
  }
}

/**
 * Définitions SVG partagées (dégradés et motifs des dos), à monter une seule fois dans la page.
 * Les couleurs viennent des variables CSS --back-N-* (propres à chaque style).
 */
export function CardDefs() {
  const motifs = BACKS.map((b) => b.id).filter((id): id is ResolvedBack => id !== 'auto');
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {([0, 1] as const).map((deck) => (
          <g key={deck}>
            <linearGradient id={`card-back-gradient-${deck}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: `var(--back-${deck}-from)` }} />
              <stop offset="1" style={{ stopColor: `var(--back-${deck}-to)` }} />
            </linearGradient>
            {motifs.map((m) => (
              <BackPatternDef key={m} id={`card-back-pattern-${deck}-${m}`} deck={deck} motif={m} />
            ))}
          </g>
        ))}
      </defs>
    </svg>
  );
}
