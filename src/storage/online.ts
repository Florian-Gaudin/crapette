import type { HostRecord } from '../network/host';
import { isGameState } from './games';
import { listKeys, load, remove, save } from './persist';

/*
 * Sauvegardes du jeu en ligne (localStorage, expiration 7 jours) :
 * - host:<CODE>  : état complet de la partie, côté hôte (pour reprendre après un rechargement) ;
 * - guest:<CODE> : identifiant de l'invité (pour être reconnu à la reconnexion) ;
 * - pseudo       : dernier pseudo utilisé (sans expiration).
 */

function isHostRecord(data: unknown): data is HostRecord {
  if (typeof data !== 'object' || data === null) return false;
  const r = data as Partial<HostRecord>;
  return (
    r.v === 1 &&
    typeof r.code === 'string' &&
    typeof r.hostName === 'string' &&
    typeof r.rules === 'object' &&
    typeof r.round === 'number' &&
    (r.game === null || isGameState(r.game))
  );
}

export interface GuestRecord {
  readonly clientId: string;
  readonly name: string;
}

const isGuestRecord = (data: unknown): data is GuestRecord =>
  typeof data === 'object' && data !== null && typeof (data as GuestRecord).clientId === 'string' && typeof (data as GuestRecord).name === 'string';

/** Complète une sauvegarde d'une version antérieure (sans score). */
const withDefaults = (r: HostRecord): HostRecord => ({ ...r, score: r.score ?? [0, 0], scoredRound: r.scoredRound ?? 0 });

export const loadHostRecord = (code: string): HostRecord | null => {
  const r = load(`host:${code}`, isHostRecord);
  return r ? withDefaults(r) : null;
};
export const saveHostRecord = (record: HostRecord): void => save(`host:${record.code}`, record);
export const removeHostRecord = (code: string): void => remove(`host:${code}`);

/** Toutes les parties hébergées sauvegardées sur cet appareil. */
export function listHostRecords(): HostRecord[] {
  return listKeys('host:')
    .map((key) => load(key, isHostRecord))
    .filter((r): r is HostRecord => r !== null)
    .map(withDefaults);
}

export const loadGuestRecord = (code: string): GuestRecord | null => load(`guest:${code}`, isGuestRecord);
export const saveGuestRecord = (code: string, record: GuestRecord): void => save(`guest:${code}`, record);

const isString = (d: unknown): d is string => typeof d === 'string';
export const loadPseudo = (): string | null => load('pseudo', isString);
export const savePseudo = (pseudo: string): void => save('pseudo', pseudo, null);

/** Identifiant aléatoire pour reconnaître un invité. */
export function newClientId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}
