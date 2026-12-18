/**
 * Genie: "Who are you?" The player thinks of one character. The machine asks
 * yes/no questions, narrows the candidates, then guesses. Pure logic, no UI.
 */

export const GENIE_MAX_QUESTIONS = 20;

export type GenieAnswer = "yes" | "no" | "unknown";

export const GENIE_TRAITS: Readonly<Record<string, string>> = {
  real: "Is it a real thing, not made up?",
  animal: "Is it an animal or creature?",
  person: "Is it a person?",
  flies: "Can it fly?",
  water: "Does it live in or near water?",
  food: "Is it food or a drink?",
  weapon: "Does it use a weapon?",
  magic: "Does it use magic?",
  space: "Does it go to space?",
  music: "Is it connected to music?",
  sport: "Is it connected to sport?",
  kitchen: "Would you find it in a kitchen?",
  tech: "Does it use technology or electricity?",
  pet: "Is it a common pet?",
  night: "Is it mostly active at night?",
  speaks: "Can it talk?",
  big: "Is it bigger than a car?",
  wild: "Does it live in the wild, away from people?",
  ancient: "Does it come from before 1900?",
};

export interface GenieCharacter {
  name: string;
  /** Traits that are true. Every other trait is false. */
  traits: readonly string[];
}

export const GENIE_CHARACTERS: readonly GenieCharacter[] = [
  { name: "an astronaut", traits: ["real", "person", "space", "tech", "speaks"] },
  { name: "a pirate", traits: ["real", "person", "weapon", "water", "ancient", "speaks"] },
  { name: "a wizard", traits: ["person", "magic", "speaks", "ancient"] },
  { name: "a dragon", traits: ["animal", "flies", "magic", "big", "wild", "ancient"] },
  { name: "a dog", traits: ["real", "animal", "pet", "speaks"] },
  { name: "a cat", traits: ["real", "animal", "pet", "night", "wild"] },
  { name: "a lion", traits: ["real", "animal", "wild", "speaks"] },
  { name: "an elephant", traits: ["real", "animal", "big", "wild", "ancient"] },
  { name: "a shark", traits: ["real", "animal", "water", "wild", "big"] },
  { name: "an eagle", traits: ["real", "animal", "flies", "wild"] },
  { name: "a pizza", traits: ["real", "food", "kitchen"] },
  { name: "a cup of coffee", traits: ["real", "food", "kitchen"] },
  { name: "a guitar", traits: ["real", "music"] },
  { name: "a football", traits: ["real", "sport"] },
  { name: "a racing car", traits: ["real", "tech", "sport", "big"] },
  { name: "a robot", traits: ["real", "tech", "speaks"] },
  { name: "a ninja", traits: ["person", "weapon", "ancient"] },
  { name: "a detective", traits: ["real", "person", "speaks"] },
  { name: "a pop star", traits: ["real", "person", "music", "speaks"] },
  { name: "a chef", traits: ["real", "person", "food", "kitchen"] },
  { name: "a ghost", traits: ["magic", "night", "speaks", "ancient"] },
  { name: "the moon", traits: ["real", "space", "night", "big"] },
];

export interface GenieState {
  candidates: readonly GenieCharacter[];
  asked: readonly string[];
  questionCount: number;
  phase: "asking" | "guess" | "won" | "lost";
  /** Trait being asked (phase asking) or character being guessed (phase guess). */
  currentTrait: string | null;
  currentGuess: GenieCharacter | null;
  guessedCount: number;
}

function hasTrait(c: GenieCharacter, trait: string): boolean {
  return c.traits.includes(trait);
}

/** Trait that splits the candidates most evenly, ignoring traits already asked. */
function bestTrait(
  candidates: readonly GenieCharacter[],
  asked: readonly string[],
): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const trait of Object.keys(GENIE_TRAITS)) {
    if (asked.includes(trait)) continue;
    const yes = candidates.filter((c) => hasTrait(c, trait)).length;
    const no = candidates.length - yes;
    const score = Math.min(yes, no);
    if (score > bestScore) {
      bestScore = score;
      best = trait;
    }
  }
  return best;
}

/** Decide the next step: ask, guess, or end. Pure. */
function advance(state: GenieState): GenieState {
  if (state.candidates.length === 0) {
    return { ...state, phase: "lost", currentTrait: null, currentGuess: null };
  }
  const trait =
    state.candidates.length > 1 && state.questionCount < GENIE_MAX_QUESTIONS
      ? bestTrait(state.candidates, state.asked)
      : null;
  if (trait) {
    return { ...state, phase: "asking", currentTrait: trait, currentGuess: null };
  }
  return {
    ...state,
    phase: "guess",
    currentTrait: null,
    currentGuess: state.candidates[0]!,
  };
}

export function createGenieState(): GenieState {
  return advance({
    candidates: GENIE_CHARACTERS,
    asked: [],
    questionCount: 0,
    phase: "asking",
    currentTrait: null,
    currentGuess: null,
    guessedCount: 0,
  });
}

export function answerGenie(state: GenieState, answer: GenieAnswer): GenieState {
  if (state.phase !== "asking" || !state.currentTrait) return state;
  const trait = state.currentTrait;
  const candidates =
    answer === "unknown"
      ? state.candidates
      : state.candidates.filter((c) => hasTrait(c, trait) === (answer === "yes"));
  return advance({
    ...state,
    candidates,
    asked: [...state.asked, trait],
    questionCount: state.questionCount + 1,
  });
}

export function confirmGenieGuess(state: GenieState, correct: boolean): GenieState {
  if (state.phase !== "guess" || !state.currentGuess) return state;
  if (correct) {
    return { ...state, phase: "won", currentTrait: null };
  }
  const guess = state.currentGuess;
  return advance({
    ...state,
    candidates: state.candidates.filter((c) => c !== guess),
    guessedCount: state.guessedCount + 1,
  });
}
