import { describe, expect, it } from "vitest";
import { generateDeck } from "./deck";
import {
  advanceDuelRound,
  connectDuelSeat,
  createDuelState,
  generateRoomCode,
  getDuelCurrentRole,
  getDuelScores,
  getDuelWinner,
  joinDuel,
  leaveDuel,
  normalizePlayerName,
  normalizeRoomCode,
  requestRematch,
  startDuelMatch,
  submitDuelChoice,
  submitDuelPrediction,
  toClientDuelState,
  type DuelState,
} from "./duel";
import {
  parseClientRoomMessage,
  parseServerRoomMessage,
  roomSocketUrl,
} from "./protocol";
import type { ChoiceSide } from "./types";

const CODE = "ABC234";
const SEED = "testseed1";

function startedDuel(): DuelState {
  const created = createDuelState(CODE, SEED, 1);
  const first = joinDuel(created, "Alex");
  const second = joinDuel(first.state, "Sam");
  expect(second.seat).toBe(2);
  return second.state;
}

function playRound(
  state: DuelState,
  predictedSide: ChoiceSide,
  chosenSide: ChoiceSide,
): DuelState {
  const round = state.rounds[state.currentRoundIndex]!;
  const afterPredict = submitDuelPrediction(
    state,
    round.predictor,
    predictedSide,
  );
  expect(afterPredict.stage).toBe("choose");
  const afterChoice = submitDuelChoice(
    afterPredict,
    round.chooser,
    chosenSide,
  );
  expect(afterChoice.stage).toBe("reveal");
  return afterChoice;
}

function finishMatch(
  state: DuelState,
  chooserFor: (roundNumber: number) => ChoiceSide = () => "left",
): DuelState {
  let current = state;
  for (let i = 0; i < 12; i += 1) {
    const round = current.rounds[current.currentRoundIndex]!;
    current = playRound(current, "left", chooserFor(round.roundNumber));
    current = advanceDuelRound(current, 1);
  }
  expect(current.stage).toBe("report");
  return current;
}

