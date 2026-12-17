import { SCORED_COUNT, WARMUP_COUNT, generateDeck } from "./deck";
import { CURRENT_DECK_VERSION, generateRandomSeed } from "./prng";
import { computePrediction } from "./predictor";
import type {
  ChoiceSide,
  DealtQuestion,
  FoolingAnswer,
  MachineReaction,
  PredictorAlgorithm,
  RecordedChoice,
  ScoredRound,
  SessionSnapshot,
} from "./types";

export const SNAPSHOT_VERSION = 1;

export function createInitialSnapshot(
  seed: string = generateRandomSeed(),
  deckVersion: number = CURRENT_DECK_VERSION,
  startInWarmup = true,
  algorithm: PredictorAlgorithm = "ensemble",
): SessionSnapshot {
  return {
    snapshotVersion: SNAPSHOT_VERSION,
    deckVersion,
    seed,
    algorithm,
    phase: startInWarmup ? "warmup" : "start",
    currentIndex: 0,
    warmupChoices: [],
    scoredRounds: [],
    foolingSelfReport: null,
  };
}

export function getAllPriorChoices(
  snapshot: SessionSnapshot,
): RecordedChoice[] {
  const choices: RecordedChoice[] = [...snapshot.warmupChoices];
  for (const round of snapshot.scoredRounds) {
    if (round.choice) {
      choices.push(round.choice);
    }
  }
  return choices;
}

function buildChoice(
  dealt: DealtQuestion,
  side: ChoiceSide,
): RecordedChoice {
  const option = side === "left" ? dealt.leftOption : dealt.rightOption;
  return {
    questionId: dealt.question.id,
    side,
    optionId: option.id,
    category: dealt.question.category,
    tags: option.tags,
    phase: dealt.phase,
    roundIndex: dealt.roundIndex,
  };
}

export function beginPlayFromStart(snapshot: SessionSnapshot): SessionSnapshot {
  if (snapshot.phase !== "start") {
    return snapshot;
  }
  return {
    ...snapshot,
    phase: "warmup",
    currentIndex: 0,
  };
}

export function submitWarmupChoice(
  snapshot: SessionSnapshot,
  side: ChoiceSide,
): SessionSnapshot {
  if (snapshot.phase !== "warmup") {
    return snapshot;
  }
  if (snapshot.warmupChoices.length > snapshot.currentIndex) {
    return snapshot;
  }

  const deck = generateDeck(snapshot.seed, snapshot.deckVersion);
  const dealt = deck.warmup[snapshot.currentIndex];
  if (!dealt) {
    return snapshot;
  }

  const nextWarmup = [...snapshot.warmupChoices, buildChoice(dealt, side)];
  const nextIndex = snapshot.currentIndex + 1;

  if (nextIndex < WARMUP_COUNT) {
    return {
      ...snapshot,
      warmupChoices: nextWarmup,
      currentIndex: nextIndex,
    };
  }

  const intermediate: SessionSnapshot = {
    ...snapshot,
    phase: "faceoff",
    currentIndex: 0,
    warmupChoices: nextWarmup,
  };
  return freezeScoredRound(intermediate);
}

export function freezeScoredRound(snapshot: SessionSnapshot): SessionSnapshot {
  if (snapshot.phase !== "faceoff") {
    return snapshot;
  }
  const index = snapshot.currentIndex;
  if (index < 0 || index >= SCORED_COUNT) {
    return snapshot;
  }
  if (snapshot.scoredRounds[index]) {
    return snapshot;
  }

  const deck = generateDeck(snapshot.seed, snapshot.deckVersion);
  const dealt = deck.scored[index];
  if (!dealt) {
    return snapshot;
  }

  const roundNumber = index + 1;
  const roundId = `scored-${roundNumber}-${dealt.question.id}`;
  const priorChoices = getAllPriorChoices(snapshot);
  const prediction = computePrediction(
    dealt,
    priorChoices,
    snapshot.deckVersion,
    snapshot.seed,
    roundId,
    snapshot.scoredRounds,
    snapshot.algorithm ?? "ensemble",
  );

  const newRound: ScoredRound = {
    roundNumber,
    dealt,
    prediction,
    choice: null,
    hit: null,
  };

  const nextScored = [...snapshot.scoredRounds];
  nextScored[index] = newRound;

  return {
    ...snapshot,
    scoredRounds: nextScored,
  };
}

