export type Category = "risk" | "curiosity" | "social";

export type ChoiceSide = "left" | "right";

export type GamePhase = "start" | "warmup" | "faceoff" | "reveal" | "report";

export type MachineReaction = "neutral" | "smug" | "nervous" | "stunned";

export type ExpertAlgorithm = "ensemble" | "shannon" | "psych" | "streak";

export type PredictorAlgorithm =
  | ExpertAlgorithm
  | "frequency"
  | "drift"
  | "chain";

export interface AnswerOption {
  id: string;
  text: string;
  tags: readonly string[];
}

export interface Question {
  id: string;
  category: Category;
  prompt: string;
  options: readonly [AnswerOption, AnswerOption];
  pairId?: string;
}

export interface DealtQuestion {
  roundIndex: number;
  phase: "warmup" | "faceoff";
  question: Question;
  leftOption: AnswerOption;
  rightOption: AnswerOption;
}

export interface RecordedChoice {
  questionId: string;
  side: ChoiceSide;
  optionId: string;
  category?: Category;
  tags?: readonly string[];
  phase?: "warmup" | "faceoff";
  roundIndex?: number;
}

export interface PredictionDetail {
  categoryMatchesLeft: number;
  categoryTotal: number;
  categoryEstimate: number;
  leftPicks: number;
  totalAnswers: number;
  sideEstimate: number;
  sideSwitches: number;
  adjacentTransitions: number;
  switchingEstimate: number;
  outcomeReactionEstimate?: number;
  weightedContributions: {
    category: number;
    side: number;
    switching: number;
    outcomeReaction?: number;
  };
  dominantSignal:
    | "category"
    | "side"
    | "switching"
    | "pattern"
    | "outcome"
    | "psychology"
    | "tossup";
  explanation: string;
}

export interface FrozenPrediction {
  roundId: string;
  side: ChoiceSide;
  probabilityLeft: number;
  evidence: readonly string[];
  detail?: PredictionDetail;
}

export interface ScoredRound {
  roundNumber: number;
  dealt: DealtQuestion;
  prediction: FrozenPrediction;
  choice: RecordedChoice | null;
  hit: boolean | null;
}

export type TitleId =
  | "plot-twist"
  | "mystery-box"
  | "spoiler-enthusiast"
  | "committee-chair"
  | "creature-of-habit"
  | "under-further-investigation";

export interface TitleAward {
  id: TitleId;
  name: string;
  evidence: string;
}

export interface CategoryBreakdown {
  category: Category;
  label: string;
  hits: number;
  total: number;
}

export interface MatchedPairComparison {
  pairId: string;
  category: Category;
  firstPrompt: string;
  firstChosenText: string;
  firstTag: string;
  secondPrompt: string;
  secondChosenText: string;
  secondTag: string;
  changed: boolean;
}

export type FoolingAnswer = "yes" | "no" | "sometimes";

export interface ReportData {
  winner: "machine" | "player" | "draw";
  machineScore: number;
  playerScore: number;
  totalScoredRounds: number;
  totalChoices: number;
  predictabilityScore: number;
  headline: string;
  leadObservation: string;
  title: TitleAward;
  categoryBreakdown: readonly CategoryBreakdown[];
  longestHitStreak: number;
  matchedPairs: readonly MatchedPairComparison[];
  preferenceCounts: {
    gambles: number;
    reveals: number;
    groupDecisions: number;
    leftPicks: number;
    rightPicks: number;
  };
  roundHistory: readonly ScoredRound[];
  selfReportJoke: string | null;
}

export interface SessionSnapshot {
  snapshotVersion: number;
  deckVersion: number;
  seed: string;
  algorithm?: PredictorAlgorithm;
  phase: GamePhase;
  currentIndex: number;
  warmupChoices: RecordedChoice[];
  scoredRounds: ScoredRound[];
  foolingSelfReport: FoolingAnswer | null;
}