describe("online duel engine", () => {
  it("joins two seats and starts a twelve-round duel from the seeded deck", () => {
    const created = createDuelState(" abc234 ", SEED, 1);
    expect(created.code).toBe(CODE);
    expect(created.stage).toBe("lobby");

    const first = joinDuel(created, "  Alex   Rivera ");
    expect(first.seat).toBe(1);
    expect(first.state.players[1]).toEqual({
      name: "Alex Rivera",
      connected: true,
    });
    expect(first.state.players[2]).toBeNull();
    expect(first.state.stage).toBe("lobby");

    const second = joinDuel(first.state, "Sam");
    expect(second.seat).toBe(2);
    const duel = second.state;
    expect(duel.stage).toBe("predict");
    expect(duel.totalRounds).toBe(12);
    expect(duel.currentRoundIndex).toBe(0);
    expect(duel.rounds).toHaveLength(12);

    const deck = generateDeck(SEED, 1);
    duel.rounds.forEach((round, index) => {
      expect(round.roundNumber).toBe(index + 1);
      expect(round.predictor).toBe(index % 2 === 0 ? 1 : 2);
      expect(round.chooser).toBe(index % 2 === 0 ? 2 : 1);
      expect(round.dealt.question.id).toBe(deck.scored[index]!.question.id);
      expect(round.predictedSide).toBeNull();
      expect(round.chosenSide).toBeNull();
      expect(round.scoredSeat).toBeNull();
    });

    const third = joinDuel(duel, "Third");
    expect(third.seat).toBeNull();
    expect(third.state).toBe(duel);
  });

  it("enforces turn order and accepts only the first action per step", () => {
    let state = startedDuel();
    expect(getDuelCurrentRole(state, 1)).toBe("predictor");
    expect(getDuelCurrentRole(state, 2)).toBe("chooser");

    // Chooser cannot predict; predictor cannot choose early.
    expect(submitDuelPrediction(state, 2, "left")).toBe(state);
    expect(submitDuelChoice(state, 1, "left")).toBe(state);
    expect(advanceDuelRound(state, 1)).toBe(state);

    state = submitDuelPrediction(state, 1, "left");
    expect(state.stage).toBe("choose");
    expect(state.rounds[0]!.predictedSide).toBe("left");
    // Duplicate prediction ignored.
    expect(submitDuelPrediction(state, 1, "right")).toBe(state);
    // Predictor cannot choose for the chooser.
    expect(submitDuelChoice(state, 1, "right")).toBe(state);

    state = submitDuelChoice(state, 2, "right");
    expect(state.stage).toBe("reveal");
    expect(state.rounds[0]!.chosenSide).toBe("right");
    expect(state.rounds[0]!.scoredSeat).toBe(2);
    // Duplicate choice ignored; double next ignored after advancing.
    expect(submitDuelChoice(state, 2, "left")).toBe(state);

    const advanced = advanceDuelRound(state, 2);
    expect(advanced.stage).toBe("predict");
    expect(advanced.currentRoundIndex).toBe(1);
    expect(advanceDuelRound(advanced, 1)).toBe(advanced);
    expect(getDuelCurrentRole(advanced, 2)).toBe("predictor");
  });

  it("awards one point per round for hits and dodges and finds the winner", () => {
    let state = startedDuel();

    // Round 6 has seat 2 predicting and seat 1 choosing. Seat 1 dodges there;
    // every other round the predictor reads the chooser.
    for (let roundNumber = 1; roundNumber <= 12; roundNumber += 1) {
      const chooserSide: ChoiceSide = roundNumber === 6 ? "right" : "left";
      state = playRound(state, "left", chooserSide);
      if (roundNumber === 1) {
        expect(getDuelScores(state).seats[1].points).toBe(1);
      }
      state = advanceDuelRound(state, roundNumber % 2 === 0 ? 1 : 2);
    }

    expect(state.stage).toBe("report");
    const scores = getDuelScores(state);
    expect(scores.seats[1]).toEqual({
      points: 7,
      readHits: 6,
      readTotal: 6,
      dodgeCount: 1,
      choiceTotal: 6,
    });
    expect(scores.seats[2]).toEqual({
      points: 5,
      readHits: 5,
      readTotal: 6,
      dodgeCount: 0,
      choiceTotal: 6,
    });
    expect(scores.completedRounds).toBe(12);
    expect(scores.totalRounds).toBe(12);
    expect(getDuelWinner(state)).toBe(1);
  });

  it("ends 6-6 as a draw when every read lands", () => {
    const finished = finishMatch(startedDuel(), () => "left");
    const scores = getDuelScores(finished);
    expect(scores.seats[1].points).toBe(6);
    expect(scores.seats[2].points).toBe(6);
    expect(getDuelWinner(finished)).toBe("draw");
  });

  it("hides the locked guess from the chooser until the reveal", () => {
    let state = startedDuel();
    state = submitDuelPrediction(state, 1, "left");

    const predictorView = toClientDuelState(state, 1);
    const chooserView = toClientDuelState(state, 2);
    expect(predictorView.rounds[0]!.predictedSide).toBe("left");
    expect(chooserView.rounds[0]!.predictedSide).toBeNull();
    // The server state is unchanged by building client views.
    expect(state.rounds[0]!.predictedSide).toBe("left");

    state = submitDuelChoice(state, 2, "left");
    expect(toClientDuelState(state, 2).rounds[0]!.predictedSide).toBe("left");

    state = advanceDuelRound(state, 1);
    state = submitDuelPrediction(state, 2, "right");
    expect(
      toClientDuelState(state, 2).rounds[state.currentRoundIndex]!
        .predictedSide,
    ).toBe("right");
    expect(
      toClientDuelState(state, 1).rounds[state.currentRoundIndex]!
        .predictedSide,
    ).toBeNull();
    // Completed round one stays visible to both seats.
    expect(toClientDuelState(state, 1).rounds[0]!.predictedSide).toBe("left");
  });

  it("starts a rematch only after both players ready and uses a new seed", () => {
    const finished = finishMatch(startedDuel());
    const initialSeed = finished.seed;

    const firstReady = requestRematch(finished, 1, "rematchseed1");
    expect(firstReady.stage).toBe("report");
    expect(firstReady.rematchReady).toEqual({ 1: true, 2: false });
    expect(firstReady.seed).toBe(initialSeed);
    // Repeated ready from the same player is ignored.
    expect(requestRematch(firstReady, 1, "rematchseed1")).toBe(firstReady);

    const restarted = requestRematch(firstReady, 2, "rematchseed1");
    expect(restarted.stage).toBe("predict");
    expect(restarted.seed).toBe("rematchseed1");
    expect(restarted.currentRoundIndex).toBe(0);
    expect(restarted.rounds).toHaveLength(12);
    expect(restarted.rematchReady).toEqual({ 1: false, 2: false });
    expect(getDuelScores(restarted).completedRounds).toBe(0);
    expect(getDuelWinner(restarted)).toBeNull();
    const freshDeck = generateDeck("rematchseed1", 1);
    expect(restarted.rounds[0]!.dealt.question.id).toBe(
      freshDeck.scored[0]!.question.id,
    );
  });

  it("tracks disconnects and resets a match to the lobby when a player leaves", () => {
    let state = startedDuel();
    state = submitDuelPrediction(state, 1, "left");

    state = connectDuelSeat(state, 2, false);
    expect(state.players[1]!.connected).toBe(true);
    expect(state.players[2]!.connected).toBe(false);
    expect(connectDuelSeat(state, 2, false)).toBe(state);

    state = connectDuelSeat(state, 2, true);
    state = leaveDuel(state, 1);
    expect(state.players[1]).toBeNull();
    expect(state.players[2]).toEqual({ name: "Sam", connected: true });
    expect(state.stage).toBe("lobby");
    expect(state.rounds).toHaveLength(0);
    expect(state.currentRoundIndex).toBe(0);

    const replacement = joinDuel(state, "Jordan");
    expect(replacement.seat).toBe(1);
    expect(replacement.state.stage).toBe("predict");
    expect(replacement.state.players[1]!.name).toBe("Jordan");
    expect(replacement.state.rounds).toHaveLength(12);
  });

  it("validates room codes, player names, and room creation codes", () => {
    expect(normalizeRoomCode(" ab-c234 ")).toBe("ABC234");
    expect(normalizeRoomCode("ABC23O")).toBeNull();
    expect(normalizeRoomCode("ABC23I")).toBeNull();
    expect(normalizeRoomCode("ABC230")).toBeNull();
    expect(normalizeRoomCode("ABC23")).toBeNull();
    expect(normalizeRoomCode("ABC2345")).toBeNull();

    expect(normalizePlayerName("   ")).toBe("Player");
    expect(normalizePlayerName("  a   b  c  ")).toBe("a b c");
    expect(normalizePlayerName("x".repeat(40))).toHaveLength(20);

    for (let i = 0; i < 50; i += 1) {
      const code = generateRoomCode();
      expect(normalizeRoomCode(code)).toBe(code);
    }
  });

  it("does not start without two players", () => {
    const created = createDuelState(CODE, SEED, 1);
    expect(startDuelMatch(created, "next")).toBe(created);
    const one = joinDuel(created, "Alex").state;
    expect(startDuelMatch(one, "next")).toBe(one);
  });
});

