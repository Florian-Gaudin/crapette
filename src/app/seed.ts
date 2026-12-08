/** Seed aléatoire (32 bits) pour une nouvelle donne. Hors du moteur, qui reste déterministe. */
export function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] ?? Math.floor(Math.random() * 2 ** 32);
}
