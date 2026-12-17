import { createSeededRng } from "./prng";
import type {
  ChoiceSide,
  DealtQuestion,
  FrozenPrediction,
  PredictionDetail,
  RecordedChoice,
} from "./types";

export const WEIGHT_CATEGORY = 0.6;
export const WEIGHT_SIDE = 0.25;
export const WEIGHT_SWITCHING = 0.15;
export const TOSSUP_THRESHOLD = 0.05;

function getPrimaryTag(tags: readonly string[]): string {
  return tags[0] ?? "";
}

function describeCategoryTag(tag: string): string {
  switch (tag) {
    case "gamble":
      return "the riskier option";
    case "guaranteed":
      return "the safe option";
    case "reveal":
      return "the immediate reveal";
    case "wait":
      return "waiting it out";
    case "alone":
      return "deciding solo";
    case "group":
      return "deferring to the group";
    default:
      return "that type of option";
  }
}

export function computePrediction(
  dealt: DealtQuestion,
  priorChoices: readonly RecordedChoice[],
  deckVersion: number,
  seed: string,
  roundId: string,
): FrozenPrediction {
  const category = dealt.question.category;
  const leftTag = getPrimaryTag(dealt.leftOption.tags);
  const rightTag = getPrimaryTag(dealt.rightOption.tags);

  // 1. Category preference
  const categoryPriors = priorChoices.filter((c) => c.category === category);
  const categoryTotal = categoryPriors.length;
  const categoryMatchesLeft = categoryPriors.filter((c) =>
    (c.tags ?? []).includes(leftTag),
  ).length;
  const categoryEstimate = (categoryMatchesLeft + 1) / (categoryTotal + 2);

  // 2. Side preference
  const totalAnswers = priorChoices.length;
  const leftPicks = priorChoices.filter((c) => c.side === "left").length;
  const sideEstimate = (leftPicks + 1) / (totalAnswers + 2);

  // 3. Switching
  let sideSwitches = 0;
  let adjacentTransitions = 0;
  for (let i = 1; i < priorChoices.length; i += 1) {
    adjacentTransitions += 1;
    if (priorChoices[i]!.side !== priorChoices[i - 1]!.side) {
      sideSwitches += 1;
    }
  }

  let switchingEstimate = 0.5;
  const lastChoice = priorChoices[priorChoices.length - 1];
  if (lastChoice) {
    const rawSwitching = (sideSwitches + 1) / (adjacentTransitions + 2);
    const previousSide = lastChoice.side;
    switchingEstimate = previousSide === "right" ? rawSwitching : 1 - rawSwitching;
  }

  const probabilityLeft =
    WEIGHT_CATEGORY * categoryEstimate +
    WEIGHT_SIDE * sideEstimate +
    WEIGHT_SWITCHING * switchingEstimate;

  let predictedSide: ChoiceSide;
  if (probabilityLeft > 0.5) {
    predictedSide = "left";
  } else if (probabilityLeft < 0.5) {
    predictedSide = "right";
  } else {
    const tieRng = createSeededRng(deckVersion, seed, `tie:${roundId}`);
    predictedSide = tieRng.coinFlip() ? "left" : "right";
  }

  const categoryContribution = WEIGHT_CATEGORY * (categoryEstimate - 0.5);
  const sideContribution = WEIGHT_SIDE * (sideEstimate - 0.5);
  const switchingContribution = WEIGHT_SWITCHING * (switchingEstimate - 0.5);

  const isTossup = Math.abs(probabilityLeft - 0.5) <= TOSSUP_THRESHOLD;
  let dominantSignal: PredictionDetail["dominantSignal"] = "tossup";
  let explanation = "That was practically a coin toss.";

  if (!isTossup) {
    const absCat = Math.abs(categoryContribution);
    const absSide = Math.abs(sideContribution);
    const absSwitch = Math.abs(switchingContribution);

    if (absCat >= absSide && absCat >= absSwitch) {
      dominantSignal = "category";
      const predictedTag = predictedSide === "left" ? leftTag : rightTag;
      const predictedMatches =
        predictedSide === "left"
          ? categoryMatchesLeft
          : categoryTotal - categoryMatchesLeft;
      explanation = `In ${category} choices, you picked ${describeCategoryTag(predictedTag)} ${predictedMatches} of ${categoryTotal} times.`;
    } else if (absSide >= absCat && absSide >= absSwitch) {
      dominantSignal = "side";
      const predictedCount =
        predictedSide === "left" ? leftPicks : totalAnswers - leftPicks;
      explanation = `You've picked the ${predictedSide} side ${predictedCount} of ${totalAnswers} times so far.`;
    } else {
      dominantSignal = "switching";
      const prevSide = lastChoice ? lastChoice.side : predictedSide;
      if (predictedSide !== prevSide) {
        explanation = `You switched sides ${sideSwitches} of ${adjacentTransitions} times, and your last pick was ${prevSide}.`;
      } else {
        const repeats = adjacentTransitions - sideSwitches;
        explanation = `You stayed on the same side ${repeats} of ${adjacentTransitions} times after picking ${prevSide}.`;
      }
    }
  }

  const evidence: string[] = [
    `Category (${category}): ${categoryMatchesLeft}/${categoryTotal} matched left`,
    `Side bias: ${leftPicks}/${totalAnswers} left`,
    `Side switches: ${sideSwitches}/${adjacentTransitions}`,
  ];

  const detail: PredictionDetail = {
    categoryMatchesLeft,
    categoryTotal,
    categoryEstimate,
    leftPicks,
    totalAnswers,
    sideEstimate,
    sideSwitches,
    adjacentTransitions,
    switchingEstimate,
    weightedContributions: {
      category: categoryContribution,
      side: sideContribution,
      switching: switchingContribution,
    },
    dominantSignal,
    explanation,
  };

  return {
    roundId,
    side: predictedSide,
    probabilityLeft,
    evidence,
    detail,
  };
}
