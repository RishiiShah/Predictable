import { CURRENT_DECK_VERSION, generateRandomSeed } from "./prng";
import { computePrediction } from "./predictor";
import type {
  ChoiceSide,
  DealtQuestion,
  PredictorAlgorithm,
  RecordedChoice,
  ScoredRound,
} from "./types";

export const BLITZ_TOTAL_ROUNDS = 20;

export interface BlitzRound {
  roundNumber: number;
  predictedSide: ChoiceSide;
  chosenSide: ChoiceSide;
  hit: boolean;
  probabilityLeft: number;
}

export interface BlitzState {
  seed: string;
  algorithm: PredictorAlgorithm;
  totalRounds: number;
  currentPrediction: { side: ChoiceSide; probabilityLeft: number };
  rounds: BlitzRound[];
  done: boolean;
}

const SYNTHETIC_DEALT: DealtQuestion = {
  roundIndex: 0,
  phase: "faceoff",
  question: {
    id: "blitz-binary",
    category: "risk",
    prompt: "Pick Left or Right",
    options: [
      { id: "blitz-l", text: "Left", tags: ["guaranteed"] },
      { id: "blitz-r", text: "Right", tags: ["gamble"] },
    ],
  },
  leftOption: { id: "blitz-l", text: "Left", tags: ["guaranteed"] },
  rightOption: { id: "blitz-r", text: "Right", tags: ["gamble"] },
};

function predictNextBlitz(
  rounds: readonly BlitzRound[],
  seed: string,
  algorithm: PredictorAlgorithm,
): { side: ChoiceSide; probabilityLeft: number } {
  const priors: RecordedChoice[] = rounds.map((r) => ({
    questionId: `blitz-${r.roundNumber}`,
    side: r.chosenSide,
    optionId: r.chosenSide === "left" ? "blitz-l" : "blitz-r",
  }));

  const priorScored: ScoredRound[] = rounds.map((r) => ({
    roundNumber: r.roundNumber,
    dealt: SYNTHETIC_DEALT,
    prediction: {
      roundId: `blitz-${r.roundNumber}`,
      side: r.predictedSide,
      probabilityLeft: r.probabilityLeft,
      evidence: [],
    },
    choice: {
      questionId: `blitz-${r.roundNumber}`,
      side: r.chosenSide,
      optionId: r.chosenSide === "left" ? "blitz-l" : "blitz-r",
    },
    hit: r.hit,
  }));

  const pred = computePrediction(
    SYNTHETIC_DEALT,
    priors,
    CURRENT_DECK_VERSION,
    seed,
    `blitz-${rounds.length + 1}`,
    priorScored,
    algorithm,
  );
  return { side: pred.side, probabilityLeft: pred.probabilityLeft };
}

export function createBlitzState(
  algorithm: PredictorAlgorithm = "shannon",
  seed: string = generateRandomSeed(),
): BlitzState {
  return {
    seed,
    algorithm,
    totalRounds: BLITZ_TOTAL_ROUNDS,
    currentPrediction: predictNextBlitz([], seed, algorithm),
    rounds: [],
    done: false,
  };
}

export function submitBlitzTap(
  state: BlitzState,
  side: ChoiceSide,
): BlitzState {
  if (state.done) return state;

  const hit = side === state.currentPrediction.side;
  const nextRound: BlitzRound = {
    roundNumber: state.rounds.length + 1,
    predictedSide: state.currentPrediction.side,
    chosenSide: side,
    hit,
    probabilityLeft: state.currentPrediction.probabilityLeft,
  };

  const nextRounds = [...state.rounds, nextRound];
  const done = nextRounds.length >= state.totalRounds;

  return {
    ...state,
    rounds: nextRounds,
    done,
    currentPrediction: done
      ? state.currentPrediction
      : predictNextBlitz(nextRounds, state.seed, state.algorithm),
  };
}

export function getBlitzScores(state: BlitzState): {
  machine: number;
  player: number;
} {
  let machine = 0;
  let player = 0;
  for (const r of state.rounds) {
    if (r.hit) machine += 1;
    else player += 1;
  }
  return { machine, player };
}
