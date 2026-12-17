import { SCORED_COUNT, generateDeck } from "./deck";
import { CURRENT_DECK_VERSION, generateRandomSeed } from "./prng";
import type { ChoiceSide, DealtQuestion } from "./types";

export type DuelSeat = 1 | 2;
export type DuelStage = "lobby" | "predict" | "choose" | "reveal" | "report";

export interface DuelPlayer {
  name: string;
  connected: boolean;
}

export interface DuelRound {
  roundNumber: number;
  predictor: DuelSeat;
  chooser: DuelSeat;
  dealt: DealtQuestion;
  predictedSide: ChoiceSide | null;
  chosenSide: ChoiceSide | null;
  scoredSeat: DuelSeat | null;
}

export interface DuelPlayers {
  1: DuelPlayer | null;
  2: DuelPlayer | null;
}

export interface DuelState {
  code: string;
  seed: string;
  deckVersion: number;
  players: DuelPlayers;
  stage: DuelStage;
  totalRounds: number;
  currentRoundIndex: number;
  rounds: DuelRound[];
  rematchReady: { 1: boolean; 2: boolean };
}

export interface DuelSeatStats {
  points: number;
  readHits: number;
  readTotal: number;
  dodgeCount: number;
  choiceTotal: number;
}

export interface DuelScores {
  seats: { 1: DuelSeatStats; 2: DuelSeatStats };
  completedRounds: number;
  totalRounds: number;
}

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const MAX_NAME_LENGTH = 20;

export function isChoiceSide(value: unknown): value is ChoiceSide {
  return value === "left" || value === "right";
}

export function isDuelSeat(value: unknown): value is DuelSeat {
  return value === 1 || value === 2;
}

export function normalizeRoomCode(raw: string): string | null {
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  return ROOM_CODE_PATTERN.test(code) ? code : null;
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(ROOM_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i]! % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function normalizePlayerName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
  return cleaned || "Player";
}

function otherSeat(seat: DuelSeat): DuelSeat {
  return seat === 1 ? 2 : 1;
}

export function getDuelOpponentSeat(seat: DuelSeat): DuelSeat {
  return otherSeat(seat);
}

function clonePlayers(players: DuelPlayers): DuelPlayers {
  return {
    1: players[1] ? { ...players[1] } : null,
    2: players[2] ? { ...players[2] } : null,
  };
}

function buildRounds(seed: string, deckVersion: number): DuelRound[] {
  const deck = generateDeck(seed, deckVersion);
  const dealtRounds = deck.scored.slice(0, SCORED_COUNT);
  return dealtRounds.map((dealt, index) => {
    const predictor: DuelSeat = index % 2 === 0 ? 1 : 2;
    return {
      roundNumber: index + 1,
      predictor,
      chooser: otherSeat(predictor),
      dealt,
      predictedSide: null,
      chosenSide: null,
      scoredSeat: null,
    };
  });
}

export function createDuelState(
  code: string,
  seed: string = generateRandomSeed(),
  deckVersion: number = CURRENT_DECK_VERSION,
): DuelState {
  return {
    code: code.trim().toUpperCase(),
    seed,
    deckVersion,
    players: { 1: null, 2: null },
    stage: "lobby",
    totalRounds: SCORED_COUNT,
    currentRoundIndex: 0,
    rounds: [],
    rematchReady: { 1: false, 2: false },
  };
}

export function joinDuel(
  state: DuelState,
  rawName: string,
): { state: DuelState; seat: DuelSeat | null } {
  let seat: DuelSeat | null = null;
  if (state.players[1] === null) {
    seat = 1;
  } else if (state.players[2] === null) {
    seat = 2;
  } else {
    return { state, seat: null };
  }

  const players = clonePlayers(state.players);
  players[seat] = { name: normalizePlayerName(rawName), connected: true };
  const joined: DuelState = { ...state, players };

  if (joined.players[1] !== null && joined.players[2] !== null) {
    return {
      state: startDuelMatch(joined, joined.seed, joined.deckVersion),
      seat,
    };
  }
  return { state: joined, seat };
}

export function startDuelMatch(
  state: DuelState,
  seed: string = generateRandomSeed(),
  deckVersion: number = state.deckVersion,
): DuelState {
  if (state.players[1] === null || state.players[2] === null) {
    return state;
  }
  const rounds = buildRounds(seed, deckVersion);
  return {
    ...state,
    seed,
    deckVersion,
    stage: "predict",
    totalRounds: rounds.length,
    currentRoundIndex: 0,
    rounds,
    rematchReady: { 1: false, 2: false },
  };
}

export function connectDuelSeat(
  state: DuelState,
  seat: DuelSeat,
  connected: boolean,
): DuelState {
  const player = state.players[seat];
  if (!player || player.connected === connected) {
    return state;
  }
  const players = clonePlayers(state.players);
  players[seat] = { ...player, connected };
  return { ...state, players };
}

