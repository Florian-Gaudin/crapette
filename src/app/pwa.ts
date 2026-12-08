/**
 * Application installable (PWA) : enregistrement du service worker, bannière de mise à jour,
 * et invitation à l'installation (beforeinstallprompt, ou consignes pour iOS).
 */
import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/** Événement non standard de Chrome/Edge/Android pour proposer l'installation. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  /** Une nouvelle version a été déployée : il suffit de recharger. */
  readonly needRefresh: boolean;
  /** Le jeu est en cache : il fonctionne désormais hors ligne. */
  readonly offlineReady: boolean;
  /** L'installation peut être proposée (Chrome, Edge, Android). */
  readonly canInstall: boolean;
}

let state: PwaState = { needRefresh: false, offlineReady: false, canInstall: false };
const listeners = new Set<() => void>();
let updateServiceWorker: ((reload?: boolean) => Promise<void>) | null = null;
let installEvent: BeforeInstallPromptEvent | null = null;

function set(patch: Partial<PwaState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function setupPwa(): void {
  if ('serviceWorker' in navigator) {
    updateServiceWorker = registerSW({
      onNeedRefresh: () => set({ needRefresh: true }),
      onOfflineReady: () => set({ offlineReady: true }),
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e as BeforeInstallPromptEvent;
    set({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    set({ canInstall: false });
  });
}

export function usePwa(): PwaState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Recharge la page sur la nouvelle version. */
export function applyUpdate(): void {
  if (updateServiceWorker) void updateServiceWorker(true);
  else window.location.reload();
}

export function dismissUpdate(): void {
  set({ needRefresh: false });
}

export function dismissOfflineReady(): void {
  set({ offlineReady: false });
}

/** Affiche la fenêtre d'installation du navigateur. */
export async function promptInstall(): Promise<void> {
  if (!installEvent) return;
  await installEvent.prompt();
  await installEvent.userChoice.catch(() => null);
  installEvent = null;
  set({ canInstall: false });
}

/** Déjà lancé comme application installée ? */
export function isStandalone(): boolean {
  return (
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone / iPad (Safari ne propose pas beforeinstallprompt : il faut passer par « Partager »). */
export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}
