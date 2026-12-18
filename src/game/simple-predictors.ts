import { createSeededRng } from "./prng";
import { TOSSUP_THRESHOLD } from "./predictor";
import type {
  ChoiceSide,
  FrozenPrediction,
  PredictionDetail,
  RecordedChoice,
} from "./types";

export const SIMPLE_ALGORITHMS = ["frequency", "drift", "chain"] as const;
export type SimpleAlgorithm = (typeof SIMPLE_ALGORITHMS)[number];

export const DRIFT_DECAY = 0.9;
export const CHAIN_MIN_MATCHES = 2;

export function isSimpleAlgorithm(id: string): id is SimpleAlgorithm {
  return (SIMPLE_ALGORITHMS as readonly string[]).includes(id);
}

interface Estimate {
  probabilityLeft: number;
  explanation: string;
  dominantSignal: PredictionDetail["dominantSignal"];
}

/** Laplace-smoothed share of Left picks over every prior choice. */
function estimateFrequency(sides: readonly ChoiceSide[]): Estimate {
  const left = sides.filter((s) => s === "left").length;
  const total = sides.length;
  const p = (left + 1) / (total + 2);
  return {
    probabilityLeft: p,
    dominantSignal: "side",
    explanation: `You picked left ${left} of ${total} times so far.`,
  };
}

/** Beta posterior where each past pick decays, so recent picks weigh more. */
function estimateDrift(sides: readonly ChoiceSide[]): Estimate {
  let left = 0;
  let total = 0;
  for (const side of sides) {
    left = left * DRIFT_DECAY + (side === "left" ? 1 : 0);
    total = total * DRIFT_DECAY + 1;
  }
  const p = (left + 1) / (total + 2);
  return {
    probabilityLeft: p,
    dominantSignal: "side",
    explanation:
      p >= 0.5
        ? "Your recent picks lean left, and recent picks count more."
        : "Your recent picks lean right, and recent picks count more.",
  };
}

/** Order-2 chain: what followed the same last two picks before. Falls back to totals. */
function estimateChain(sides: readonly ChoiceSide[]): Estimate {
  const n = sides.length;
  if (n < 2) return estimateFrequency(sides);

  const a = sides[n - 2]!;
  const b = sides[n - 1]!;
  let matches = 0;
  let leftNext = 0;
  for (let i = 2; i < n; i += 1) {
    if (sides[i - 2] === a && sides[i - 1] === b) {
      matches += 1;
      if (sides[i] === "left") leftNext += 1;
    }
  }
  if (matches < CHAIN_MIN_MATCHES) {
    const fallback = estimateFrequency(sides);
    return {
      ...fallback,
      explanation: `Not enough ${a} then ${b} runs yet. Falling back to your totals.`,
    };
  }
  return {
    probabilityLeft: (leftNext + 1) / (matches + 2),
    dominantSignal: "pattern",
    explanation: `After ${a} then ${b} before, you picked left ${leftNext} of ${matches} times.`,
  };
}

const ESTIMATORS: Record<SimpleAlgorithm, (s: readonly ChoiceSide[]) => Estimate> = {
  frequency: estimateFrequency,
  drift: estimateDrift,
  chain: estimateChain,
};

/** Stats-only prediction. Same contract as computePrediction, no expert weights. */
export function simplePrediction(
  algorithm: SimpleAlgorithm,
  priorChoices: readonly RecordedChoice[],
  deckVersion: number,
  seed: string,
  roundId: string,
): FrozenPrediction {
  const sides = priorChoices.map((c) => c.side);
  const est = ESTIMATORS[algorithm](sides);
  const p = est.probabilityLeft;

  let switches = 0;
  for (let i = 1; i < sides.length; i += 1) {
    if (sides[i] !== sides[i - 1]) switches += 1;
  }
  const transitions = Math.max(0, sides.length - 1);

  let predictedSide: ChoiceSide;
  if (p > 0.5) predictedSide = "left";
  else if (p < 0.5) predictedSide = "right";
  else {
    const tieRng = createSeededRng(deckVersion, seed, `tie:${roundId}`);
    predictedSide = tieRng.coinFlip() ? "left" : "right";
  }

  const isTossup = Math.abs(p - 0.5) <= TOSSUP_THRESHOLD;
  const detail: PredictionDetail = {
    categoryMatchesLeft: 0,
    categoryTotal: 0,
    categoryEstimate: 0.5,
    leftPicks: sides.filter((s) => s === "left").length,
    totalAnswers: sides.length,
    sideEstimate: p,
    sideSwitches: switches,
    adjacentTransitions: transitions,
    switchingEstimate: 0.5,
    weightedContributions: { category: 0, side: p - 0.5, switching: 0 },
    dominantSignal: isTossup ? "tossup" : est.dominantSignal,
    explanation: isTossup ? "That was practically a coin toss." : est.explanation,
  };

  return {
    roundId,
    side: predictedSide,
    probabilityLeft: p,
    evidence: [
      `Left picks: ${detail.leftPicks}/${detail.totalAnswers}`,
      `Side switches: ${switches}/${transitions}`,
    ],
    detail,
  };
}
