import type { PeerStatus } from '../../network/peer';

export type BadgeState = 'ok' | 'warn' | 'error';

/** Indicateur d'état de la connexion, toujours visible pendant une partie en ligne. */
export function ConnectionBadge({ state, text, detail }: { state: BadgeState; text: string; detail?: string | undefined }) {
  return (
    <span className={`conn-badge conn-${state}`} role="status" title={detail ?? text}>
      <span className="conn-dot" aria-hidden="true" />
      {text}
    </span>
  );
}

/** État vu par l'hôte : serveur de mise en relation + présence de l'invité. */
export function hostBadge(status: PeerStatus, guestConnected: boolean, guestName: string | null): { state: BadgeState; text: string; detail?: string } {
  if (status.kind === 'failed') return { state: 'error', text: 'Hors ligne', detail: status.message };
  if (status.kind === 'connecting') return { state: 'warn', text: 'Connexion…' };
  if (!guestName) return status.kind === 'online' ? { state: 'ok', text: 'En ligne' } : { state: 'warn', text: 'Reconnexion…', detail: status.message };
  if (guestConnected) return status.kind === 'online' ? { state: 'ok', text: 'Connecté' } : { state: 'ok', text: 'Connecté', detail: status.message };
  return { state: 'warn', text: `${guestName} déconnecté(e)`, detail: 'En attente de son retour : la partie reprendra automatiquement.' };
}

/** État vu par l'invité. */
export function guestBadge(status: PeerStatus, connected: boolean): { state: BadgeState; text: string; detail?: string } {
  if (connected) return { state: 'ok', text: 'Connecté' };
  if (status.kind === 'failed') return { state: 'error', text: 'Hors ligne', detail: status.message };
  if (status.kind === 'reconnecting') return { state: 'warn', text: 'Reconnexion…', detail: status.message };
  return { state: 'warn', text: 'Connexion…' };
}
