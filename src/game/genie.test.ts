import { describe, expect, it } from "vitest";
import {
  GENIE_CHARACTERS,
  GENIE_MAX_QUESTIONS,
  type GenieCharacter,
  type GenieState,
  answerGenie,
  confirmGenieGuess,
  createGenieState,
} from "./genie";

function playAgainst(target: GenieCharacter): GenieState {
  let state = createGenieState();
  while (state.phase === "asking") {
    const trait = state.currentTrait!;
    state = answerGenie(state, target.traits.includes(trait) ? "yes" : "no");
  }
  while (state.phase === "guess") {
    const correct = state.currentGuess === target;
    state = confirmGenieGuess(state, correct);
  }
  return state;
}

describe("Genie", () => {
  it("guesses every character within the question limit", () => {
    for (const target of GENIE_CHARACTERS) {
      const end = playAgainst(target);
      expect(end.phase, target.name).toBe("won");
      expect(end.questionCount, target.name).toBeLessThanOrEqual(GENIE_MAX_QUESTIONS);
    }
  });

  it("never asks the same trait twice", () => {
    let state = createGenieState();
    const seen = new Set<string>();
    while (state.phase === "asking") {
      const trait = state.currentTrait!;
      expect(seen.has(trait)).toBe(false);
      seen.add(trait);
      state = answerGenie(state, "unknown");
    }
  });

  it("ends lost when every candidate is ruled out", () => {
    let state = createGenieState();
    while (state.phase === "asking") state = answerGenie(state, "unknown");
    while (state.phase === "guess") state = confirmGenieGuess(state, false);
    expect(state.phase).toBe("lost");
  });

  it("starts with all characters and asks before guessing", () => {
    const state = createGenieState();
    expect(state.candidates).toHaveLength(GENIE_CHARACTERS.length);
    expect(state.phase).toBe("asking");
    expect(state.currentTrait).not.toBeNull();
  });
});
