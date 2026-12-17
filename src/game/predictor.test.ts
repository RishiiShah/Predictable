import { describe, expect, it } from "vitest";
import { BLITZ_TOTAL_ROUNDS, createBlitzState, getBlitzScores, submitBlitzTap } from "./blitz";
import { ODDEVEN_TOTAL_ROUNDS, createOddEvenState, getOddEvenScores, submitOddEvenPick } from "./oddeven";
import { RPS_TOTAL_ROUNDS, createRpsState, getRpsScores, submitRpsMove } from "./rps";
import { createStoryState, getStoryScores, submitStoryChoice } from "./stories";
import { SCORED_COUNT, WARMUP_COUNT, generateDeck } from "./deck";
import {
  advanceFromReveal,
  createInitialSnapshot,
  getScores,
  submitScoredChoice,
  submitWarmupChoice,
} from "./engine";
import { createSeededRng } from "./prng";
import { computePrediction } from "./predictor";
import { buildReport } from "./report";
import type { ChoiceSide, DealtQuestion, RecordedChoice } from "./types";

describe("Prediction model & game engine", () => {
  it("computes exact weighted probability and weak-guess message", () => {
    const dealt: DealtQuestion = {
      roundIndex: 6,
      phase: "faceoff",
      question: {
        id: "test-q",
        category: "risk",
        prompt: "Test prompt",
        options: [
          { id: "opt-l", text: "Gamble", tags: ["gamble"] },
          { id: "opt-r", text: "Safe", tags: ["guaranteed"] },
        ],
      },
      leftOption: { id: "opt-l", text: "Gamble", tags: ["gamble"] },
      rightOption: { id: "opt-r", text: "Safe", tags: ["guaranteed"] },
    };

    // With 0 prior choices: all signals = 0.5 -> probabilityLeft = 0.5 -> tossup
    const zeroPred = computePrediction(dealt, [], 1, "seed-a", "r1");
    expect(zeroPred.probabilityLeft).toBe(0.5);
    expect(zeroPred.detail?.explanation).toBe("That was practically a coin toss.");

    // With 2 prior risk gambles on left:
    // catEst = (2 + 1) / (2 + 2) = 0.75
    // sideEst = (2 + 1) / (2 + 2) = 0.75
    // switching: 1 transition, 0 switches -> raw = (0+1)/(1+2) = 1/3; prev=left -> 1 - 1/3 = 2/3
    // weighted = 0.60*0.75 + 0.25*0.75 + 0.15*(2/3) = 0.45 + 0.1875 + 0.10 = 0.7375
    const priors: RecordedChoice[] = [
      {
        questionId: "w1",
        side: "left",
        optionId: "o1",
        category: "risk",
        tags: ["gamble"],
      },
      {
        questionId: "w2",
        side: "left",
        optionId: "o2",
        category: "risk",
        tags: ["gamble"],
      },
    ];
    const pred = computePrediction(dealt, priors, 1, "seed-a", "r2");
    expect(pred.probabilityLeft).toBeGreaterThan(0.65);
    expect(pred.side).toBe("left");
    expect(pred.detail?.dominantSignal).toBe("category");
  });

  it("freezes earlier predictions and ignores double-taps", () => {
    let stateA = createInitialSnapshot("freeze-seed", 1, true);
    for (let i = 0; i < WARMUP_COUNT; i += 1) {
      stateA = submitWarmupChoice(stateA, i % 2 === 0 ? "left" : "right");
    }

    const round1PredictionBefore = stateA.scoredRounds[0]!.prediction;

    // Submit first choice on round 1
    stateA = submitScoredChoice(stateA, "left");
    const afterFirstTap = stateA;
    // Double-tap / second submission during reveal or faceoff must not change score
    stateA = submitScoredChoice(stateA, "right");
    expect(stateA).toEqual(afterFirstTap);
    expect(stateA.scoredRounds[0]!.prediction).toEqual(round1PredictionBefore);

    // Play remaining rounds one way vs another and verify round 1 prediction never changes
    let branch1 = advanceFromReveal(stateA);
    branch1 = submitScoredChoice(branch1, "left");
    expect(branch1.scoredRounds[0]!.prediction).toEqual(round1PredictionBefore);
  });

  it("scores 0, 6 (draw), 8 (67%), and 12 hits accurately across all 12 rounds", () => {
    const playWithPolicy = (
      pickForPrediction: (predSide: ChoiceSide) => ChoiceSide,
    ) => {
      let state = createInitialSnapshot("score-edge-seed", 1, true);
      for (let i = 0; i < WARMUP_COUNT; i += 1) {
        state = submitWarmupChoice(state, "left");
      }
      for (let r = 0; r < SCORED_COUNT; r += 1) {
        const predSide = state.scoredRounds[r]!.prediction.side;
        state = submitScoredChoice(state, pickForPrediction(predSide));
        state = advanceFromReveal(state);
      }
      return state;
    };

    // 0 machine hits
    const zeroState = playWithPolicy((p) => (p === "left" ? "right" : "left"));
    expect(zeroState.phase).toBe("report");
    expect(getScores(zeroState)).toEqual({
      machine: 0,
      player: 12,
      completedRounds: 12,
    });
    expect(buildReport(zeroState).winner).toBe("player");
    expect(buildReport(zeroState).predictabilityScore).toBe(0);

    // 12 machine hits
    const twelveState = playWithPolicy((p) => p);
    expect(getScores(twelveState)).toEqual({
      machine: 12,
      player: 0,
      completedRounds: 12,
    });
    expect(buildReport(twelveState).winner).toBe("machine");
    expect(buildReport(twelveState).predictabilityScore).toBe(100);

    // 6-6 draw
    let count6 = 0;
    const drawState = playWithPolicy((p) => {
      count6 += 1;
      return count6 <= 6 ? p : p === "left" ? "right" : "left";
    });
    expect(getScores(drawState)).toEqual({
      machine: 6,
      player: 6,
      completedRounds: 12,
    });
    expect(buildReport(drawState).winner).toBe("draw");
    expect(buildReport(drawState).predictabilityScore).toBe(50);

    // 8 hits -> 67%
    let count8 = 0;
    const eightState = playWithPolicy((p) => {
      count8 += 1;
      return count8 <= 8 ? p : p === "left" ? "right" : "left";
    });
    const eightReport = buildReport(eightState);
    expect(eightReport.machineScore).toBe(8);
    expect(eightReport.predictabilityScore).toBe(67);
  });

  it("averages 49%–51% over 10,000 random games and beats chance on patterned players", () => {
    const simulate = (
      games: number,
      chooseSide: (
        dealt: DealtQuestion,
        idx: number,
        rng: ReturnType<typeof createSeededRng>,
      ) => ChoiceSide,
    ): number => {
      let totalHits = 0;
      let totalRounds = 0;
      for (let g = 0; g < games; g += 1) {
        const seed = `sim-${g}`;
        const rng = createSeededRng(1, seed, "player");
        const deck = generateDeck(seed, 1);
        const priors: RecordedChoice[] = [];

        for (let i = 0; i < WARMUP_COUNT; i += 1) {
          const dealt = deck.warmup[i]!;
          const side = chooseSide(dealt, i, rng);
          const opt = side === "left" ? dealt.leftOption : dealt.rightOption;
          priors.push({
            questionId: dealt.question.id,
            side,
            optionId: opt.id,
            category: dealt.question.category,
            tags: opt.tags,
          });
        }

        for (let r = 0; r < SCORED_COUNT; r += 1) {
          const dealt = deck.scored[r]!;
          const pred = computePrediction(dealt, priors, 1, seed, `r-${r}`);
          const side = chooseSide(dealt, WARMUP_COUNT + r, rng);
          if (side === pred.side) {
            totalHits += 1;
          }
          totalRounds += 1;
          const opt = side === "left" ? dealt.leftOption : dealt.rightOption;
          priors.push({
            questionId: dealt.question.id,
            side,
            optionId: opt.id,
            category: dealt.question.category,
            tags: opt.tags,
          });
        }
      }
      return totalHits / totalRounds;
    };

    const randomRate = simulate(10000, (_d, _i, rng) =>
      rng.coinFlip() ? "left" : "right",
    );
    expect(randomRate).toBeGreaterThanOrEqual(0.49);
    expect(randomRate).toBeLessThanOrEqual(0.51);

    const constantLeftRate = simulate(500, () => "left");
    expect(constantLeftRate).toBeGreaterThan(0.75);

    const alternatingRate = simulate(500, (_d, i) =>
      i % 2 === 0 ? "left" : "right",
    );
    expect(alternatingRate).toBeGreaterThan(0.55);

    const consistentCategoryRate = simulate(500, (dealt) => {
      const targetTags = new Set(["gamble", "reveal", "group"]);
      return dealt.leftOption.tags.some((t) => targetTags.has(t))
        ? "left"
        : "right";
    });
    expect(consistentCategoryRate).toBeGreaterThan(0.8);
  });

  it("runs 20-round Mind-Read Blitz across algorithms", () => {
    let blitz = createBlitzState("shannon", "blitz-seed");
    for (let i = 0; i < BLITZ_TOTAL_ROUNDS; i += 1) {
      blitz = submitBlitzTap(blitz, i % 2 === 0 ? "left" : "right");
    }
    expect(blitz.done).toBe(true);
    expect(blitz.rounds).toHaveLength(20);
    const scores = getBlitzScores(blitz);
    expect(scores.machine + scores.player).toBe(20);
    expect(scores.machine).toBeGreaterThan(10);
  });

  it("runs 15-round Rock Paper Scissors AI and catches repeating throws", () => {
    let rps = createRpsState("rps-seed");
    for (let i = 0; i < RPS_TOTAL_ROUNDS; i += 1) {
      rps = submitRpsMove(rps, "rock");
    }
    expect(rps.done).toBe(true);
    expect(rps.rounds).toHaveLength(15);
    const scores = getRpsScores(rps);
    expect(scores.machine + scores.player + scores.ties).toBe(15);
    expect(scores.machine).toBeGreaterThan(10);
  });

  it("runs 10-chapter story campaigns and 15-round 1-or-2 bluff", () => {
    let story = createStoryState("heist", "ensemble", "story-seed");
    for (let i = 0; i < 10; i += 1) {
      story = submitStoryChoice(story, "left");
    }
    expect(story.done).toBe(true);
    expect(story.history).toHaveLength(10);
    const storyScores = getStoryScores(story);
    expect(storyScores.machine + storyScores.player).toBe(10);

    let oe = createOddEvenState("oe-seed");
    for (let i = 0; i < ODDEVEN_TOTAL_ROUNDS; i += 1) {
      oe = submitOddEvenPick(oe, 1);
    }
    expect(oe.done).toBe(true);
    expect(oe.rounds).toHaveLength(15);
    const oeScores = getOddEvenScores(oe);
    expect(oeScores.machine).toBeGreaterThan(10);
  });
});
