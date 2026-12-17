export type Category = "risk" | "curiosity" | "social";

export type ChoiceSide = "left" | "right";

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
}

export interface RecordedChoice {
  questionId: string;
  side: ChoiceSide;
  optionId: string;
}

export interface FrozenPrediction {
  roundId: string;
  side: ChoiceSide;
  probabilityLeft: number;
  evidence: readonly string[];
}
