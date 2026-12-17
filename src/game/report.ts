import { CATEGORIES, SCORED_COUNT } from "./deck";
import { getAllPriorChoices, getScores } from "./engine";
import type {
  Category,
  CategoryBreakdown,
  FoolingAnswer,
  MatchedPairComparison,
  RecordedChoice,
  ReportData,
  ScoredRound,
  SessionSnapshot,
  TitleAward,
} from "./types";

const CATEGORY_LABELS: Record<Category, string> = {
  risk: "Risk",
  curiosity: "Curiosity",
  social: "Social",
};

function countTag(choices: readonly RecordedChoice[], tag: string): number {
  return choices.filter((c) => (c.tags ?? []).includes(tag)).length;
}

export function selectTitle(
  allChoices: readonly RecordedChoice[],
  scoredRounds: readonly ScoredRound[],
): TitleAward {
  const finalFour = scoredRounds.slice(-4);
  if (
    finalFour.length === 4 &&
    finalFour.every((round) => round.hit === false)
  ) {
    return {
      id: "plot-twist",
      name: "The Plot Twist",
      evidence:
        "The machine missed all 4 of your final 4 scored rounds (rounds 9–12).",
    };
  }

  const gambles = countTag(allChoices, "gamble");
  if (gambles >= 5) {
    return {
      id: "mystery-box",
      name: "Mystery Box Regular",
      evidence: `You chose the gamble option ${gambles} times across 18 total choices.`,
    };
  }

  const reveals = countTag(allChoices, "reveal");
  if (reveals >= 5) {
    return {
      id: "spoiler-enthusiast",
      name: "Spoiler Enthusiast",
      evidence: `You chose the immediate reveal ${reveals} times across 18 total choices.`,
    };
  }

  const groupDecisions = countTag(allChoices, "group");
  if (groupDecisions >= 5) {
    return {
      id: "committee-chair",
      name: "Committee Chair",
      evidence: `You deferred to the group ${groupDecisions} times across 18 total choices.`,
    };
  }

  const leftPicks = allChoices.filter((c) => c.side === "left").length;
  const rightPicks = allChoices.filter((c) => c.side === "right").length;
  if (leftPicks >= 14 || rightPicks >= 14) {
    const side = leftPicks >= 14 ? "left" : "right";
    const count = Math.max(leftPicks, rightPicks);
    return {
      id: "creature-of-habit",
      name: "Creature of Habit",
      evidence: `You picked the ${side} side ${count} times out of 18 total choices.`,
    };
  }

  return {
    id: "under-further-investigation",
    name: "Under Further Investigation",
    evidence: `Your ${allChoices.length} choices didn't trigger any single habit rule — no single pattern dominated.`,
  };
}

export function computeLongestHitStreak(
  scoredRounds: readonly ScoredRound[],
): number {
  let longest = 0;
  let current = 0;
  for (const round of scoredRounds) {
    if (round.hit === true) {
      current += 1;
      if (current > longest) {
        longest = current;
      }
    } else {
      current = 0;
    }
  }
  return longest;
}

export function computeMatchedPairs(
  scoredRounds: readonly ScoredRound[],
): MatchedPairComparison[] {
  const byPairId = new Map<string, ScoredRound[]>();
  for (const round of scoredRounds) {
    const pairId = round.dealt.question.pairId;
    if (!pairId) continue;
    const list = byPairId.get(pairId) ?? [];
    list.push(round);
    byPairId.set(pairId, list);
  }

  const results: MatchedPairComparison[] = [];
  for (const [pairId, rounds] of byPairId.entries()) {
    if (rounds.length !== 2) continue;
    const first = rounds[0];
    const second = rounds[1];
    if (!first || !second || !first.choice || !second.choice) continue;

    const firstOption =
      first.choice.side === "left"
        ? first.dealt.leftOption
        : first.dealt.rightOption;
    const secondOption =
      second.choice.side === "left"
        ? second.dealt.leftOption
        : second.dealt.rightOption;

    const firstTag = firstOption.tags[0] ?? "";
    const secondTag = secondOption.tags[0] ?? "";

    results.push({
      pairId,
      category: first.dealt.question.category,
      firstPrompt: first.dealt.question.prompt,
      firstChosenText: firstOption.text,
      firstTag,
      secondPrompt: second.dealt.question.prompt,
      secondChosenText: secondOption.text,
      secondTag,
      changed: firstTag !== secondTag,
    });
  }
  return results;
}

