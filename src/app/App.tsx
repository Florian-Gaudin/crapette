import { lazy, Suspense } from 'react';
import { AiGame } from '../ui/AiGame';
import { CardDefs } from '../ui/Card';
import { History } from '../ui/History';
import { Home } from '../ui/Home';
import { LocalGame } from '../ui/LocalGame';
import { CreateOnline } from '../ui/online/CreateOnline';
import { JoinOnline } from '../ui/online/JoinOnline';
import { PwaBanner } from '../ui/PwaUi';
import { RulesProvider } from '../ui/rules/RulesContext';
import { SettingsPanel } from '../ui/SettingsPanel';
import { Tutorial } from '../ui/tutorial/Tutorial';
import { navigate, useRoute } from './router';
import { SettingsProvider } from './settings';

// Le jeu en ligne (PeerJS, QR code) est chargé à part : la partie locale et l'IA restent légères.
const OnlineGame = lazy(() => import('../ui/online/OnlineGame').then((m) => ({ default: m.OnlineGame })));

function Loading() {
  return (
    <main className="page">
      <p className="waiting">
        <span className="spinner" aria-hidden="true" /> Chargement…
      </p>
    </main>
  );
}

export function App() {
  const route = useRoute();
  return (
    <SettingsProvider panel={(close) => <SettingsPanel onClose={close} />}>
      <RulesProvider>
        <CardDefs />
        {route.name === 'home' && <Home />}
        {route.name === 'local' && <LocalGame />}
        {route.name === 'tutorial' && <Tutorial />}
        {route.name === 'ai' && <AiGame />}
        {route.name === 'history' && <History />}
        {route.name === 'create' && <CreateOnline />}
        {route.name === 'join' && <JoinOnline />}
        {route.name === 'online' && (
          <Suspense fallback={<Loading />}>
            {/* La clé force un nouvel écran (et une nouvelle connexion) quand le code change. */}
            <OnlineGame key={route.code} code={route.code} />
          </Suspense>
        )}
        {route.name === 'notFound' && (
          <main className="page">
            <div className="panel">
              <h1>Page introuvable</h1>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
                Accueil
              </button>
            </div>
          </main>
        )}
        <PwaBanner />
      </RulesProvider>
    </SettingsProvider>
  );
}
