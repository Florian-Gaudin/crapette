import { other } from '../engine';
import type { GameSession } from '../app/session/types';

/** Écran de fin de partie : vainqueur (ou nulle), Rejouer / Revanche, Accueil. */
export function EndOverlay({ session, onExit }: { session: GameSession; onExit: () => void }) {
  const { view } = session;
  if (view.status === 'playing') return null;
  const local = session.mode === 'local';
  const winner = view.winner === null ? null : view.players[view.winner];
  const opponent = view.players[other(view.me)].name;
  const title =
    view.status === 'stalemate'
      ? 'Partie nulle'
      : local
        ? `${winner?.name ?? ''} gagne !`
        : view.winner === view.me
          ? 'Tu as gagné !'
          : `${winner?.name ?? 'L’adversaire'} a gagné`;
  const detail =
    view.status === 'stalemate'
      ? `La partie était bloquée : aucun progrès depuis ${view.rules.stalemateTurns} tours.`
      : `En ${view.turn} tour${view.turn > 1 ? 's' : ''}.`;

  // En ligne, la revanche démarre quand les deux joueurs l'ont acceptée.
  const rematch = session.rematchState;
  const waiting = rematch?.mine === true;
  const proposed = rematch?.theirs === true && !rematch.mine;
  const label = local ? 'Rejouer' : proposed ? 'Accepter la revanche' : waiting ? `En attente de ${opponent}…` : 'Revanche';

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <div className="overlay-card">
        <h2 id="end-title">{title}</h2>
        <p>{detail}</p>
        <table className="end-summary">
          <caption>Cartes restantes</caption>
          <thead>
            <tr>
              <th scope="col">Joueur</th>
              <th scope="col">Crapette</th>
              <th scope="col">Talon</th>
              <th scope="col">Défausse</th>
            </tr>
          </thead>
          <tbody>
            {view.players.map((p, i) => (
              <tr key={i} className={view.winner === i ? 'is-winner' : ''}>
                <th scope="row">
                  <span className={`deck-dot deck-${i}`} aria-hidden="true" /> {p.name}
                </th>
                <td>{p.crapetteCount}</td>
                <td>{p.talonCount + (p.drawn ? 1 : 0)}</td>
                <td>{p.discardCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {proposed && <p className="notice">{opponent} propose une revanche !</p>}
        <div className="overlay-actions">
          <button type="button" className="btn btn-primary btn-large" onClick={session.rematch} disabled={waiting} autoFocus>
            {label}
          </button>
          <button type="button" className="btn btn-large" onClick={onExit}>
            Accueil
          </button>
        </div>
      </div>
    </div>
  );
}
