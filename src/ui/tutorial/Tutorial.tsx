import { useMemo, useState } from 'react';
import { createGame, PRESETS } from '../../engine';
import { navigate } from '../../app/router';
import { useLocalSession } from '../../app/session/local';
import { clearLocalGame } from '../../storage/games';
import { save } from '../../storage/persist';
import { Board } from '../Board';
import { useRulesUi } from '../rules/RulesContext';
import { coach } from './coach';
import { TUTORIAL_SEED } from './seed';

/** Nombre de tours guidés avant de proposer de continuer seul. */
const GUIDED_TURNS = 6;

/**
 * Tutoriel : une donne préparée, jouée contre soi-même (les deux joueurs sur le même écran).
 * Un coach indique à chaque instant le coup à jouer et pourquoi, en mettant la carte et sa destination en valeur.
 */
export function Tutorial() {
  const [initial] = useState(() =>
    createGame({ seed: TUTORIAL_SEED, names: ['Toi', 'Alex'], rules: PRESETS.debutant, starter: 0 }),
  );
  const local = useLocalSession(initial, { persist: false });
  // Dans les messages, on tutoie le joueur du bas (« À toi de jouer ! »).
  const session = { ...local, addressAsYou: 0 as const };
  const rules = useRulesUi();
  const [stage, setStage] = useState<'intro' | 'guided' | 'done' | 'free'>('intro');
  const [collapsed, setCollapsed] = useState(false);
  const game = local.game;
  const step = useMemo(() => (stage === 'guided' ? coach(game) : null), [game, stage]);

  if (stage === 'guided' && (game.turn > GUIDED_TURNS || game.status !== 'playing')) setStage('done');
  const finish = () => {
    save('tutorial-done', true, null);
    navigate('/');
  };
  const playForReal = () => {
    save('tutorial-done', true, null);
    clearLocalGame();
    navigate('/local');
  };

  return (
    <>
      <Board
        session={session}
        onExit={finish}
        guide={step && !collapsed ? { from: step.from, to: step.to } : null}
        hideEndOverlay={stage !== 'free'}
        aside={
          stage === 'guided' && step ? (
            <aside className={`coach${collapsed ? ' is-collapsed' : ''}`} aria-live="polite" aria-label="Conseil du tutoriel">
              <div className="coach-head">
                <span className="coach-title">
                  Tutoriel · tour {game.turn}/{GUIDED_TURNS}
                </span>
                <button type="button" className="coach-toggle" onClick={() => setCollapsed((c) => !c)} aria-expanded={!collapsed}>
                  {collapsed ? 'Afficher' : 'Réduire'}
                </button>
              </div>
              {!collapsed && (
                <>
                  {game.current === 1 && <p className="coach-who">Au tour d’Alex, ton adversaire : joue pour lui, en haut.</p>}
                  <p className="coach-text">{step.text}</p>
                  <div className="coach-actions">
                    <button type="button" className="btn btn-small" onClick={() => rules.open(ruleFor(step.action.type, step.to))}>
                      Pourquoi ?
                    </button>
                    <button type="button" className="btn btn-small btn-ghost" onClick={() => setStage('free')}>
                      Jouer sans aide
                    </button>
                  </div>
                </>
              )}
            </aside>
          ) : null
        }
      />

      {stage === 'intro' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="tuto-title">
          <div className="overlay-card tutorial-intro">
            <h2 id="tuto-title">Bienvenue dans la Crapette !</h2>
            <p>
              Le but : vider <strong>ta crapette</strong>, ton talon et ta défausse avant ton adversaire.
            </p>
            <p>
              Dans ce tutoriel, tu joues les <strong>deux joueurs</strong> à tour de rôle, sur une donne préparée. À chaque étape, la carte à jouer et
              sa destination <strong>brillent en bleu</strong>.
            </p>
            <p>Pour jouer une carte : fais-la glisser, ou clique dessus puis sur sa destination. Le bouton « ? Règles » explique tout, à tout moment.</p>
            <div className="overlay-actions">
              <button type="button" className="btn btn-primary btn-large" onClick={() => setStage('guided')} autoFocus>
                C’est parti
              </button>
              <button type="button" className="btn btn-large" onClick={() => navigate('/')}>
                Plus tard
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === 'done' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="tuto-done">
          <div className="overlay-card">
            <h2 id="tuto-done">Bravo, tu connais l’essentiel !</h2>
            <p>Fondations d’abord, puis la crapette, puis le talon : c’est le rythme de la Crapette. Le reste viendra en jouant.</p>
            <div className="overlay-actions">
              <button type="button" className="btn btn-primary btn-large" onClick={playForReal} autoFocus>
                Jouer une vraie partie
              </button>
              <button type="button" className="btn btn-large" onClick={() => setStage('free')}>
                Finir cette donne seul
              </button>
              <button type="button" className="btn btn-large" onClick={finish}>
                Accueil
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Règle à ouvrir pour expliquer le conseil. */
function ruleFor(type: string, to: string | null): string {
  if (to?.startsWith('foundation-')) return 'priorite-fondations';
  if (to?.startsWith('crapette-') || to?.startsWith('discard-')) return type === 'DISCARD' ? 'fin-de-tour' : 'coups-charger';
  if (type === 'MOVE') return 'priorite-crapette';
  return 'fin-de-tour';
}
