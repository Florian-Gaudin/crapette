import { useState, type FormEvent } from 'react';
import { createGame, DEFAULT_RULES, type RulesConfig } from '../engine';
import { AI_LEVEL_LABEL, type AiLevel } from '../ai/players';
import { navigate } from '../app/router';
import { randomSeed } from '../app/seed';
import { useAiGame } from '../app/session/ai';
import { cleanName, MAX_NAME_LENGTH } from '../network/protocol';
import { loadAiGame, saveAiGame, type AiRecord } from '../storage/ai';
import { loadPseudo, savePseudo } from '../storage/online';
import { Board } from './Board';
import { RulesForm } from './RulesForm';

const LEVELS: readonly { readonly id: AiLevel; readonly text: string }[] = [
  { id: 'facile', text: 'Joue un peu au hasard et oublie parfois de crier « Crapette ! ».' },
  { id: 'moyen', text: 'Joue les bons coups évidents : crapette, fondations, chargement.' },
  { id: 'difficile', text: 'Prévoit plusieurs coups à l’avance et ne laisse passer aucune faute.' },
];

function AiSetup({ onStart }: { onStart: (record: AiRecord) => void }) {
  const [name, setName] = useState(() => loadPseudo() ?? '');
  const [level, setLevel] = useState<AiLevel>('moyen');
  const [rules, setRules] = useState<RulesConfig>(DEFAULT_RULES);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pseudo = cleanName(name, 'Toi');
    savePseudo(pseudo);
    const game = createGame({ seed: randomSeed(), names: [pseudo, `Ordinateur (${AI_LEVEL_LABEL[level].toLowerCase()})`], rules });
    onStart({ v: 1, level, game });
  };

  return (
    <main className="page">
      <form className="panel setup" onSubmit={submit}>
        <h1>Jouer contre l’ordinateur</h1>
        <p className="muted">Fonctionne sans connexion. L’ordinateur ne voit que ce que tu vois : il ne triche pas.</p>

        <fieldset>
          <legend>Ton pseudo</legend>
          <label className="field">
            <input value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => setName(e.target.value)} placeholder="Ex. Florian" />
          </label>
        </fieldset>

        <fieldset>
          <legend>Niveau</legend>
          {LEVELS.map((l) => (
            <label key={l.id} className={`choice${level === l.id ? ' is-checked' : ''}`}>
              <input type="radio" name="level" value={l.id} checked={level === l.id} onChange={() => setLevel(l.id)} />
              <span>
                <strong>{AI_LEVEL_LABEL[l.id]}</strong>
                <span className="muted">{l.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <RulesForm value={rules} onChange={setRules} />

        <div className="setup-actions">
          <button type="button" className="btn" onClick={() => navigate('/')}>
            Retour
          </button>
          <button type="submit" className="btn btn-primary">
            Commencer
          </button>
        </div>
      </form>
    </main>
  );
}

function AiBoard({ record }: { record: AiRecord }) {
  const session = useAiGame(record.game, record.level);
  return <Board session={session} onExit={() => navigate('/')} />;
}

/** Route #/ia : reprend la partie en cours contre l'ordinateur, sinon propose d'en créer une. */
export function AiGame() {
  const [record, setRecord] = useState<AiRecord | null>(() => {
    const saved = loadAiGame();
    return saved?.game.status === 'playing' ? saved : null;
  });
  if (!record) {
    return (
      <AiSetup
        onStart={(r) => {
          saveAiGame(r);
          setRecord(r);
        }}
      />
    );
  }
  return <AiBoard record={record} />;
}
