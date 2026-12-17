import { CURRENT_DECK_VERSION } from "./prng";

export interface ChallengeLinkParams {
  deckVersion: number;
  seed: string;
}

export type ParseChallengeResult =
  | { status: "none" }
  | { status: "valid"; deckVersion: number; seed: string }
  | { status: "invalid"; reason: string };

const SEED_PATTERN = /^[a-zA-Z0-9_-]{3,32}$/;

export function buildChallengeFragment(
  seed: string,
  deckVersion: number = CURRENT_DECK_VERSION,
): string {
  const params = new URLSearchParams();
  params.set("v", String(deckVersion));
  params.set("s", seed);
  return `#${params.toString()}`;
}

export function buildChallengeUrl(
  baseUrl: string,
  seed: string,
  deckVersion: number = CURRENT_DECK_VERSION,
): string {
  const cleanBase = baseUrl.split("#")[0];
  return `${cleanBase}${buildChallengeFragment(seed, deckVersion)}`;
}

export function parseChallengeFragment(hash: string): ParseChallengeResult {
  const trimmed = hash.replace(/^#/, "").trim();
  if (!trimmed) {
    return { status: "none" };
  }

  const params = new URLSearchParams(trimmed);
  const rawVersion = params.get("v");
  const rawSeed = params.get("s");

  if (!rawVersion || !rawSeed) {
    return {
      status: "invalid",
      reason:
        "That challenge link is incomplete. Start a fresh game to generate a new deck.",
    };
  }

  const deckVersion = Number.parseInt(rawVersion, 10);
  if (
    !Number.isInteger(deckVersion) ||
    String(deckVersion) !== rawVersion ||
    deckVersion !== CURRENT_DECK_VERSION
  ) {
    return {
      status: "invalid",
      reason:
        "That challenge link uses an older or unknown deck version. Start a fresh game instead.",
    };
  }

  if (!SEED_PATTERN.test(rawSeed)) {
    return {
      status: "invalid",
      reason:
        "That challenge link has an invalid deck seed. Start a fresh game to play.",
    };
  }

  return {
    status: "valid",
    deckVersion,
    seed: rawSeed,
  };
}
