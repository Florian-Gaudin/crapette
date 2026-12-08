/**
 * Coordination entre onglets du même navigateur (BroadcastChannel).
 * Sert à savoir si une partie est déjà hébergée dans un autre onglet : dans ce cas, ouvrir
 * le lien de la partie dans un nouvel onglet doit faire de cet onglet l'INVITÉ (pratique pour tester).
 */
const CHANNEL = 'crapette-tabs';

type TabMessage = { type: 'who-hosts'; code: string } | { type: 'hosting'; code: string };

/** Déclare cet onglet comme hôte de `code` (répond aux questions des autres onglets). */
export function announceHosting(code: string): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (e: MessageEvent<TabMessage>) => {
    if (e.data?.type === 'who-hosts' && e.data.code === code) channel.postMessage({ type: 'hosting', code } satisfies TabMessage);
  };
  return () => channel.close();
}

/** Un autre onglet héberge-t-il déjà `code` ? (réponse en quelques centaines de millisecondes) */
export function isHostedInAnotherTab(code: string, timeoutMs = 400): Promise<boolean> {
  if (typeof BroadcastChannel === 'undefined') return Promise.resolve(false);
  return new Promise((resolve) => {
    const channel = new BroadcastChannel(CHANNEL);
    const done = (value: boolean) => {
      clearTimeout(timer);
      channel.close();
      resolve(value);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    channel.onmessage = (e: MessageEvent<TabMessage>) => {
      if (e.data?.type === 'hosting' && e.data.code === code) done(true);
    };
    channel.postMessage({ type: 'who-hosts', code } satisfies TabMessage);
  });
}

/** Marque (pour cet onglet seulement) qu'il est l'hôte de `code` : survit à un rechargement. */
export const markTabAsHost = (code: string): void => {
  try {
    sessionStorage.setItem(`crapette:hosting:${code}`, '1');
  } catch {
    // ignoré
  }
};

export const isTabHost = (code: string): boolean => {
  try {
    return sessionStorage.getItem(`crapette:hosting:${code}`) === '1';
  } catch {
    return false;
  }
};
