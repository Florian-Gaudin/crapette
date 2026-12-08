import { useState } from 'react';
import { detectPreset, PRESETS, type PresetId, type RulesConfig } from '../engine';
import { PRESET_INFO } from './presets';

interface RulesFormProps {
  readonly value: RulesConfig;
  readonly onChange: (rules: RulesConfig) => void;
}

/**
 * Choix des règles à la création d'une partie : un préréglage (Débutant, Classique, Strict),
 * et toutes les options détaillées. Modifier une option fait passer en « Personnalisé ».
 */
export function RulesForm({ value, onChange }: RulesFormProps) {
  const preset = detectPreset(value);
  const [open, setOpen] = useState(preset === null);
  const set = <K extends keyof RulesConfig>(key: K, v: RulesConfig[K]) => onChange({ ...value, [key]: v });

  return (
    <>
      <fieldset>
        <legend>Règles</legend>
        {PRESET_INFO.map((p) => (
          <label key={p.id} className={`choice${preset === p.id ? ' is-checked' : ''}`}>
            <input type="radio" name="preset" value={p.id} checked={preset === p.id} onChange={() => onChange(PRESETS[p.id as PresetId])} />
            <span>
              <strong>{p.title}</strong>
              <span className="muted">{p.text}</span>
            </span>
          </label>
        ))}
        {preset === null && (
          <label className="choice is-checked">
            <input type="radio" name="preset" checked readOnly />
            <span>
              <strong>Personnalisé</strong>
              <span className="muted">Tes propres réglages, détaillés ci-dessous.</span>
            </span>
          </label>
        )}
      </fieldset>

      <details className="rules-options" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>Options détaillées</summary>

        <div className="option-group">
          <span className="option-title">Les fautes</span>
          <label className="option">
            <input type="radio" name="mode" checked={value.assistedMode} onChange={() => set('assistedMode', true)} />
            <span>
              <strong>Mode assisté</strong> — les coups qui ne respectent pas les priorités sont refusés.
            </span>
          </label>
          <label className="option">
            <input type="radio" name="mode" checked={!value.assistedMode} onChange={() => set('assistedMode', false)} />
            <span>
              <strong>Mode « Crapette ! »</strong> — les fautes sont permises, à l’adversaire de les signaler.
            </span>
          </label>
          {!value.assistedMode && (
            <div className="option-sub">
              <label className="option-select">
                <span>Appel « Crapette ! » injustifié</span>
                <select value={value.unjustifiedCallPenalty} onChange={(e) => set('unjustifiedCallPenalty', e.target.value as RulesConfig['unjustifiedCallPenalty'])}>
                  <option value="none">aucun effet</option>
                  <option value="blockCallsThisTurn">plus d’appel jusqu’à la fin du tour</option>
                </select>
              </label>
              <label className="option-select">
                <span>Faute commise en défaussant</span>
                <select value={value.turnEndFaultPenalty} onChange={(e) => set('turnEndFaultPenalty', e.target.value as RulesConfig['turnEndFaultPenalty'])}>
                  <option value="none">non sanctionnée</option>
                  <option value="skipNextTurn">le fautif passe son prochain tour</option>
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="option-group">
          <span className="option-title">Règles du jeu</span>
          <label className="option">
            <input type="checkbox" checked={value.crapetteBeforeTalon} onChange={(e) => set('crapetteBeforeTalon', e.target.checked)} />
            <span>La crapette doit être jouée avant le talon</span>
          </label>
          <label className="option">
            <input type="checkbox" checked={value.allowLoadOpponent} onChange={(e) => set('allowLoadOpponent', e.target.checked)} />
            <span>On peut charger la crapette et la défausse de l’adversaire</span>
          </label>
          <label className="option-select">
            <span>Qui commence</span>
            <select value={value.firstPlayer} onChange={(e) => set('firstPlayer', e.target.value as RulesConfig['firstPlayer'])}>
              <option value="highestCrapette">la crapette la plus forte</option>
              <option value="random">tirage au sort</option>
            </select>
          </label>
          <label className="option-select">
            <span>Revanche</span>
            <select value={value.rematchStarter} onChange={(e) => set('rematchStarter', e.target.value as RulesConfig['rematchStarter'])}>
              <option value="loser">le perdant commence</option>
              <option value="standard">même règle que la première donne</option>
            </select>
          </label>
          <label className="option-select">
            <span>Partie nulle si bloquée</span>
            <select value={value.stalemateTurns} onChange={(e) => set('stalemateTurns', Number(e.target.value))}>
              <option value={20}>après 20 tours sans progrès</option>
              <option value={40}>après 40 tours sans progrès</option>
              <option value={80}>après 80 tours sans progrès</option>
              <option value={0}>jamais</option>
            </select>
          </label>
        </div>

        <div className="option-group">
          <span className="option-title">Aides</span>
          <label className="option">
            <input type="checkbox" checked={value.allowUndo} onChange={(e) => set('allowUndo', e.target.checked)} />
            <span>Annulation des coups du tour</span>
          </label>
          <label className="option">
            <input type="checkbox" checked={value.allowHints} onChange={(e) => set('allowHints', e.target.checked)} />
            <span>Bouton « Indice » (le nombre d’indices utilisés est visible de l’adversaire)</span>
          </label>
        </div>
      </details>
    </>
  );
}
