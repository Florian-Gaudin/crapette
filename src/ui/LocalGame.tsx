import { useState, type FormEvent } from 'react';
import { createGame, DEFAULT_RULES, type GameState, type RulesConfig } from '../engine';
import { navigate } from '../app/router';
import { useLocalSession } from '../app/session/local';
import { randomSeed } from '../app/seed';
import { loadLocalGame, loadLocalNames, saveLocalGame, saveLocalNames } from '../storage/games';
import { Board } from './Board';
import { RulesForm } from './RulesForm';
import { scoreKey, useSessionScore } from '../storage/score';

function LocalSetup({ onStart }: { onStart: (game: GameState) => void }) {
  const [names, setNames] = useState<[string, string]>(() => loadLocalNames() ?? ['Joueur 1', 'Joueur 2']);
  const [rules, setRules] = useState<RulesConfig>(DEFAULT_RULES);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean: [string, string] = [names[0].trim() || 'Joueur 1', names[1].trim() || 'Joueur 2'];
    saveLocalNames(clean);
    onStart(createGame({ seed: randomSeed(), names: clean, rules }));
  };

  return (
    <main className="page">
      <form className="panel setup" onSubmit={submit}>
        <h1>Partie locale</h1>
        <p className="muted">Deux joueurs sur le même écran : chacun joue à son tour.</p>

        <fieldset>
          <legend>Joueurs</legend>
          {([0, 1] as const).map((i) => (
            <label key={i} className="field">
              <span>
                <span className={`deck-dot deck-${i}`} aria-hidden="true" /> {i === 0 ? 'En bas (dos bleu)' : 'En haut (dos terracotta)'}
              </span>
              <input
                value={names[i]}
                maxLength={20}
                onChange={(e) => setNames((n) => (i === 0 ? [e.target.value, n[1]] : [n[0], e.target.value]))}
              />
            </label>
          ))}
        </fieldset>

        <RulesForm value={rules} onChange={setRules} />

        <div className="setup-actions">
          <button type="button" className="btn" onClick={() => navigate('/')}>
            Retour
          </button>
          <button type="submit" className="btn btn-primary">
            Distribuer les cartes
          </button>
        </div>
      </form>
    </main>
  );
}

function LocalBoard({ initial }: { initial: GameState }) {
  const local = useLocalSession(initial);
  const score = useSessionScore(scoreKey('local', [local.game.players[0].name, local.game.players[1].name]), local.game);
  return <Board session={{ ...local, score, gameId: `local-${local.game.seed}` }} onExit={() => navigate('/')} />;
}

/** Route #/local : reprend la partie sauvegardée, sinon propose d'en créer une. */
export function LocalGame() {
  const [game, setGame] = useState<GameState | null>(() => {
    const saved = loadLocalGame();
    return saved?.status === 'playing' ? saved : null;
  });

  if (!game) {
    return (
      <LocalSetup
        onStart={(g) => {
          saveLocalGame(g);
          setGame(g);
        }}
      />
    );
  }
  return <LocalBoard initial={game} />;
}
