import { useCallback, useEffect, useRef, useState } from 'react';
import { parseCard, type Card as CardModel } from '../../engine';
import type { DemoPile, DemoSpec } from '../../rules-content';
import { prefersReducedMotion, useFlip } from '../board/useFlip';
import { Card } from '../Card';
import { EmptySlot } from '../Pile';

interface Entry {
  readonly id: string;
  readonly card: CardModel;
  readonly faceDown: boolean;
}

type Piles = Readonly<Record<string, readonly Entry[]>>;

const STEP_MS = 1300;
const START_MS = 500;
const BACK_MS = 650;

function initialPiles(spec: DemoSpec): Piles {
  return Object.fromEntries(
    spec.piles.map((p) => [p.id, p.cards.map((s, i) => ({ id: `${p.id}-${i}-${s}`, card: parseCard(s, p.hidden ?? 0), faceDown: p.hidden !== undefined }))]),
  );
}

function move(piles: Piles, spec: DemoSpec, from: string, to: string): Piles {
  const source = piles[from] ?? [];
  const entry = source[source.length - 1];
  if (!entry) return piles;
  const target = spec.piles.find((p) => p.id === to);
  const moved = { ...entry, faceDown: target?.hidden !== undefined };
  return { ...piles, [from]: source.slice(0, -1), [to]: [...(piles[to] ?? []), moved] };
}

function DemoPileView({ pile, entries, refused }: { pile: DemoPile; entries: readonly Entry[]; refused: boolean }) {
  const shown = pile.fan ? entries : entries.slice(-1);
  return (
    <div className={`demo-pile${pile.fan ? ' is-fan' : ''}${refused ? ' is-refused' : ''}`}>
      <div className="demo-slot" style={pile.fan ? { width: `calc(var(--card-w) * ${1 + 0.32 * Math.max(0, entries.length - 1)})` } : undefined}>
        {shown.length === 0 ? (
          <EmptySlot {...(pile.foundation ? { icon: 'A' } : {})} />
        ) : (
          shown.map((e, i) => (
            <div key={e.id} className="demo-card" style={pile.fan ? { left: `calc(var(--card-w) * ${0.32 * i})` } : undefined}>
              <div className="flip" data-card-id={e.id}>
                <Card card={e.faceDown ? null : e.card} back={e.card.deck} />
              </div>
            </div>
          ))
        )}
        {!pile.fan && entries.length > 1 && <span className="demo-stack" aria-hidden="true" />}
      </div>
      <span className="demo-label">{pile.label}</span>
    </div>
  );
}

/** Mini-démonstration animée d'une règle, avec les vrais composants Card. Rejouable d'un clic. */
export function RuleDemo({ spec, title }: { spec: DemoSpec; title: string }) {
  const [piles, setPiles] = useState<Piles>(() => initialPiles(spec));
  const [note, setNote] = useState<string>('');
  const [refused, setRefused] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useFlip(root, version);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const play = useCallback(() => {
    clear();
    setPiles(initialPiles(spec));
    setNote('');
    setRefused(null);
    setVersion((v) => v + 1);
    setPlaying(true);
    const fast = prefersReducedMotion();
    let t = START_MS;
    const at = (delay: number, fn: () => void) => timers.current.push(setTimeout(fn, delay));
    for (const step of spec.steps) {
      at(t, () => {
        setPiles((p) => move(p, spec, step.from, step.to));
        setNote(step.note ?? '');
        setVersion((v) => v + 1);
      });
      if (step.illegal) {
        at(t + (fast ? 0 : BACK_MS), () => {
          setRefused(step.to);
          setPiles((p) => move(p, spec, step.to, step.from));
          setVersion((v) => v + 1);
        });
        at(t + BACK_MS + 500, () => setRefused(null));
      }
      t += STEP_MS + (step.illegal ? BACK_MS : 0);
    }
    at(t, () => setPlaying(false));
  }, [spec]);

  useEffect(() => {
    play();
    return clear;
  }, [play]);

  return (
    <figure className="demo" aria-label={`Démonstration : ${title}`}>
      <div className="demo-table" ref={root}>
        {spec.piles.map((p) => (
          <DemoPileView key={p.id} pile={p} entries={piles[p.id] ?? []} refused={refused === p.id} />
        ))}
      </div>
      <figcaption className="demo-caption">
        <span className="demo-note" aria-live="polite">
          {note}
        </span>
        <button type="button" className="btn btn-small" onClick={play} disabled={playing}>
          ↻ Revoir
        </button>
      </figcaption>
    </figure>
  );
}
