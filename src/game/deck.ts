import rawQuestions from "./questions.json";
import { CURRENT_DECK_VERSION, createSeededRng } from "./prng";
import type { Category, DealtQuestion, Question } from "./types";

export const CATEGORIES: readonly Category[] = ["risk", "curiosity", "social"];
export const WARMUP_COUNT = 6;
export const SCORED_COUNT = 12;
export const TOTAL_QUESTIONS = WARMUP_COUNT + SCORED_COUNT;

export const BUNDLED_QUESTIONS: readonly Question[] =
  rawQuestions as unknown as readonly Question[];

export interface GeneratedDeck {
  deckVersion: number;
  seed: string;
  warmup: readonly DealtQuestion[];
  scored: readonly DealtQuestion[];
  all: readonly DealtQuestion[];
}

function selectCategoryPool(
  bank: readonly Question[],
  category: Category,
  rng: ReturnType<typeof createSeededRng>,
): { pair: [Question, Question]; regular: Question[] } {
  const inCategory = bank.filter((q) => q.category === category);
  const pairsById = new Map<string, Question[]>();
  const unpaired: Question[] = [];

  for (const question of inCategory) {
    if (question.pairId) {
      const list = pairsById.get(question.pairId) ?? [];
      list.push(question);
      pairsById.set(question.pairId, list);
    } else {
      unpaired.push(question);
    }
  }

  const validPairs = Array.from(pairsById.values()).filter(
    (list): list is [Question, Question] => list.length === 2,
  );
  if (validPairs.length === 0) {
    throw new Error(`No valid matched pair found for category "${category}".`);
  }
  if (unpaired.length < 4) {
    throw new Error(
      `Need at least 4 unpaired questions for category "${category}", found ${unpaired.length}.`,
    );
  }

  const chosenPair = validPairs[rng.nextInt(validPairs.length)]!;
  const orderedPair: [Question, Question] = rng.coinFlip()
    ? [chosenPair[0], chosenPair[1]]
    : [chosenPair[1], chosenPair[0]];
  const regular = rng.shuffle(unpaired).slice(0, 4);

  return { pair: orderedPair, regular };
}

export function generateDeck(
  seed: string,
  deckVersion: number = CURRENT_DECK_VERSION,
  promptBank: readonly Question[] = BUNDLED_QUESTIONS,
): GeneratedDeck {
  const rng = createSeededRng(deckVersion, seed, "deck");

  const pools = new Map<
    Category,
    { pair: [Question, Question]; regular: Question[] }
  >();
  for (const category of CATEGORIES) {
    pools.set(category, selectCategoryPool(promptBank, category, rng));
  }

  // 6 blocks of 3: blocks 0,1 = warmup; blocks 2,3,4,5 = scored (1,2,3,4).
  // Matched pairs occupy scored blocks 1 and 3 (indices 2 and 4) at the same category position.
  const pairBlockOrder = rng.shuffle(CATEGORIES);
  const regularIndex: Record<Category, number> = {
    risk: 0,
    curiosity: 0,
    social: 0,
  };

  const orderedQuestions: Question[] = [];

  for (let blockIdx = 0; blockIdx < 6; blockIdx += 1) {
    const isFirstPairBlock = blockIdx === 2;
    const isSecondPairBlock = blockIdx === 4;
    const blockCategories =
      isFirstPairBlock || isSecondPairBlock
        ? pairBlockOrder
        : rng.shuffle(CATEGORIES);

    for (const category of blockCategories) {
      const pool = pools.get(category)!;
      if (isFirstPairBlock) {
        orderedQuestions.push(pool.pair[0]);
      } else if (isSecondPairBlock) {
        orderedQuestions.push(pool.pair[1]);
      } else {
        const nextRegular = pool.regular[regularIndex[category]]!;
        regularIndex[category] += 1;
        orderedQuestions.push(nextRegular);
      }
    }
  }

  const dealt: DealtQuestion[] = orderedQuestions.map((question, idx) => {
    const swapSides = rng.coinFlip();
    const leftOption = swapSides ? question.options[1] : question.options[0];
    const rightOption = swapSides ? question.options[0] : question.options[1];
    return {
      roundIndex: idx,
      phase: idx < WARMUP_COUNT ? "warmup" : "faceoff",
      question,
      leftOption,
      rightOption,
    };
  });

  return {
    deckVersion,
    seed,
    warmup: dealt.slice(0, WARMUP_COUNT),
    scored: dealt.slice(WARMUP_COUNT),
    all: dealt,
  };
}
