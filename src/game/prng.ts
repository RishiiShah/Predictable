/**
 * Deterministic PRNG (Mulberry32 + FNV-1a string hash) keyed by deck version and seed.
 */

export const CURRENT_DECK_VERSION = 1;

export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface SeededRng {
  next(): number;
  nextInt(maxExclusive: number): number;
  coinFlip(): boolean;
  shuffle<T>(items: readonly T[]): T[];
}

export function createSeededRng(
  deckVersion: number,
  seed: string,
  salt = "",
): SeededRng {
  const key = `v${deckVersion}:${seed}:${salt}`;
  let state = hashString(key) || 1;

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (maxExclusive: number): number => {
    if (maxExclusive <= 0) {
      throw new Error(`maxExclusive must be positive, got ${maxExclusive}`);
    }
    return Math.floor(next() * maxExclusive);
  };

  const coinFlip = (): boolean => next() < 0.5;

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = nextInt(i + 1);
      const temp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = temp;
    }
    return copy;
  };

  return { next, nextInt, coinFlip, shuffle };
}

export function generateRandomSeed(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < bytes.length; i += 1) {
    result += alphabet[(bytes[i] ?? 0) % alphabet.length] ?? "a";
  }
  return result;
}
