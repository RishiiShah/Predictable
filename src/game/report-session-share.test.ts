import { describe, expect, it } from "vitest";
import { computeLongestHitStreak, getSelfReportJoke, selectTitle } from "./report";
import { createSessionAdapter } from "./session";
import { buildChallengeFragment, parseChallengeFragment } from "./share-link";
import type { RecordedChoice, ScoredRound } from "./types";

function makeChoice(
  side: "left" | "right",
  tag: string,
  idx: number,
): RecordedChoice {
  return {
    questionId: `q-${idx}`,
    side,
    optionId: `opt-${idx}`,
    category: "risk",
    tags: [tag],
  };
}

function makeRound(roundNumber: number, hit: boolean): ScoredRound {
  return {
    roundNumber,
    dealt: {
      roundIndex: 5 + roundNumber,
      phase: "faceoff",
      question: {
        id: `q-${roundNumber}`,
        category: "risk",
        prompt: "Test?",
        options: [
          { id: "a", text: "A", tags: ["guaranteed"] },
          { id: "b", text: "B", tags: ["gamble"] },
        ],
      },
      leftOption: { id: "a", text: "A", tags: ["guaranteed"] },
      rightOption: { id: "b", text: "B", tags: ["gamble"] },
    },
    prediction: {
      roundId: `r-${roundNumber}`,
      side: "left",
      probabilityLeft: 0.6,
      evidence: [],
    },
    choice: makeChoice(hit ? "left" : "right", "guaranteed", roundNumber),
    hit,
  };
}

describe("Report titles, session storage, and challenge links", () => {
  it("applies title precedence in exact PRD order", () => {
    const gambleChoices = Array.from({ length: 18 }, (_, i) =>
      makeChoice("left", i < 6 ? "gamble" : "guaranteed", i),
    );
    const finalFourMissed = Array.from({ length: 12 }, (_, i) =>
      makeRound(i + 1, i < 8),
    );
    // Plot Twist beats Mystery Box Regular
    expect(selectTitle(gambleChoices, finalFourMissed).name).toBe(
      "The Plot Twist",
    );

    const allHits = Array.from({ length: 12 }, (_, i) => makeRound(i + 1, true));
    expect(selectTitle(gambleChoices, allHits).name).toBe(
      "Mystery Box Regular",
    );

    const revealChoices = Array.from({ length: 18 }, (_, i) =>
      makeChoice("left", i < 5 ? "reveal" : "wait", i),
    );
    expect(selectTitle(revealChoices, allHits).name).toBe("Spoiler Enthusiast");

    const groupChoices = Array.from({ length: 18 }, (_, i) =>
      makeChoice("left", i < 5 ? "group" : "alone", i),
    );
    expect(selectTitle(groupChoices, allHits).name).toBe("Committee Chair");

    const habitChoices = Array.from({ length: 18 }, (_, i) =>
      makeChoice(i < 15 ? "right" : "left", "wait", i),
    );
    expect(selectTitle(habitChoices, allHits).name).toBe("Creature of Habit");

    const balancedChoices = Array.from({ length: 18 }, (_, i) =>
      makeChoice(i % 2 === 0 ? "left" : "right", "wait", i),
    );
    expect(selectTitle(balancedChoices, allHits).name).toBe(
      "Under Further Investigation",
    );
  });

  it("computes longest hit streak and self-report joke accurately", () => {
    const rounds = [
      makeRound(1, true),
      makeRound(2, true),
      makeRound(3, false),
      makeRound(4, true),
      makeRound(5, true),
      makeRound(6, true),
      makeRound(7, false),
    ];
    expect(computeLongestHitStreak(rounds)).toBe(3);
    expect(getSelfReportJoke("yes", "player")).toContain("worked");
    expect(getSelfReportJoke(null, "machine")).toBeNull();
  });

  it("falls back to memory when sessionStorage is blocked", () => {
    const blockedStorage = {
      getItem: () => {
        throw new Error("Blocked");
      },
      setItem: () => {
        throw new Error("Blocked");
      },
      removeItem: () => {
        throw new Error("Blocked");
      },
    } as unknown as Storage;

    const adapter = createSessionAdapter(blockedStorage);
    expect(adapter.storageAvailable).toBe(false);
    expect(adapter.load()).toBeNull();
  });

  it("handles a throwing sessionStorage getter", () => {
    const original = Object.getOwnPropertyDescriptor(window, "sessionStorage");
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("Blocked");
      },
    });
    try {
      const adapter = createSessionAdapter();
      expect(adapter.storageAvailable).toBe(false);
      expect(adapter.load()).toBeNull();
    } finally {
      if (original) {
        Object.defineProperty(window, "sessionStorage", original);
      } else {
        Reflect.deleteProperty(window, "sessionStorage");
      }
    }
  });

  it("encodes and validates challenge links with only version and seed", () => {
    const fragment = buildChallengeFragment("abc123xy", 1);
    expect(fragment).toBe("#v=1&s=abc123xy");
    expect(parseChallengeFragment(fragment)).toEqual({
      status: "valid",
      deckVersion: 1,
      seed: "abc123xy",
    });

    expect(parseChallengeFragment("#v=99&s=abc123xy").status).toBe("invalid");
    expect(parseChallengeFragment("#v=1&s=bad!seed").status).toBe("invalid");
    expect(parseChallengeFragment("").status).toBe("none");
  });
});
