import { createSeededRng } from "./prng";
import {
  isSimpleAlgorithm,
  simplePrediction,
} from "./simple-predictors";
import type {
  Category,
  ChoiceSide,
  DealtQuestion,
  ExpertAlgorithm,
  FrozenPrediction,
  PredictionDetail,
  PredictorAlgorithm,
  RecordedChoice,
  ScoredRound,
} from "./types";

export const RECENCY_DECAY = 0.85;
export const HEDGE_ETA = 2.0;
export const MIN_EXPERT_WEIGHT = 0.03;
export const TOSSUP_THRESHOLD = 0.05;

export interface AlgorithmMeta {
  id: PredictorAlgorithm;
  name: string;
  tagline: string;
}

export const ALGORITHM_CATALOG: readonly AlgorithmMeta[] = [
  {
    id: "streak",
    name: "Easy",
    tagline: "Casual Guesser: watches your last few picks",
  },
  {
    id: "shannon",
    name: "Medium",
    tagline: "Pattern Spotter: catches Left/Right rhythms and streaks",
  },
  {
    id: "psych",
    name: "Hard",
    tagline: "Mind Reader: studies your risk and choice habits",
  },
  {
    id: "ensemble",
    name: "Expert",
    tagline: "Expert mix: six models vote and shift weight as you play",
  },
  {
    id: "frequency",
    name: "Frequency",
    tagline: "Counts your Left and Right totals",
  },
  {
    id: "drift",
    name: "Drift",
    tagline: "Weighs recent picks more than old ones",
  },
  {
    id: "chain",
    name: "Chain",
    tagline: "Matches your last two picks to what came next before",
  },
];

// [category, side, markov1-switching, markov2-pattern, outcome-reaction, psych-agency]
const ALGORITHM_PRIORS: Record<ExpertAlgorithm, readonly number[]> = {
  ensemble: [0.38, 0.16, 0.12, 0.1, 0.12, 0.12],
  shannon: [0.05, 0.1, 0.35, 0.35, 0.1, 0.05],
  psych: [0.4, 0.05, 0.05, 0.05, 0.25, 0.2],
  streak: [0.15, 0.35, 0.25, 0.15, 0.05, 0.05],
};

const AGENCY_TAGS = new Set(["gamble", "reveal", "alone"]);

function isAgencyTag(tag: string): boolean {
  return AGENCY_TAGS.has(tag);
}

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

function oppositeTag(category: Category, tag: string): string {
  if (category === "risk") return tag === "gamble" ? "guaranteed" : "gamble";
  if (category === "curiosity") return tag === "reveal" ? "wait" : "reveal";
  return tag === "alone" ? "group" : "alone";
}

function context2Index(a: ChoiceSide, b: ChoiceSide): number {
  return (a === "left" ? 0 : 2) + (b === "left" ? 0 : 1);
}

/**
 * Single-pass O(N) online Hedge (multiplicative Brier-loss weights) over 6 experts:
 * 0: Recency-weighted category-tag preference
 * 1: Recency-weighted side preference
 * 2: Context-dependent Markov-1 side switching (separate rates after left vs right)
 * 3: Markov-2 two-step side pattern (LL, LR, RL, RR)
 * 4: Outcome-conditioned reaction (hit-shift / miss-stay)
 * 5: Cross-category psychological agency/caution driver
 */
