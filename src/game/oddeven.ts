import { CURRENT_DECK_VERSION, createSeededRng, generateRandomSeed } from "./prng";

export type FingerPick = 1 | 2;
export const ODDEVEN_TOTAL_ROUNDS = 15;

export interface OddEvenRound {
  roundNumber: number;
  machinePick: FingerPick;
  playerPick: FingerPick;
  hit: boolean;
}

export interface OddEvenState {
  seed: string;
  totalRounds: number;
  nextMachinePick: FingerPick;
  rounds: OddEvenRound[];
  done: boolean;
}

function predictNextFinger(
  rounds: readonly OddEvenRound[],
  seed: string,
): FingerPick {
  if (rounds.length === 0) {
    const rng = createSeededRng(CURRENT_DECK_VERSION, seed, "oe:0");
    return rng.coinFlip() ? 1 : 2;
  }

  let score1 = 0.5;
  let score2 = 0.5;

  // 1. Recency-weighted bias
  for (let i = 0; i < rounds.length; i += 1) {
    const w = Math.pow(0.8, rounds.length - 1 - i);
    if (rounds[i]!.playerPick === 1) score1 += w;
    else score2 += w;
  }

  // 2. Markov-1 transition from last pick
  const lastPick = rounds[rounds.length - 1]!.playerPick;
  for (let i = 1; i < rounds.length; i += 1) {
    if (rounds[i - 1]!.playerPick === lastPick) {
      const w = Math.pow(0.85, rounds.length - 1 - i) * 1.4;
      if (rounds[i]!.playerPick === 1) score1 += w;
      else score2 += w;
    }
  }

  // 3. Outcome reaction (hit-shift / miss-stay)
  const lastHit = rounds[rounds.length - 1]!.hit;
  let switchCount = 0;
  let sameOutcomeCount = 0;
  for (let i = 1; i < rounds.length; i += 1) {
    if (rounds[i - 1]!.hit === lastHit) {
      sameOutcomeCount += 1;
      if (rounds[i]!.playerPick !== rounds[i - 1]!.playerPick) {
        switchCount += 1;
      }
    }
  }
  if (sameOutcomeCount > 0) {
    const switchRate = switchCount / sameOutcomeCount;
    const altPick: FingerPick = lastPick === 1 ? 2 : 1;
    if (switchRate >= 0.55) {
      if (altPick === 1) score1 += 1.2;
      else score2 += 1.2;
    } else if (switchRate <= 0.35) {
      if (lastPick === 1) score1 += 1.2;
      else score2 += 1.2;
    }
  }

  return score1 >= score2 ? 1 : 2;
}

export function createOddEvenState(
  seed: string = generateRandomSeed(),
): OddEvenState {
  return {
    seed,
    totalRounds: ODDEVEN_TOTAL_ROUNDS,
    nextMachinePick: predictNextFinger([], seed),
    rounds: [],
    done: false,
  };
}

export function submitOddEvenPick(
  state: OddEvenState,
  playerPick: FingerPick,
): OddEvenState {
  if (state.done) return state;

  const hit = playerPick === state.nextMachinePick;
  const nextRound: OddEvenRound = {
    roundNumber: state.rounds.length + 1,
    machinePick: state.nextMachinePick,
    playerPick,
    hit,
  };

  const nextRounds = [...state.rounds, nextRound];
  const done = nextRounds.length >= state.totalRounds;

  return {
    ...state,
    rounds: nextRounds,
    done,
    nextMachinePick: done
      ? state.nextMachinePick
      : predictNextFinger(nextRounds, state.seed),
  };
}

export function getOddEvenScores(state: OddEvenState): {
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
