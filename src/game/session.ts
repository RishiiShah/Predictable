import { SNAPSHOT_VERSION } from "./engine";
import type { GamePhase, SessionSnapshot } from "./types";

const STORAGE_KEY = "predictable.session.v1";

const VALID_PHASES: readonly GamePhase[] = [
  "start",
  "warmup",
  "faceoff",
  "reveal",
  "report",
];

export interface SessionAdapter {
  readonly storageAvailable: boolean;
  load(): SessionSnapshot | null;
  save(snapshot: SessionSnapshot): void;
  clear(): void;
}

export function isValidSnapshot(data: unknown): data is SessionSnapshot {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  if (obj.snapshotVersion !== SNAPSHOT_VERSION) return false;
  if (typeof obj.deckVersion !== "number" || obj.deckVersion < 1) return false;
  if (typeof obj.seed !== "string" || obj.seed.length === 0) return false;
  if (!VALID_PHASES.includes(obj.phase as GamePhase)) return false;
  if (typeof obj.currentIndex !== "number" || obj.currentIndex < 0)
    return false;
  if (!Array.isArray(obj.warmupChoices)) return false;
  if (!Array.isArray(obj.scoredRounds)) return false;
  return true;
}

function testSessionStorage(storage: Storage | undefined): boolean {
  if (!storage) return false;
  try {
    const testKey = "__predictable_storage_check__";
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

function getSessionStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function createSessionAdapter(
  storage: Storage | undefined = typeof window !== "undefined"
    ? getSessionStorage()
    : undefined,
): SessionAdapter {
  const available = testSessionStorage(storage);
  let memoryFallback: SessionSnapshot | null = null;

  return {
    storageAvailable: available,
    load(): SessionSnapshot | null {
      if (!available || !storage) {
        return memoryFallback;
      }
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed: unknown = JSON.parse(raw);
        if (!isValidSnapshot(parsed)) {
          storage.removeItem(STORAGE_KEY);
          return null;
        }
        return parsed;
      } catch {
        return null;
      }
    },
    save(snapshot: SessionSnapshot): void {
      memoryFallback = snapshot;
      if (!available || !storage) return;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore quota/security errors; memoryFallback holds latest state
      }
    },
    clear(): void {
      memoryFallback = null;
      if (!available || !storage) return;
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors on clear
      }
    },
  };
}