export function computePrediction(
  dealt: DealtQuestion,
  priorChoices: readonly RecordedChoice[],
  deckVersion: number,
  seed: string,
  roundId: string,
  priorScoredRounds: readonly ScoredRound[] = [],
  algorithm: PredictorAlgorithm = "ensemble",
): FrozenPrediction {
  if (isSimpleAlgorithm(algorithm)) {
    return simplePrediction(algorithm, priorChoices, deckVersion, seed, roundId);
  }

  const weights: number[] = [...ALGORITHM_PRIORS[algorithm]];
  const decay = algorithm === "streak" ? 0.72 : RECENCY_DECAY;

  const outcomeByQuestionId = new Map<string, boolean>();
  for (let i = 0; i < priorScoredRounds.length; i += 1) {
    const r = priorScoredRounds[i]!;
    if (r.hit !== null && r.choice !== null) {
      outcomeByQuestionId.set(r.choice.questionId, r.hit);
    }
  }

  const catTagWeighted: Record<string, number> = {};
  const catTotalWeighted: Record<Category, number> = {
    risk: 0,
    curiosity: 0,
    social: 0,
  };
  const catRawCounts: Record<string, number> = {};
  const catRawTotals: Record<Category, number> = {
    risk: 0,
    curiosity: 0,
    social: 0,
  };

  let sideLeftWeighted = 0;
  let sideTotalWeighted = 0;
  let leftPicksRaw = 0;

  const m1SwitchWeighted = [0, 0];
  const m1TotalWeighted = [0, 0];
  let sideSwitchesRaw = 0;
  let adjacentTransitionsRaw = 0;

  const m2LeftWeighted = [0, 0, 0, 0];
  const m2TotalWeighted = [0, 0, 0, 0];

  const outSwitchWeighted = [0, 0];
  const outTotalWeighted = [0, 0];

  let agencyWeighted = 0;
  let agencyTotalWeighted = 0;

  const evalCategory = (cat: Category, targetLeftTag: string): number => {
    const key = `${cat}:${targetLeftTag}`;
    const matched = catTagWeighted[key] ?? 0;
    const total = catTotalWeighted[cat] ?? 0;
    return (matched + 1) / (total + 2);
  };

  const evalSide = (): number => (sideLeftWeighted + 1) / (sideTotalWeighted + 2);

  const evalMarkov1 = (prevSide: ChoiceSide | undefined): number => {
    if (!prevSide) return 0.5;
    const idx = prevSide === "left" ? 0 : 1;
    const pSwitch =
      (m1SwitchWeighted[idx]! + 1) / (m1TotalWeighted[idx]! + 2);
    return prevSide === "right" ? pSwitch : 1 - pSwitch;
  };

  const evalMarkov2 = (
    prev2: ChoiceSide | undefined,
    prev1: ChoiceSide | undefined,
  ): number => {
    if (!prev2 || !prev1) return 0.5;
    const idx = context2Index(prev2, prev1);
    return (m2LeftWeighted[idx]! + 1) / (m2TotalWeighted[idx]! + 2);
  };

  const evalOutcome = (
    prevSide: ChoiceSide | undefined,
    prevHit: boolean | undefined,
  ): number => {
    if (!prevSide || prevHit === undefined) return 0.5;
    const idx = prevHit ? 1 : 0;
    const pSwitch =
      (outSwitchWeighted[idx]! + 1) / (outTotalWeighted[idx]! + 2);
    return prevSide === "right" ? pSwitch : 1 - pSwitch;
  };

  const evalPsychology = (targetLeftTag: string): number => {
    const pAgency = (agencyWeighted + 1) / (agencyTotalWeighted + 2);
    return isAgencyTag(targetLeftTag) ? pAgency : 1 - pAgency;
  };

  for (let i = 0; i < priorChoices.length; i += 1) {
    const choice = priorChoices[i]!;
    const prev1 = i >= 1 ? priorChoices[i - 1] : undefined;
    const prev2 = i >= 2 ? priorChoices[i - 2] : undefined;
    const prevHit = prev1 ? outcomeByQuestionId.get(prev1.questionId) : undefined;

    if (i >= 1 && choice.category) {
      const chosenTag = getPrimaryTag(choice.tags ?? []);
      const assumedLeftTag =
        choice.side === "left"
          ? chosenTag
          : oppositeTag(choice.category, chosenTag);

      const preds = [
        evalCategory(choice.category, assumedLeftTag),
        evalSide(),
        evalMarkov1(prev1?.side),
        evalMarkov2(prev2?.side, prev1?.side),
        evalOutcome(prev1?.side, prevHit),
        evalPsychology(assumedLeftTag),
      ];
      const y = choice.side === "left" ? 1 : 0;

      let weightSum = 0;
      for (let k = 0; k < weights.length; k += 1) {
        const err = preds[k]! - y;
        weights[k] = weights[k]! * Math.exp(-HEDGE_ETA * err * err);
        weightSum += weights[k]!;
      }
      if (weightSum > 0) {
        let floorSum = 0;
        for (let k = 0; k < weights.length; k += 1) {
          weights[k] = Math.max(MIN_EXPERT_WEIGHT, weights[k]! / weightSum);
          floorSum += weights[k]!;
        }
        for (let k = 0; k < weights.length; k += 1) {
          weights[k] = weights[k]! / floorSum;
        }
      }
    }

    if (choice.category) {
      const cat = choice.category;
      catTotalWeighted[cat] = catTotalWeighted[cat] * decay + 1;
      catRawTotals[cat] += 1;

      const tag = getPrimaryTag(choice.tags ?? []);
      if (tag) {
        const opp = oppositeTag(cat, tag);
        const key = `${cat}:${tag}`;
        const oppKey = `${cat}:${opp}`;
        catTagWeighted[key] = (catTagWeighted[key] ?? 0) * decay + 1;
        catTagWeighted[oppKey] = (catTagWeighted[oppKey] ?? 0) * decay;
        catRawCounts[key] = (catRawCounts[key] ?? 0) + 1;

        agencyWeighted = agencyWeighted * decay + (isAgencyTag(tag) ? 1 : 0);
        agencyTotalWeighted = agencyTotalWeighted * decay + 1;
      }
    }

    const isLeft = choice.side === "left";
    sideLeftWeighted = sideLeftWeighted * decay + (isLeft ? 1 : 0);
    sideTotalWeighted = sideTotalWeighted * decay + 1;
    if (isLeft) leftPicksRaw += 1;

    if (prev1) {
      adjacentTransitionsRaw += 1;
      const switched = choice.side !== prev1.side;
      if (switched) sideSwitchesRaw += 1;

      const m1Idx = prev1.side === "left" ? 0 : 1;
      m1SwitchWeighted[m1Idx] =
        m1SwitchWeighted[m1Idx]! * decay + (switched ? 1 : 0);
      m1TotalWeighted[m1Idx] = m1TotalWeighted[m1Idx]! * decay + 1;

      if (prevHit !== undefined) {
        const oIdx = prevHit ? 1 : 0;
        outSwitchWeighted[oIdx] =
          outSwitchWeighted[oIdx]! * decay + (switched ? 1 : 0);
        outTotalWeighted[oIdx] = outTotalWeighted[oIdx]! * decay + 1;
      }
    }

    if (prev2 && prev1) {
      const m2Idx = context2Index(prev2.side, prev1.side);
      m2LeftWeighted[m2Idx] = m2LeftWeighted[m2Idx]! * 0.88 + (isLeft ? 1 : 0);
      m2TotalWeighted[m2Idx] = m2TotalWeighted[m2Idx]! * 0.88 + 1;
    }
  }

  const category = dealt.question.category;
  const leftTag = getPrimaryTag(dealt.leftOption.tags);
  const rightTag = getPrimaryTag(dealt.rightOption.tags);

  const lastChoice = priorChoices[priorChoices.length - 1];
  const prev2Choice = priorChoices[priorChoices.length - 2];
  const lastHit = lastChoice
    ? outcomeByQuestionId.get(lastChoice.questionId)
    : undefined;

  const pCat = evalCategory(category, leftTag);
  const pSide = evalSide();
  const pMarkov1 = evalMarkov1(lastChoice?.side);
  const pMarkov2 = evalMarkov2(prev2Choice?.side, lastChoice?.side);
  const pOutcome = evalOutcome(lastChoice?.side, lastHit);
  const pPsych = evalPsychology(leftTag);

  const probabilityLeft =
    weights[0]! * pCat +
    weights[1]! * pSide +
    weights[2]! * pMarkov1 +
    weights[3]! * pMarkov2 +
    weights[4]! * pOutcome +
    weights[5]! * pPsych;

  let predictedSide: ChoiceSide;
  if (probabilityLeft > 0.5) {
    predictedSide = "left";
  } else if (probabilityLeft < 0.5) {
    predictedSide = "right";
  } else {
    const tieRng = createSeededRng(deckVersion, seed, `tie:${roundId}`);
    predictedSide = tieRng.coinFlip() ? "left" : "right";
  }

  const cCat = weights[0]! * (pCat - 0.5);
  const cSide = weights[1]! * (pSide - 0.5);
  const cM1 = weights[2]! * (pMarkov1 - 0.5);
  const cM2 = weights[3]! * (pMarkov2 - 0.5);
  const cOutcome = weights[4]! * (pOutcome - 0.5);
  const cPsych = weights[5]! * (pPsych - 0.5);

  const totalAnswers = priorChoices.length;
  const categoryTotal = catRawTotals[category];
  const categoryMatchesLeft = catRawCounts[`${category}:${leftTag}`] ?? 0;

  const isTossup = Math.abs(probabilityLeft - 0.5) <= TOSSUP_THRESHOLD;
  let dominantSignal: PredictionDetail["dominantSignal"] = "tossup";
  let explanation = "That was practically a coin toss.";

  if (!isTossup) {
    const ranked: Array<{
      name: PredictionDetail["dominantSignal"];
      mag: number;
    }> = [
      { name: "category", mag: Math.abs(cCat) },
      { name: "side", mag: Math.abs(cSide) },
      { name: "switching", mag: Math.abs(cM1) },
      { name: "pattern", mag: Math.abs(cM2) },
      { name: "outcome", mag: Math.abs(cOutcome) },
      { name: "psychology", mag: Math.abs(cPsych) },
    ];
    ranked.sort((a, b) => b.mag - a.mag);
    dominantSignal = ranked[0]!.name;

    if (dominantSignal === "category") {
      const predictedTag = predictedSide === "left" ? leftTag : rightTag;
      const predictedMatches =
        predictedSide === "left"
          ? categoryMatchesLeft
          : categoryTotal - categoryMatchesLeft;
      explanation = `In ${category} choices, you picked ${describeCategoryTag(predictedTag)} ${predictedMatches} of ${categoryTotal} times.`;
    } else if (dominantSignal === "side") {
      const predictedCount =
        predictedSide === "left" ? leftPicksRaw : totalAnswers - leftPicksRaw;
      explanation = `You've picked the ${predictedSide} side ${predictedCount} of ${totalAnswers} times so far.`;
    } else if (dominantSignal === "pattern") {
      explanation = `Your recent two-step side sequence (${prev2Choice?.side ?? ""} → ${lastChoice?.side ?? ""}) pointed toward ${predictedSide}.`;
    } else if (dominantSignal === "psychology") {
      const predictedTag = predictedSide === "left" ? leftTag : rightTag;
      explanation = isAgencyTag(predictedTag)
        ? "Across categories, you favored fast-action and solo-agency options."
        : "Across categories, you favored cautious, wait-and-see, or group-aligned options.";
    } else if (dominantSignal === "outcome") {
      explanation = lastHit
        ? "After a machine hit, you tended to pivot away from your previous side."
        : "After dodging a guess, you tended to stick with your previous rhythm.";
    } else {
      const prevSide = lastChoice ? lastChoice.side : predictedSide;
      if (predictedSide !== prevSide) {
        explanation = `You switched sides ${sideSwitchesRaw} of ${adjacentTransitionsRaw} times, and your last pick was ${prevSide}.`;
      } else {
        const repeats = adjacentTransitionsRaw - sideSwitchesRaw;
        explanation = `You stayed on the same side ${repeats} of ${adjacentTransitionsRaw} times after picking ${prevSide}.`;
      }
    }
  }

  const evidence: string[] = [
    `Category (${category}): ${categoryMatchesLeft}/${categoryTotal} matched left`,
    `Side bias: ${leftPicksRaw}/${totalAnswers} left`,
    `Side switches: ${sideSwitchesRaw}/${adjacentTransitionsRaw}`,
  ];

  const detail: PredictionDetail = {
    categoryMatchesLeft,
    categoryTotal,
    categoryEstimate: pCat,
    leftPicks: leftPicksRaw,
    totalAnswers,
    sideEstimate: pSide,
    sideSwitches: sideSwitchesRaw,
    adjacentTransitions: adjacentTransitionsRaw,
    switchingEstimate: pMarkov1,
    outcomeReactionEstimate: pOutcome,
    weightedContributions: {
      category: cCat,
      side: cSide,
      switching: cM1,
      outcomeReaction: cOutcome,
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
