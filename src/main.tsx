import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { purgeExpired } from './storage/persist';
import { installAudioUnlock } from './feedback/sounds';
import { setupPwa } from './app/pwa';
import { blockZoom } from './app/noZoom';
import './styles/fonts';
import './styles/theme.css';
import './styles/global.css';
import './styles/board.css';
import './styles/panels.css';

// Les parties sauvegardées expirent après 7 jours.
purgeExpired();
// Pas de son avant la première interaction (règle des navigateurs).
installAudioUnlock();
// Service worker (hors ligne, mises à jour) et invitation à l'installation.
setupPwa();
// Pas de zoom au pincement, sur toutes les pages et tous les navigateurs.
blockZoom();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
