import { useState, type FormEvent } from 'react';
import { navigate } from '../../app/router';
import { CODE_LENGTH, isValidCode, normalizeCode } from '../../network/code';
import { cleanName, MAX_NAME_LENGTH } from '../../network/protocol';
import { loadPseudo, savePseudo } from '../../storage/online';

/** Rejoindre une partie avec son code. */
export function JoinOnline() {
  const [code, setCode] = useState('');
  const [name, setName] = useState(() => loadPseudo() ?? '');
  const offline = !navigator.onLine;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidCode(code)) return;
    savePseudo(cleanName(name, 'Invité'));
    navigate(`/partie/${code}`);
  };

  return (
    <main className="page">
      <form className="panel setup" onSubmit={submit}>
        <h1>Rejoindre une partie</h1>
        {offline && (
          <p className="notice notice-error" role="alert">
            Pas de connexion internet : le jeu en ligne est indisponible.
          </p>
        )}
        <fieldset>
          <label className="field">
            <span>Code de la partie (6 caractères)</span>
            <input
              className="code-input"
              value={code}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              maxLength={CODE_LENGTH + 2}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="ABC234"
              autoFocus
              required
            />
          </label>
          <label className="field">
            <span>Ton pseudo</span>
            <input value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => setName(e.target.value)} placeholder="Ex. Marie" required />
          </label>
        </fieldset>
        <div className="setup-actions">
          <button type="button" className="btn" onClick={() => navigate('/')}>
            Retour
          </button>
          <button type="submit" className="btn btn-primary" disabled={offline || !isValidCode(code) || !name.trim()}>
            Rejoindre
          </button>
        </div>
      </form>
    </main>
  );
}
