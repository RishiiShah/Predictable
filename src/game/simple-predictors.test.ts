import { describe, expect, it } from "vitest";
import { ALGORITHM_CATALOG, computePrediction } from "./predictor";
import type { ChoiceSide, DealtQuestion, RecordedChoice } from "./types";

const dealt: DealtQuestion = {
  roundIndex: 0,
  phase: "faceoff",
  question: {
    id: "q",
    category: "risk",
    prompt: "Pick",
    options: [
      { id: "l", text: "L", tags: ["gamble"] },
      { id: "r", text: "R", tags: ["guaranteed"] },
    ],
  },
  leftOption: { id: "l", text: "L", tags: ["gamble"] },
  rightOption: { id: "r", text: "R", tags: ["guaranteed"] },
};

function history(sides: ChoiceSide[]): RecordedChoice[] {
  return sides.map((side, i) => ({
    questionId: `q${i}`,
    side,
    optionId: side === "left" ? "l" : "r",
    category: "risk",
    tags: side === "left" ? ["gamble"] : ["guaranteed"],
  }));
}

function predict(algo: Parameters<typeof computePrediction>[6], sides: ChoiceSide[]) {
  return computePrediction(dealt, history(sides), 1, "seed", "round-1", [], algo);
}

describe("stats predictors", () => {
  it("lists the new algorithms in the catalog", () => {
    const ids = ALGORITHM_CATALOG.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["frequency", "drift", "chain"]));
  });

  it("frequency leans toward the side picked more often", () => {
    expect(predict("frequency", ["left", "left", "left", "right"]).side).toBe("left");
    expect(predict("frequency", ["right", "right", "right", "left"]).side).toBe("right");
  });

  it("drift weighs recent picks more than old ones", () => {
    const sides: ChoiceSide[] = [...Array(4).fill("left"), ...Array(10).fill("right")];
    expect(predict("drift", sides).side).toBe("right");
  });

  it("chain repeats what followed the same last two picks", () => {
    // After left,right the player went left twice and right once.
    const sides: ChoiceSide[] = ["left", "right", "left", "left", "right", "left", "left", "right"];
    const pred = predict("chain", [...sides, "left", "right"]);
    expect(pred.side).toBe("left");
    expect(pred.detail?.dominantSignal).toBe("pattern");
  });

  it("chain falls back to totals with no matching history", () => {
    const pred = predict("chain", ["left", "left", "left"]);
    expect(pred.side).toBe("left");
    expect(pred.detail?.explanation).toContain("Falling back");
  });

  it("is deterministic for the same seed and history", () => {
    const a = predict("drift", ["left", "right"]);
    const b = predict("drift", ["left", "right"]);
    expect(a).toEqual(b);
  });
});