function buildLeadObservation(
  winner: ReportData["winner"],
  machineScore: number,
  breakdown: readonly CategoryBreakdown[],
  allChoices: readonly RecordedChoice[],
  longestStreak: number,
  title: TitleAward,
): string {
  const perfectCategory = breakdown.find((c) => c.hits === c.total);
  const zeroCategory = breakdown.find((c) => c.hits === 0);

  if (machineScore === SCORED_COUNT) {
    return "Twelve for twelve. Every single envelope matched your pick before you tapped.";
  }
  if (machineScore === 0) {
    return "Zero for twelve. I might as well have been guessing with my eyes unplugged.";
  }
  if (perfectCategory && zeroCategory) {
    return `It got every ${perfectCategory.label.toLowerCase()} round right (4/4) and completely misread your ${zeroCategory.label.toLowerCase()} rounds (0/4).`;
  }
  if (title.id === "plot-twist") {
    return "You let me build a case, then dodged all four of my final guesses.";
  }
  if (title.id === "mystery-box") {
    const gambles = countTag(allChoices, "gamble");
    return `You took the gamble ${gambles} out of 18 times — even when the safe option switched sides.`;
  }
  if (longestStreak >= 5) {
    return `At one point I strung together ${longestStreak} correct reads in a row.`;
  }
  if (winner === "player") {
    return "You kept me off balance just enough to take the match.";
  }
  if (winner === "draw") {
    return "Six each — indistinguishable from a coin flip over twelve rounds.";
  }
  return `I landed ${machineScore} of ${SCORED_COUNT} guesses, which was enough to edge you out.`;
}

export function getSelfReportJoke(
  answer: FoolingAnswer | null,
  winner: ReportData["winner"],
): string | null {
  if (!answer) return null;
  if (answer === "yes") {
    if (winner === "player") {
      return "You said you were trying to fool me — and clearly it worked on the scoreboard.";
    }
    if (winner === "draw") {
      return "You said you were trying to fool me, and we still ended in a 6–6 draw.";
    }
    return "You said you were trying to fool me, yet I still caught enough habits to win.";
  }
  if (answer === "sometimes") {
    return "Part habit, part improvisation — that's how you keep a tiny machine guessing.";
  }
  return "Playing completely straight makes this an honest twelve-round duel.";
}

export function buildReport(snapshot: SessionSnapshot): ReportData {
  const { machine: machineScore, player: playerScore } = getScores(snapshot);
  const totalScoredRounds = SCORED_COUNT;
  const allChoices = getAllPriorChoices(snapshot);
  const totalChoices = allChoices.length;

  const winner: ReportData["winner"] =
    machineScore > playerScore
      ? "machine"
      : playerScore > machineScore
        ? "player"
        : "draw";

  const predictabilityScore = Math.round(
    (machineScore / totalScoredRounds) * 100,
  );

  const headline =
    winner === "machine"
      ? `The machine won ${machineScore}–${playerScore}.`
      : winner === "player"
        ? `You beat the machine ${playerScore}–${machineScore}.`
        : `It's a ${machineScore}–${playerScore} draw.`;

  const categoryBreakdown: CategoryBreakdown[] = CATEGORIES.map((category) => {
    const rounds = snapshot.scoredRounds.filter(
      (r) => r.dealt.question.category === category,
    );
    const hits = rounds.filter((r) => r.hit === true).length;
    return {
      category,
      label: CATEGORY_LABELS[category],
      hits,
      total: rounds.length || 4,
    };
  });

  const longestHitStreak = computeLongestHitStreak(snapshot.scoredRounds);
  const title = selectTitle(allChoices, snapshot.scoredRounds);
  const matchedPairs = computeMatchedPairs(snapshot.scoredRounds);

  const leadObservation = buildLeadObservation(
    winner,
    machineScore,
    categoryBreakdown,
    allChoices,
    longestHitStreak,
    title,
  );

  const gambles = countTag(allChoices, "gamble");
  const reveals = countTag(allChoices, "reveal");
  const groupDecisions = countTag(allChoices, "group");
  const leftPicks = allChoices.filter((c) => c.side === "left").length;
  const rightPicks = allChoices.filter((c) => c.side === "right").length;

  return {
    winner,
    machineScore,
    playerScore,
    totalScoredRounds,
    totalChoices,
    predictabilityScore,
    headline,
    leadObservation,
    title,
    categoryBreakdown,
    longestHitStreak,
    matchedPairs,
    preferenceCounts: {
      gambles,
      reveals,
      groupDecisions,
      leftPicks,
      rightPicks,
    },
    roundHistory: snapshot.scoredRounds,
    selfReportJoke: getSelfReportJoke(snapshot.foolingSelfReport, winner),
  };
}
