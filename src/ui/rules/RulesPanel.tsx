import { useEffect, useMemo, useRef, useState } from 'react';
import type { RulesConfig } from '../../engine';
import { rulesContent, sectionOf } from '../../rules-content';
import { AnnotatedBoard } from './AnnotatedBoard';
import { RuleDemo } from './RuleDemo';

interface RulesPanelProps {
  readonly rules: RulesConfig;
  /** Règle (ou section) à montrer et mettre en valeur. */
  readonly target: string | null;
  /** Change à chaque ouverture, pour re-cibler la même règle. */
  readonly nonce: number;
  readonly onClose: () => void;
}

/** Rappel des règles : panneau latéral (plein écran sur mobile), sans interrompre la partie. */
export function RulesPanel({ rules, target, nonce, onClose }: RulesPanelProps) {
  const sections = useMemo(() => rulesContent(rules), [rules]);
  const body = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [highlight, setHighlight] = useState<string | null>(null);

  const scrollTo = (id: string, smooth = true) => {
    const el = body.current?.querySelector(`#ri-${CSS.escape(id)}`) ?? body.current?.querySelector(`#rs-${CSS.escape(id)}`);
    el?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  };

  // Ouverture sur une règle précise : défilement + mise en valeur temporaire.
  useEffect(() => {
    if (!target) {
      closeButton.current?.focus();
      return;
    }
    scrollTo(target, false);
    setHighlight(target);
    const t = setTimeout(() => setHighlight(null), 2600);
    return () => clearTimeout(t);
    // On ne réagit qu'à une nouvelle demande d'ouverture (cible ou nonce).
  }, [target, nonce]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const highlightedSection = highlight ? sectionOf(sections, highlight)?.id : undefined;

  return (
    <aside className="rules-panel" aria-label="Rappel des règles">
      <header className="rules-header">
        <h2>Règles</h2>
        <button ref={closeButton} type="button" className="btn btn-ghost rules-close" onClick={onClose} aria-label="Fermer le rappel des règles">
          ×
        </button>
      </header>
      <nav className="rules-nav" aria-label="Sections">
        {sections.map((s) => (
          <button key={s.id} type="button" className={`chip${highlightedSection === s.id ? ' is-active' : ''}`} onClick={() => scrollTo(s.id)}>
            {s.title}
          </button>
        ))}
      </nav>
      <div className="rules-body" ref={body}>
        {sections.map((s) => (
          <section key={s.id} id={`rs-${s.id}`} className="rules-section" aria-labelledby={`rs-title-${s.id}`}>
            <h3 id={`rs-title-${s.id}`}>{s.title}</h3>
            {s.annotatedBoard && <AnnotatedBoard />}
            {s.items.map((item) => (
              <article key={item.id} id={`ri-${item.id}`} className={`rule${highlight === item.id || highlight === s.id ? ' is-highlighted' : ''}`}>
                <h4>{item.title}</h4>
                {item.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                {item.demo && <RuleDemo spec={item.demo} title={item.title} />}
              </article>
            ))}
          </section>
        ))}
      </div>
    </aside>
  );
}
