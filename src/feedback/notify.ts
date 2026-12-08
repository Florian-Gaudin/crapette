/**
 * Vibrations et notifications « C'est ton tour ».
 * - Onglet en arrière-plan : le titre clignote jusqu'au retour sur l'onglet.
 * - Notification système, seulement si le joueur l'a autorisée (demande faite au bon moment, jamais au chargement).
 */

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // non disponible
  }
}

export const notificationsSupported = (): boolean => typeof Notification !== 'undefined';
export const notificationsGranted = (): boolean => notificationsSupported() && Notification.permission === 'granted';

/** Demande l'autorisation (à appeler depuis un clic de l'utilisateur). */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

let blinkTimer: ReturnType<typeof setInterval> | null = null;
let originalTitle = '';

function stopBlink(): void {
  if (blinkTimer) clearInterval(blinkTimer);
  blinkTimer = null;
  if (originalTitle) document.title = originalTitle;
  document.removeEventListener('visibilitychange', onVisible);
}

function onVisible(): void {
  if (document.visibilityState === 'visible') stopBlink();
}

/** Le titre de l'onglet clignote tant que l'onglet est en arrière-plan. */
function blinkTitle(text: string): void {
  if (blinkTimer) return;
  originalTitle = document.title;
  let on = false;
  blinkTimer = setInterval(() => {
    on = !on;
    document.title = on ? text : originalTitle;
  }, 1000);
  document.title = text;
  document.addEventListener('visibilitychange', onVisible);
}

/**
 * Prévient le joueur si l'onglet n'est pas visible : titre clignotant + notification système.
 * Ne fait rien si l'onglet est au premier plan.
 */
export function notifyIfHidden(title: string, body: string): void {
  if (document.visibilityState !== 'hidden') return;
  blinkTitle(`🔔 ${title}`);
  if (!notificationsGranted()) return;
  try {
    const n = new Notification(title, { body, tag: 'crapette', icon: `${import.meta.env.BASE_URL}icons/icon-192.png` });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Certains navigateurs mobiles n'autorisent les notifications que via le service worker.
  }
}
