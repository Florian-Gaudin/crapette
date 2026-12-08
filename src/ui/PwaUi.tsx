import { useState } from 'react';
import { Icon } from './Icon';
import { applyUpdate, dismissOfflineReady, dismissUpdate, isIos, isStandalone, promptInstall, usePwa } from '../app/pwa';

/** Bannière discrète : nouvelle version disponible, ou jeu prêt hors ligne. */
export function PwaBanner() {
  const { needRefresh, offlineReady } = usePwa();
  if (needRefresh) {
    return (
      <div className="pwa-banner" role="status">
        <span>Nouvelle version disponible.</span>
        <button type="button" className="btn btn-small btn-primary" onClick={applyUpdate}>
          Recharger
        </button>
        <button type="button" className="pwa-dismiss" onClick={dismissUpdate} aria-label="Plus tard">
          ×
        </button>
      </div>
    );
  }
  if (offlineReady) {
    return (
      <div className="pwa-banner" role="status">
        <span>Le jeu est prêt à fonctionner hors ligne.</span>
        <button type="button" className="pwa-dismiss" onClick={dismissOfflineReady} aria-label="Fermer">
          ×
        </button>
      </div>
    );
  }
  return null;
}

/** « Installer l'application » si le navigateur le permet ; consignes pour iPhone/iPad. */
export function InstallButton() {
  const { canInstall } = usePwa();
  const [showIos, setShowIos] = useState(false);
  if (isStandalone()) return null;
  if (canInstall) {
    return (
      <button type="button" className="hud-btn install-btn" onClick={() => void promptInstall()}>
        <Icon name="install" />
        Installer l’application
      </button>
    );
  }
  if (!isIos()) return null;
  return (
    <div className="ios-install">
      <button type="button" className="hud-btn install-btn" onClick={() => setShowIos((s) => !s)} aria-expanded={showIos}>
        <Icon name="install" />
        Installer sur iPhone / iPad
      </button>
      {showIos && (
        <p className="ios-install-help">
          Dans Safari, touche le bouton <strong>Partager</strong> (le carré avec une flèche), puis <strong>Sur l’écran d’accueil</strong>.
        </p>
      )}
    </div>
  );
}
