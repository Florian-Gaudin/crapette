import { useEffect, useState } from 'react';
import { navigate } from '../app/router';
import { clearAiGame, loadAiGame } from '../storage/ai';
import { clearLocalGame, loadLocalGame } from '../storage/games';
import { listHostRecords } from '../storage/online';
import { load } from '../storage/persist';
import { useRulesUi } from './rules/RulesContext';
import { useSettings } from '../app/settings';
import { InstallButton } from './PwaUi';

/** Suit l'état de la connexion réseau. */
function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export function Home() {
  const rules = useRulesUi();
  const settings = useSettings();
  const online = useOnline();
  const [tutorialDone] = useState(() => load('tutorial-done', (d): d is boolean => d === true) === true);
  const [saved] = useState(() => loadLocalGame());
  const resumable = saved?.status === 'playing' ? saved : null;
  const [savedAi] = useState(() => loadAiGame());
  const aiResumable = savedAi?.game.status === 'playing' ? savedAi : null;
  // Parties en ligne hébergées sur cet appareil, encore en cours (ou en attente d'adversaire).
  const [hosted] = useState(() => listHostRecords().filter((r) => r.game === null || r.game.status === 'playing'));

  return (
    <main className="page home">
      <header className="home-header">
        <h1 className="home-title">Crapette</h1>
        <p className="home-subtitle">Le jeu de cartes à deux, en face à face ou à distance.</p>
        <div className="home-help">
          <button type="button" className={`btn${tutorialDone ? '' : ' btn-primary'}`} onClick={() => navigate('/tutoriel')}>
            {tutorialDone ? 'Revoir le tutoriel' : 'Apprendre à jouer (tutoriel)'}
          </button>
          <button type="button" className="btn" onClick={() => rules.open()}>
            ? Règles
          </button>
          <button type="button" className="btn" onClick={settings.open} aria-label="Réglages">
            ⚙️ Réglages
          </button>
          <button type="button" className="btn" onClick={() => navigate('/historique')}>
            📊 Historique
          </button>
          <InstallButton />
        </div>
      </header>

      <section className="home-section" aria-labelledby="online-title">
        <h2 id="online-title">À distance</h2>
        {!online && (
          <p className="notice" role="status">
            Pas de connexion internet : le jeu en ligne est indisponible. La partie locale, l’ordinateur, le tutoriel et les règles fonctionnent hors ligne.
          </p>
        )}
        <div className="home-actions">
          {hosted.map((r) => (
            <button key={r.code} type="button" className="btn btn-large" onClick={() => navigate(`/partie/${r.code}`)}>
              Reprendre la partie {r.code}
              <small>{r.guest ? `contre ${r.guest.name}${r.game ? ` · tour ${r.game.turn}` : ''}` : 'en attente d’un adversaire'}</small>
            </button>
          ))}
          <button type="button" className="btn btn-primary btn-large" onClick={() => navigate('/creer')} disabled={!online}>
            Créer une partie en ligne
            <small>Tu obtiens un code à partager</small>
          </button>
          <button type="button" className="btn btn-large" onClick={() => navigate('/rejoindre')} disabled={!online}>
            Rejoindre une partie
            <small>Avec le code reçu</small>
          </button>
        </div>
      </section>

      <section className="home-section" aria-labelledby="local-title">
        <h2 id="local-title">Sur le même écran</h2>
        <div className="home-actions">
          {resumable && (
            <button type="button" className="btn btn-large" onClick={() => navigate('/local')}>
              Reprendre la partie locale
              <small>
                {resumable.players[0].name} contre {resumable.players[1].name} · tour {resumable.turn}
              </small>
            </button>
          )}
          <button
            type="button"
            className="btn btn-large"
            onClick={() => {
              clearLocalGame();
              navigate('/local');
            }}
          >
            Nouvelle partie locale
            <small>Deux joueurs, un seul appareil</small>
          </button>
          {aiResumable && (
            <button type="button" className="btn btn-large" onClick={() => navigate('/ia')}>
              Reprendre contre l’ordinateur
              <small>
                Niveau {aiResumable.level} · tour {aiResumable.game.turn}
              </small>
            </button>
          )}
          <button
            type="button"
            className="btn btn-large"
            onClick={() => {
              clearAiGame();
              navigate('/ia');
            }}
          >
            Jouer contre l’ordinateur
            <small>Facile, moyen ou difficile · sans connexion</small>
          </button>
        </div>
      </section>
    </main>
  );
}
