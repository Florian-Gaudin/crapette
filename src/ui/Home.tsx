import { useEffect, useState, type ReactNode } from 'react';
import { parseCard } from '../engine';
import { navigate } from '../app/router';
import { useSettings } from '../app/settings';
import { clearAiGame, loadAiGame } from '../storage/ai';
import { clearLocalGame, loadLocalGame } from '../storage/games';
import { listHostRecords } from '../storage/online';
import { load } from '../storage/persist';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { InstallButton } from './PwaUi';
import { useRulesUi } from './rules/RulesContext';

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

/** Un mode de jeu : icône, titre, description et boutons. */
function ModeTile({ icon, title, text, children, accent }: { icon: IconName; title: string; text: string; children: ReactNode; accent?: boolean }) {
  return (
    <article className={`mode-tile${accent ? ' is-accent' : ''}`}>
      <span className="mode-icon">
        <Icon name={icon} size={22} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="mode-actions">{children}</div>
    </article>
  );
}

/** Une partie à reprendre. */
function ResumeRow({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" className="resume-row" onClick={onClick}>
      <span className="resume-text">
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
      <span className="resume-go" aria-hidden="true">
        Reprendre →
      </span>
    </button>
  );
}

const FAN = ['AS', 'KH', 'QD'].map((s) => parseCard(s));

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
  const hasResume = hosted.length > 0 || resumable !== null || aiResumable !== null;

  return (
    <main className="home">
      <header className="home-hero">
        <nav className="hero-links" aria-label="Raccourcis">
          <button type="button" className="hud-btn hud-icon" onClick={() => rules.open()} aria-label="Règles" title="Règles">
            <Icon name="help" />
          </button>
          <button type="button" className="hud-btn hud-icon" onClick={() => navigate('/historique')} aria-label="Historique" title="Historique">
            <Icon name="history" />
          </button>
          <button type="button" className="hud-btn hud-icon" onClick={settings.open} aria-label="Réglages" title="Réglages">
            <Icon name="settings" />
          </button>
        </nav>
        <div className="hero-fan" aria-hidden="true">
          <Card card={null} back={1} />
          {FAN.map((c) => (
            <Card key={c.id} card={c} />
          ))}
        </div>
        <h1 className="home-title">Crapette</h1>
        <p className="home-subtitle">Le jeu de cartes à deux, en face à face ou à distance.</p>
        <InstallButton />
      </header>

      <div className="home-body">
        {hasResume && (
          <section className="home-resume" aria-labelledby="resume-title">
            <h2 id="resume-title" className="home-kicker">
              Parties en cours
            </h2>
            {hosted.map((r) => (
              <ResumeRow
                key={r.code}
                title={`En ligne · partie ${r.code}`}
                detail={r.guest ? `contre ${r.guest.name}${r.game ? ` · tour ${r.game.turn}` : ''}` : 'en attente d’un adversaire'}
                onClick={() => navigate(`/partie/${r.code}`)}
              />
            ))}
            {aiResumable && (
              <ResumeRow
                title="Contre l’ordinateur"
                detail={`Niveau ${aiResumable.level} · tour ${aiResumable.game.turn}`}
                onClick={() => navigate('/ia')}
              />
            )}
            {resumable && (
              <ResumeRow
                title="Sur le même écran"
                detail={`${resumable.players[0].name} contre ${resumable.players[1].name} · tour ${resumable.turn}`}
                onClick={() => navigate('/local')}
              />
            )}
          </section>
        )}

        <section className="home-modes" aria-label="Modes de jeu">
          <ModeTile icon="globe" title="Jouer en ligne" text="Tu crées une partie, tu partages un code ou un lien, chacun joue sur son appareil." accent>
            {!online && <p className="notice">Pas de connexion internet : le jeu en ligne est indisponible pour le moment.</p>}
            <button type="button" className="btn btn-primary" onClick={() => navigate('/creer')} disabled={!online}>
              Créer une partie
            </button>
            <button type="button" className="btn" onClick={() => navigate('/rejoindre')} disabled={!online}>
              Rejoindre
            </button>
          </ModeTile>
          <ModeTile icon="cpu" title="Contre l’ordinateur" text="Trois niveaux, de facile à difficile. Fonctionne sans connexion.">
            <button
              type="button"
              className="btn"
              onClick={() => {
                clearAiGame();
                navigate('/ia');
              }}
            >
              Nouvelle partie
            </button>
          </ModeTile>
          <ModeTile icon="users" title="Sur le même écran" text="Deux joueurs, un seul appareil : chacun joue à son tour.">
            <button
              type="button"
              className="btn"
              onClick={() => {
                clearLocalGame();
                navigate('/local');
              }}
            >
              Nouvelle partie
            </button>
          </ModeTile>
          <ModeTile icon="book" title="Apprendre à jouer" text="Une donne guidée pas à pas, puis le rappel des règles à tout moment.">
            <button type="button" className={`btn${tutorialDone ? '' : ' btn-primary'}`} onClick={() => navigate('/tutoriel')}>
              {tutorialDone ? 'Revoir le tutoriel' : 'Commencer le tutoriel'}
            </button>
            <button type="button" className="btn" onClick={() => rules.open()}>
              Règles
            </button>
          </ModeTile>
        </section>
      </div>
    </main>
  );
}
