/**
 * Sauvegarde dans localStorage, avec expiration (7 jours par défaut).
 * Toutes les clés sont préfixées par "crapette:" ; les erreurs (quota, mode privé) sont ignorées.
 */

const PREFIX = 'crapette:';
export const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface Envelope<T> {
  readonly savedAt: number;
  readonly expiresAt: number | null;
  readonly data: T;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Enregistre une valeur. `ttlMs: null` = pas d'expiration (préférences). */
export function save<T>(key: string, data: T, ttlMs: number | null = DEFAULT_TTL_MS): void {
  const now = Date.now();
  const envelope: Envelope<T> = { savedAt: now, expiresAt: ttlMs === null ? null : now + ttlMs, data };
  try {
    storage()?.setItem(PREFIX + key, JSON.stringify(envelope));
  } catch {
    // quota dépassé ou stockage indisponible : on continue sans sauvegarde
  }
}

function readEnvelope(fullKey: string): Envelope<unknown> | null {
  try {
    const raw = storage()?.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Envelope<unknown>>;
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.savedAt !== 'number') return null;
    return parsed as Envelope<unknown>;
  } catch {
    return null;
  }
}

/** Lit une valeur ; `validate` vérifie sa forme (données venant du disque = non fiables). */
export function load<T>(key: string, validate: (data: unknown) => data is T): T | null {
  const envelope = readEnvelope(PREFIX + key);
  if (!envelope) return null;
  if (envelope.expiresAt !== null && envelope.expiresAt < Date.now()) {
    remove(key);
    return null;
  }
  return validate(envelope.data) ? envelope.data : null;
}

export function remove(key: string): void {
  try {
    storage()?.removeItem(PREFIX + key);
  } catch {
    // ignoré
  }
}

/** Clés (sans le préfixe "crapette:") qui commencent par `prefix`. */
export function listKeys(prefix: string): string[] {
  const s = storage();
  if (!s) return [];
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX + prefix)) out.push(k.slice(PREFIX.length));
  }
  return out;
}

/** Supprime les entrées expirées ou illisibles. À appeler au démarrage. */
export function purgeExpired(now = Date.now()): void {
  const s = storage();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  for (const k of keys) {
    const envelope = readEnvelope(k);
    if (!envelope || (envelope.expiresAt !== null && envelope.expiresAt < now)) {
      try {
        s.removeItem(k);
      } catch {
        // ignoré
      }
    }
  }
}
