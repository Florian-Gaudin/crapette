/**
 * Codes de partie : 6 caractères sans ambiguïté (ni 0/O, ni 1/I/L).
 * L'identifiant PeerJS de l'hôte s'en déduit : l'invité se connecte directement avec le code.
 */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const PEER_ID_PREFIX = 'crapette-v1-';

export function generateCode(random: (max: number) => number = cryptoRandom): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[random(CODE_ALPHABET.length)];
  return code;
}

function cryptoRandom(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) % max;
}

/** Met en forme une saisie : majuscules, caractères hors alphabet (espaces, tirets…) ignorés. */
export function normalizeCode(input: string): string {
  return [...input.toUpperCase()]
    .filter((ch) => CODE_ALPHABET.includes(ch))
    .join('')
    .slice(0, CODE_LENGTH);
}

export const isValidCode = (code: string): boolean =>
  code.length === CODE_LENGTH && [...code].every((ch) => CODE_ALPHABET.includes(ch));

export const hostPeerId = (code: string): string => PEER_ID_PREFIX + code;

/** Lien de partage vers une partie (routage par hash). */
export function shareLink(code: string, location: Pick<Location, 'origin' | 'pathname'> = window.location): string {
  return `${location.origin}${location.pathname}#/partie/${code}`;
}
