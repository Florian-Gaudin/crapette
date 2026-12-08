import { useState } from 'react';
import type { RulesConfig } from '../../engine';
import { shareLink } from '../../network/code';
import { RulesSummary } from '../RulesSummary';
import { ConnectionBadge, type BadgeState } from './ConnectionBadge';
import { QrCode } from './QrCode';
import { useSettings } from '../../app/settings';
import { notificationsSupported, requestNotificationPermission } from '../../feedback/notify';

interface LobbyProps {
  readonly role: 'host' | 'guest';
  readonly code: string;
  readonly rules: RulesConfig;
  readonly hostName: string;
  readonly guestName: string | null;
  readonly guestConnected: boolean;
  readonly badge: { readonly state: BadgeState; readonly text: string; readonly detail?: string | undefined };
  /** Message d'erreur réseau à afficher (hôte hors ligne…). */
  readonly problem?: string | undefined;
  readonly onStart?: () => void;
  readonly onLeave: () => void;
}

/** Salle d'attente : partage du code (hôte), règles de la partie, arrivée de l'adversaire. */
export function Lobby({ role, code, rules, hostName, guestName, guestConnected, badge, problem, onStart, onLeave }: LobbyProps) {
  const link = shareLink(code);
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copie ce lien :', link);
    }
  };

  const share = () => {
    navigator.share({ title: 'Crapette', text: `${hostName} t’invite à une partie de Crapette (code ${code})`, url: link }).catch(() => {});
  };

  const ready = role === 'host' && guestName !== null && guestConnected;
  const { settings } = useSettings();
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'denied'));
  const askPermission = async () => {
    await requestNotificationPermission();
    setPermission(Notification.permission);
  };

  return (
    <main className="page lobby">
      <div className="panel">
        <div className="lobby-top">
          <h1>{role === 'host' ? 'Partie en ligne' : `Partie de ${hostName}`}</h1>
          <ConnectionBadge {...badge} />
        </div>

        {role === 'host' && (
          <section className="share" aria-label="Inviter un adversaire">
            <p className="muted">Donne ce code à ton adversaire, ou envoie-lui le lien :</p>
            <p className="share-code" aria-label={`Code de la partie : ${code.split('').join(' ')}`}>
              {code.slice(0, 3)}
              <span className="share-code-gap" />
              {code.slice(3)}
            </p>
            <div className="share-actions">
              <button type="button" className="btn btn-primary" onClick={copy}>
                {copied ? '✓ Lien copié' : 'Copier le lien'}
              </button>
              {canShare && (
                <button type="button" className="btn" onClick={share}>
                  Partager…
                </button>
              )}
            </div>
            <QrCode text={link} label={`QR code du lien de la partie ${code}`} />
          </section>
        )}

        {problem && (
          <p className="notice notice-error" role="alert">
            {problem}
          </p>
        )}

        <section className="lobby-status" aria-live="polite">
          {role === 'host' ? (
            guestName === null ? (
              <>
                <p className="waiting">
                  <span className="spinner" aria-hidden="true" /> En attente de ton adversaire…
                </p>
                {settings.notifications && permission === 'default' && (
                  <button type="button" className="btn btn-small" onClick={() => void askPermission()}>
                    🔔 Me prévenir de son arrivée
                  </button>
                )}
              </>
            ) : guestConnected ? (
              <p className="joined">✓ {guestName} a rejoint la partie.</p>
            ) : (
              <p className="waiting">
                <span className="spinner" aria-hidden="true" /> {guestName} s’est déconnecté(e)… en attente de son retour.
              </p>
            )
          ) : (
            <p className="waiting">
              <span className="spinner" aria-hidden="true" /> Connecté ! En attente que {hostName} lance la partie…
            </p>
          )}
        </section>

        <RulesSummary rules={rules} />

        <div className="setup-actions">
          <button type="button" className="btn" onClick={onLeave}>
            Accueil
          </button>
          {role === 'host' && (
            <button type="button" className="btn btn-primary" disabled={!ready} onClick={onStart}>
              Commencer la partie
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
