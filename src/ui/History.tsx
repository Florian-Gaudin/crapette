import { useMemo, useState } from 'react';
import { navigate } from '../app/router';
import { clearHistory, loadHistory, summarize, type HistoryEntry, type HistoryMode } from '../storage/history';

const MODE_LABEL: Readonly<Record<HistoryMode, string>> = {
  online: 'En ligne',
  ai: 'Contre l’ordinateur',
  local: 'Même écran',
};

const DATE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDuration(ms: number | null): string {
  if (ms === null) return '—';
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')}`;
  return m > 0 ? `${m} min ${String(s).padStart(2, '0')}` : `${s} s`;
}

function ResultBadge({ entry }: { entry: HistoryEntry }) {
  switch (entry.result) {
    case 'win':
      return <span className="result result-win">Victoire</span>;
    case 'loss':
      return <span className="result result-loss">Défaite</span>;
    case 'draw':
      return <span className="result result-draw">Nulle</span>;
    case 'local':
      return entry.winner === null ? (
        <span className="result result-draw">Nulle</span>
      ) : (
        <span className="result result-local">{entry.players[entry.winner]} gagne</span>
      );
  }
}

/** Libellé de la partie : « contre Marie » vu de l'appareil, ou « Alice contre Bob » en local. */
function opponentLabel(e: HistoryEntry): string {
  if (e.me === null) return `${e.players[0]} contre ${e.players[1]}`;
  return `contre ${e.players[e.me === 0 ? 1 : 0]}`;
}

/** Route #/historique : statistiques et liste des parties terminées sur cet appareil. */
export function History() {
  const [entries, setEntries] = useState(loadHistory);
  const [filter, setFilter] = useState<HistoryMode | 'all'>('all');
  const shown = useMemo(() => (filter === 'all' ? entries : entries.filter((e) => e.mode === filter)), [entries, filter]);
  const stats = useMemo(() => summarize(shown), [shown]);

  const erase = () => {
    if (!window.confirm('Effacer tout l’historique des parties de cet appareil ?')) return;
    clearHistory();
    setEntries([]);
  };

  return (
    <main className="page history">
      <div className="panel history-panel">
        <h1>Historique des parties</h1>
        <p className="muted">Les parties terminées sur cet appareil (les 200 dernières).</p>

        <div className="segmented history-filter" role="radiogroup" aria-label="Type de partie">
          {(['all', 'online', 'ai', 'local'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={filter === m} className={filter === m ? 'is-active' : ''} onClick={() => setFilter(m)}>
              {m === 'all' ? 'Toutes' : MODE_LABEL[m]}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="history-empty">Aucune partie terminée pour l’instant. À toi de jouer !</p>
        ) : (
          <>
            <dl className="stats">
              <div>
                <dt>Parties</dt>
                <dd>{stats.total}</dd>
              </div>
              <div>
                <dt>Victoires</dt>
                <dd>
                  {stats.wins}
                  {stats.winRate !== null && <small> ({stats.winRate} %)</small>}
                </dd>
              </div>
              <div>
                <dt>Défaites</dt>
                <dd>{stats.losses}</dd>
              </div>
              <div>
                <dt>Série en cours</dt>
                <dd>{stats.streak > 0 ? `${stats.streak} victoire${stats.streak > 1 ? 's' : ''}` : '—'}</dd>
              </div>
              <div>
                <dt>Durée moyenne</dt>
                <dd>{formatDuration(stats.averageDurationMs)}</dd>
              </div>
            </dl>
            {filter === 'all' && (
              <p className="muted history-modes">
                En ligne : {stats.byMode.online} · Contre l’ordinateur : {stats.byMode.ai} · Même écran : {stats.byMode.local}
                {stats.byMode.local > 0 && ' (les parties sur le même écran ne comptent ni en victoire ni en défaite)'}
              </p>
            )}

            <ol className="history-list">
              {shown.map((e) => (
                <li key={e.id} className="history-item">
                  <div className="history-main">
                    <ResultBadge entry={e} />
                    <span className="history-who">{opponentLabel(e)}</span>
                  </div>
                  <div className="history-meta muted">
                    <span>{DATE.format(e.endedAt)}</span>
                    <span>{MODE_LABEL[e.mode]}</span>
                    <span>
                      {e.turns} tour{e.turns > 1 ? 's' : ''}
                    </span>
                    <span>{formatDuration(e.durationMs)}</span>
                    {e.me !== null && e.result === 'win' && <span>il lui restait {e.remaining[e.me === 0 ? 1 : 0]} cartes</span>}
                    {e.me !== null && e.result === 'loss' && <span>il te restait {e.remaining[e.me]} cartes</span>}
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}

        <div className="setup-actions">
          <button type="button" className="btn" onClick={() => navigate('/')}>
            Retour
          </button>
          {entries.length > 0 && (
            <button type="button" className="btn btn-danger" onClick={erase}>
              Effacer l’historique
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