export function submitScoredChoice(
  snapshot: SessionSnapshot,
  side: ChoiceSide,
): SessionSnapshot {
  if (snapshot.phase !== "faceoff") {
    return snapshot;
  }
  const currentRound = snapshot.scoredRounds[snapshot.currentIndex];
  if (!currentRound) {
    return snapshot;
  }
  // Accept only the first choice per scored round.
  if (currentRound.choice !== null) {
    return snapshot;
  }

  const choice = buildChoice(currentRound.dealt, side);
  const hit = side === currentRound.prediction.side;

  const updatedRound: ScoredRound = {
    ...currentRound,
    choice,
    hit,
  };

  const nextScored = [...snapshot.scoredRounds];
  nextScored[snapshot.currentIndex] = updatedRound;

  return {
    ...snapshot,
    phase: "reveal",
    scoredRounds: nextScored,
  };
}

export function advanceFromReveal(snapshot: SessionSnapshot): SessionSnapshot {
  if (snapshot.phase !== "reveal") {
    return snapshot;
  }

  const nextIndex = snapshot.currentIndex + 1;
  if (nextIndex >= SCORED_COUNT) {
    return {
      ...snapshot,
      phase: "report",
      currentIndex: SCORED_COUNT - 1,
    };
  }

  const nextState: SessionSnapshot = {
    ...snapshot,
    phase: "faceoff",
    currentIndex: nextIndex,
  };

  return freezeScoredRound(nextState);
}

export function setFoolingSelfReport(
  snapshot: SessionSnapshot,
  answer: FoolingAnswer,
): SessionSnapshot {
  if (snapshot.phase !== "report") {
    return snapshot;
  }
  return {
    ...snapshot,
    foolingSelfReport: answer,
  };
}

export function getScores(snapshot: SessionSnapshot): {
  machine: number;
  player: number;
  completedRounds: number;
} {
  let machine = 0;
  let player = 0;
  let completedRounds = 0;
  for (const round of snapshot.scoredRounds) {
    if (round.hit === true) {
      machine += 1;
      completedRounds += 1;
    } else if (round.hit === false) {
      player += 1;
      completedRounds += 1;
    }
  }
  return { machine, player, completedRounds };
}

export function getMachineReaction(snapshot: SessionSnapshot): MachineReaction {
  if (snapshot.phase === "start" || snapshot.phase === "warmup") {
    return "neutral";
  }

  const { machine, player } = getScores(snapshot);
  const currentRound = snapshot.scoredRounds[snapshot.currentIndex];

  if (snapshot.phase === "reveal" && currentRound) {
    if (currentRound.hit === true) {
      return machine >= player ? "smug" : "nervous";
    }
    if (currentRound.hit === false) {
      // Stunned on a miss, especially if falling behind or on high-confidence miss
      const confidence = Math.abs(currentRound.prediction.probabilityLeft - 0.5);
      if (player > machine || confidence > 0.12) {
        return "stunned";
      }
      return "nervous";
    }
  }

  if (snapshot.phase === "report") {
    if (machine > player) return "smug";
    if (player > machine) return "stunned";
    return "nervous";
  }

  // Faceoff sealed state
  if (player > machine) return "nervous";
  if (machine > player + 1) return "smug";
  return "neutral";
}

export function getCurrentStreak(snapshot: SessionSnapshot): {
  owner: "machine" | "player" | null;
  count: number;
} {
  const completed = snapshot.scoredRounds.filter((r) => r.hit !== null);
  if (completed.length === 0) return { owner: null, count: 0 };
  const lastHit = completed[completed.length - 1]!.hit;
  let count = 0;
  for (let i = completed.length - 1; i >= 0; i -= 1) {
    if (completed[i]!.hit === lastHit) {
      count += 1;
    } else {
      break;
    }
  }
  return { owner: lastHit ? "machine" : "player", count };
}

export function getRevealReactionLine(
  round: ScoredRound,
  snapshot: SessionSnapshot,
): string {
  const { machine, player } = getScores(snapshot);
  const chosenOption =
    round.choice?.side === "left"
      ? round.dealt.leftOption
      : round.dealt.rightOption;

  if (round.hit) {
    const tag = chosenOption.tags[0] ?? "";
    const priorSameTag = getAllPriorChoices(snapshot).filter(
      (c) => c.roundIndex !== round.dealt.roundIndex && (c.tags ?? []).includes(tag),
    ).length;

    if (priorSameTag >= 2) {
      return `You've leaned that way ${priorSameTag + 1} times now. I had that envelope sealed early.`;
    }
    if (machine >= 7 && machine - 1 < 7) {
      return "That's seven. Even if you dodge the rest, this round is mine.";
    }
    if (machine > player + 1) {
      return "Read you like a menu you've ordered from ten times.";
    }
    return "Locked it in before you blinked. Point to the machine.";
  }

  const confidence = Math.abs(round.prediction.probabilityLeft - 0.5);
  if (confidence > 0.12) {
    return "I had a whole speech prepared about how predictable you are.";
  }
  if (player > machine) {
    return "Alright, you slipped past that one. Don't get comfortable.";
  }
  return "Missed. Either you're improvising or my notes need work.";
}
