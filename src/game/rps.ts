import { CURRENT_DECK_VERSION, createSeededRng, generateRandomSeed } from "./prng";

export type RpsMove = "rock" | "paper" | "scissors";
export type RpsOutcome = "player" | "machine" | "tie";

export const RPS_TOTAL_ROUNDS = 15;
const RPS_MOVES: readonly RpsMove[] = ["rock", "paper", "scissors"];

export interface RpsRound {
  roundNumber: number;
  predictedPlayerMove: RpsMove;
  machineMove: RpsMove;
  playerMove: RpsMove;
  outcome: RpsOutcome;
  readCorrectly: boolean;
}

export interface RpsState {
  seed: string;
  totalRounds: number;
  nextMachineMove: RpsMove;
  nextPredictedPlayerMove: RpsMove;
  rounds: RpsRound[];
  done: boolean;
}

export function counterMove(move: RpsMove): RpsMove {
  if (move === "rock") return "paper";
  if (move === "paper") return "scissors";
  return "rock";
}

export function resolveRpsOutcome(
  player: RpsMove,
  machine: RpsMove,
): RpsOutcome {
  if (player === machine) return "tie";
  if (
    (player === "rock" && machine === "scissors") ||
    (player === "paper" && machine === "rock") ||
    (player === "scissors" && machine === "paper")
  ) {
    return "player";
  }
  return "machine";
}

function predictNextPlayerMove(
  rounds: readonly RpsRound[],
  seed: string,
): RpsMove {
  if (rounds.length === 0) {
    const rng = createSeededRng(CURRENT_DECK_VERSION, seed, "rps:0");
    return RPS_MOVES[rng.nextInt(3)]!;
  }

  const scores: Record<RpsMove, number> = {
    rock: 0.1,
    paper: 0.1,
    scissors: 0.1,
  };

  // 1. Recency-weighted throw frequency
  for (let i = 0; i < rounds.length; i += 1) {
    const w = Math.pow(0.82, rounds.length - 1 - i);
    scores[rounds[i]!.playerMove] += w * 0.8;
  }

  // 2. Markov-1 transition from last player throw
  const lastPlayer = rounds[rounds.length - 1]!.playerMove;
  for (let i = 1; i < rounds.length; i += 1) {
    if (rounds[i - 1]!.playerMove === lastPlayer) {
      const w = Math.pow(0.85, rounds.length - 1 - i);
      scores[rounds[i]!.playerMove] += w * 1.4;
    }
  }

  // 3. Outcome-conditioned shift (win-stay / lose-shift)
  const lastOutcome = rounds[rounds.length - 1]!.outcome;
  let stayCount = 0;
  let outcomeMatches = 0;
  for (let i = 1; i < rounds.length; i += 1) {
    if (rounds[i - 1]!.outcome === lastOutcome) {
      outcomeMatches += 1;
      if (rounds[i]!.playerMove === rounds[i - 1]!.playerMove) {
        stayCount += 1;
      }
    }
  }
  if (outcomeMatches > 0) {
    const stayRate = stayCount / outcomeMatches;
    if (stayRate >= 0.55) {
      scores[lastPlayer] += 1.2;
    } else if (stayRate <= 0.35) {
      scores[lastPlayer] -= 0.5;
    }
  }

  let best: RpsMove = "rock";
  let bestScore = -Infinity;
  for (const m of RPS_MOVES) {
    if (scores[m] > bestScore) {
      bestScore = scores[m];
      best = m;
    }
  }
  return best;
}

export function createRpsState(seed: string = generateRandomSeed()): RpsState {
  const predicted = predictNextPlayerMove([], seed);
  return {
    seed,
    totalRounds: RPS_TOTAL_ROUNDS,
    nextPredictedPlayerMove: predicted,
    nextMachineMove: counterMove(predicted),
    rounds: [],
    done: false,
  };
}

export function submitRpsMove(state: RpsState, playerMove: RpsMove): RpsState {
  if (state.done) return state;

  const outcome = resolveRpsOutcome(playerMove, state.nextMachineMove);
  const nextRound: RpsRound = {
    roundNumber: state.rounds.length + 1,
    predictedPlayerMove: state.nextPredictedPlayerMove,
    machineMove: state.nextMachineMove,
    playerMove,
    outcome,
    readCorrectly: playerMove === state.nextPredictedPlayerMove,
  };

  const nextRounds = [...state.rounds, nextRound];
  const done = nextRounds.length >= state.totalRounds;
  const nextPred = done
    ? state.nextPredictedPlayerMove
    : predictNextPlayerMove(nextRounds, state.seed);

  return {
    ...state,
    rounds: nextRounds,
    done,
    nextPredictedPlayerMove: nextPred,
    nextMachineMove: counterMove(nextPred),
  };
}

export function getRpsScores(state: RpsState): {
  machine: number;
  player: number;
  ties: number;
  reads: number;
} {
  let machine = 0;
  let player = 0;
  let ties = 0;
  let reads = 0;
  for (const r of state.rounds) {
    if (r.outcome === "machine") machine += 1;
    else if (r.outcome === "player") player += 1;
    else ties += 1;
    if (r.readCorrectly) reads += 1;
  }
  return { machine, player, ties, reads };
}
