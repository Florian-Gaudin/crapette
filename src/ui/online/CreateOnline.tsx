import { useState, type FormEvent } from 'react';
import { DEFAULT_RULES, type RulesConfig } from '../../engine';
import { navigate } from '../../app/router';
import { markTabAsHost } from '../../app/tabs';
import { generateCode } from '../../network/code';
import { newHostRecord } from '../../network/host';
import { cleanName, MAX_NAME_LENGTH } from '../../network/protocol';
import { loadPseudo, saveHostRecord, savePseudo } from '../../storage/online';
import { RulesForm } from '../RulesForm';

/** Création d'une partie en ligne : pseudo + règles, puis lobby avec le code à partager. */
export function CreateOnline() {
  const [name, setName] = useState(() => loadPseudo() ?? '');
  const [rules, setRules] = useState<RulesConfig>(DEFAULT_RULES);
  const offline = !navigator.onLine;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pseudo = cleanName(name, 'Hôte');
    savePseudo(pseudo);
    const code = generateCode();
    saveHostRecord(newHostRecord(code, pseudo, rules));
    markTabAsHost(code);
    navigate(`/partie/${code}`);
  };

  return (
    <main className="page">
      <form className="panel setup" onSubmit={submit}>
        <h1>Créer une partie en ligne</h1>
        <p className="muted">Tu obtiendras un code à donner à ton adversaire. Les cartes passent directement d’un appareil à l’autre.</p>
        {offline && (
          <p className="notice notice-error" role="alert">
            Pas de connexion internet : le jeu en ligne est indisponible. La partie locale, elle, fonctionne hors ligne.
          </p>
        )}

        <fieldset>
          <legend>Ton pseudo</legend>
          <label className="field">
            <input value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => setName(e.target.value)} placeholder="Ex. Florian" autoFocus required />
          </label>
        </fieldset>

        <RulesForm value={rules} onChange={setRules} />

        <div className="setup-actions">
          <button type="button" className="btn" onClick={() => navigate('/')}>
            Retour
          </button>
          <button type="submit" className="btn btn-primary" disabled={offline}>
            Créer la partie
          </button>
        </div>
      </form>
    </main>
  );
}
