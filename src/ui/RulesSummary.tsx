import { detectPreset, type PresetId, type RulesConfig } from '../engine';

export const PRESET_LABEL: Readonly<Record<PresetId, string>> = {
  debutant: 'Débutant',
  classique: 'Classique',
  strict: 'Strict',
};

/** Résumé lisible des règles d'une partie (lobby, écran de création). */
export function RulesSummary({ rules }: { rules: RulesConfig }) {
  const preset = detectPreset(rules);
  const items = [
    rules.assistedMode ? 'Mode assisté : les coups fautifs sont refusés' : 'Mode « Crapette ! » : à l’adversaire de signaler les fautes',
    rules.allowUndo ? 'Annulation des coups autorisée' : 'Pas d’annulation',
    rules.allowHints ? 'Indices autorisés' : 'Pas d’indices',
    rules.crapetteBeforeTalon ? 'La crapette passe avant le talon' : 'Pas de priorité de la crapette sur le talon',
    rules.allowLoadOpponent ? 'On peut charger l’adversaire' : 'Interdit de charger l’adversaire',
  ];
  if (!rules.assistedMode && rules.unjustifiedCallPenalty === 'blockCallsThisTurn') items.push('Appel injustifié : plus d’appel jusqu’à la fin du tour');
  if (!rules.assistedMode && rules.turnEndFaultPenalty === 'skipNextTurn') items.push('Faute en fin de tour : le fautif passe son prochain tour');
  if (rules.stalemateTurns > 0) items.push(`Partie nulle après ${rules.stalemateTurns} tours sans progrès`);

  return (
    <div className="rules-summary">
      <p className="rules-summary-title">
        Règles : <strong>{preset ? PRESET_LABEL[preset] : 'Personnalisées'}</strong>
      </p>
      <ul>
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  );
}