export function leaveDuel(state: DuelState, seat: DuelSeat): DuelState {
  if (state.players[seat] === null) {
    return state;
  }
  const players = clonePlayers(state.players);
  players[seat] = null;
  return {
    ...state,
    players,
    stage: "lobby",
    currentRoundIndex: 0,
    rounds: [],
    rematchReady: { 1: false, 2: false },
  };
}

export function submitDuelPrediction(
  state: DuelState,
  seat: DuelSeat,
  side: ChoiceSide,
): DuelState {
  if (state.stage !== "predict" || !isChoiceSide(side)) {
    return state;
  }
  const round = state.rounds[state.currentRoundIndex];
  if (
    !round ||
    state.players[seat] === null ||
    round.predictor !== seat ||
    round.predictedSide !== null
  ) {
    return state;
  }

  const nextRounds = [...state.rounds];
  nextRounds[state.currentRoundIndex] = { ...round, predictedSide: side };
  return { ...state, stage: "choose", rounds: nextRounds };
}

export function submitDuelChoice(
  state: DuelState,
  seat: DuelSeat,
  side: ChoiceSide,
): DuelState {
  if (state.stage !== "choose" || !isChoiceSide(side)) {
    return state;
  }
  const round = state.rounds[state.currentRoundIndex];
  if (
    !round ||
    state.players[seat] === null ||
    round.chooser !== seat ||
    round.predictedSide === null ||
    round.chosenSide !== null
  ) {
    return state;
  }

  const hit = side === round.predictedSide;
  const nextRounds = [...state.rounds];
  nextRounds[state.currentRoundIndex] = {
    ...round,
    chosenSide: side,
    scoredSeat: hit ? round.predictor : round.chooser,
  };
  return { ...state, stage: "reveal", rounds: nextRounds };
}

export function advanceDuelRound(state: DuelState, seat: DuelSeat): DuelState {
  if (state.stage !== "reveal" || state.players[seat] === null) {
    return state;
  }
  const nextIndex = state.currentRoundIndex + 1;
  if (nextIndex >= state.rounds.length) {
    return { ...state, stage: "report" };
  }
  return { ...state, stage: "predict", currentRoundIndex: nextIndex };
}

export function requestRematch(
  state: DuelState,
  seat: DuelSeat,
  nextSeed: string = generateRandomSeed(),
): DuelState {
  if (
    state.stage !== "report" ||
    state.players[seat] === null ||
    state.players[1] === null ||
    state.players[2] === null ||
    state.rematchReady[seat]
  ) {
    return state;
  }
  const rematchReady = { ...state.rematchReady, [seat]: true };
  if (!rematchReady[1] || !rematchReady[2]) {
    return { ...state, rematchReady };
  }
  return startDuelMatch(
    { ...state, rematchReady: { 1: false, 2: false } },
    nextSeed,
    state.deckVersion,
  );
}

export function getDuelScores(state: DuelState): DuelScores {
  const seats: { 1: DuelSeatStats; 2: DuelSeatStats } = {
    1: { points: 0, readHits: 0, readTotal: 0, dodgeCount: 0, choiceTotal: 0 },
    2: { points: 0, readHits: 0, readTotal: 0, dodgeCount: 0, choiceTotal: 0 },
  };
  let completedRounds = 0;

  for (const round of state.rounds) {
    if (round.scoredSeat !== null) {
      seats[round.scoredSeat].points += 1;
      completedRounds += 1;
    }
    if (round.predictedSide !== null && round.chosenSide !== null) {
      const hit = round.predictedSide === round.chosenSide;
      seats[round.predictor].readTotal += 1;
      if (hit) {
        seats[round.predictor].readHits += 1;
      }
      seats[round.chooser].choiceTotal += 1;
      if (!hit) {
        seats[round.chooser].dodgeCount += 1;
      }
    }
  }

  return { seats, completedRounds, totalRounds: state.rounds.length };
}

export function getDuelWinner(
  state: DuelState,
): DuelSeat | "draw" | null {
  if (state.stage !== "report") {
    return null;
  }
  const { seats } = getDuelScores(state);
  if (seats[1].points > seats[2].points) return 1;
  if (seats[2].points > seats[1].points) return 2;
  return "draw";
}

export function getDuelCurrentRole(
  state: DuelState,
  seat: DuelSeat,
): "predictor" | "chooser" | null {
  if (state.stage !== "predict" && state.stage !== "choose") {
    return null;
  }
  const round = state.rounds[state.currentRoundIndex];
  if (!round) return null;
  return round.predictor === seat ? "predictor" : "chooser";
}

export function toClientDuelState(
  state: DuelState,
  viewerSeat: DuelSeat,
): DuelState {
  const rounds = state.rounds.map((round) => ({ ...round }));
  const current = rounds[state.currentRoundIndex];
  if (
    current &&
    (state.stage === "predict" || state.stage === "choose") &&
    current.chooser === viewerSeat
  ) {
    rounds[state.currentRoundIndex] = { ...current, predictedSide: null };
  }
  return {
    ...state,
    players: clonePlayers(state.players),
    rematchReady: { ...state.rematchReady },
    rounds,
  };
}