describe("room wire protocol", () => {
  it("parses valid client actions and rejects malformed ones", () => {
    expect(parseClientRoomMessage({ type: "predict", side: "left" })).toEqual({
      type: "predict",
      side: "left",
    });
    expect(parseClientRoomMessage({ type: "choose", side: "right" })).toEqual({
      type: "choose",
      side: "right",
    });
    expect(parseClientRoomMessage({ type: "next" })).toEqual({ type: "next" });
    expect(parseClientRoomMessage({ type: "rematch" })).toEqual({
      type: "rematch",
    });
    expect(parseClientRoomMessage({ type: "leave" })).toEqual({
      type: "leave",
    });

    expect(parseClientRoomMessage({ type: "predict", side: "up" })).toBeNull();
    expect(parseClientRoomMessage({ type: "choose" })).toBeNull();
    expect(parseClientRoomMessage({ type: "kick" })).toBeNull();
    expect(parseClientRoomMessage("next")).toBeNull();
    expect(parseClientRoomMessage(null)).toBeNull();
  });

  it("parses server messages and builds socket URLs", () => {
    const state = createDuelState(CODE, SEED, 1);
    expect(
      parseServerRoomMessage({
        type: "state",
        state,
        you: { seat: 1, token: "tok" },
      }),
    ).toEqual({ type: "state", state, you: { seat: 1, token: "tok" } });
    expect(
      parseServerRoomMessage({
        type: "error",
        code: "room_full",
        message: "Room full.",
      }),
    ).toEqual({ type: "error", code: "room_full", message: "Room full." });

    expect(
      parseServerRoomMessage({
        type: "state",
        state,
        you: { seat: 3, token: "tok" },
      }),
    ).toBeNull();
    expect(
      parseServerRoomMessage({ type: "error", code: "nope", message: "x" }),
    ).toBeNull();
    expect(parseServerRoomMessage({ type: "state" })).toBeNull();

    expect(roomSocketUrl("http://127.0.0.1:8787", CODE, "A B", null)).toBe(
      "ws://127.0.0.1:8787/api/room/ABC234?name=A+B",
    );
    expect(
      roomSocketUrl("https://example.com", CODE, "Sam", "secret-token"),
    ).toBe(
      "wss://example.com/api/room/ABC234?name=Sam&token=secret-token",
    );
  });
});
