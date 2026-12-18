import { CURRENT_DECK_VERSION, createSeededRng, generateRandomSeed } from "./prng";
import { computePrediction } from "./predictor";
import type {
  Category,
  ChoiceSide,
  DealtQuestion,
  FrozenPrediction,
  PredictorAlgorithm,
  RecordedChoice,
  ScoredRound,
} from "./types";

export type StoryId = "heist" | "manor";

export interface StoryChapter {
  id: string;
  chapterTitle: string;
  category: Category;
  prompt: string;
  optionA: { id: string; text: string; outcomeLine: string; tags: readonly string[] };
  optionB: { id: string; text: string; outcomeLine: string; tags: readonly string[] };
}

export interface StoryCampaign {
  id: StoryId;
  title: string;
  subtitle: string;
  badge: string;
  chapters: readonly StoryChapter[];
}

export const STORY_CAMPAIGNS: Record<StoryId, StoryCampaign> = {
  heist: {
    id: "heist",
    title: "Space Heist: Station Nine",
    subtitle: "Crack an orbital vault while the machine predicts your crew calls.",
    badge: "Sci-Fi Story · 10 Chapters",
    chapters: [
      {
        id: "heist-1",
        chapterTitle: "Airlock Entry",
        category: "risk",
        prompt: "Docking clamps hiss. Slip through the unguarded cargo vent or walk straight past the sleepy sentry?",
        optionA: { id: "h1-a", text: "Crawl the cargo vent", outcomeLine: "Tight squeeze, clean entry. Zero alarms.", tags: ["guaranteed"] },
        optionB: { id: "h1-b", text: "Bluff past the sentry", outcomeLine: "You flash a fake badge and stroll right through.", tags: ["gamble"] },
      },
      {
        id: "heist-2",
        chapterTitle: "The Intercepted Log",
        category: "curiosity",
        prompt: "A glowing tablet sits on the quartermaster's desk with an unread security memo.",
        optionA: { id: "h2-a", text: "Decrypt and read it now", outcomeLine: "You spot a guard rotation shift 10 minutes early.", tags: ["reveal"] },
        optionB: { id: "h2-b", text: "Leave it untouched", outcomeLine: "No digital footprint left behind.", tags: ["wait"] },
      },
      {
        id: "heist-3",
        chapterTitle: "Crew Split",
        category: "social",
        prompt: "Two corridors fork toward the core. Take point alone or sync with your co-pilot?",
        optionA: { id: "h3-a", text: "Scout solo", outcomeLine: "Fast and quiet. You set your own pace.", tags: ["alone"] },
        optionB: { id: "h3-b", text: "Move as a pair", outcomeLine: "Two sets of eyes cover every blind corner.", tags: ["group"] },
      },
      {
        id: "heist-4",
        chapterTitle: "Laser Grid",
        category: "risk",
        prompt: "The hallway grid cycles every four seconds. Wait for the safe bypass or sprint the gap?",
        optionA: { id: "h4-a", text: "Wait for the bypass", outcomeLine: "Patience pays off. The grid powers down.", tags: ["guaranteed"] },
        optionB: { id: "h4-b", text: "Sprint the gap", outcomeLine: "Boots clear the final beam with inches to spare.", tags: ["gamble"] },
      },
      {
        id: "heist-5",
        chapterTitle: "Black Box Signal",
        category: "curiosity",
        prompt: "An encrypted beacon pings from inside the vault antechamber. Open the feed or mute it?",
        optionA: { id: "h5-a", text: "Open the feed", outcomeLine: "It's a decoy frequency. Good thing you checked.", tags: ["reveal"] },
        optionB: { id: "h5-b", text: "Mute and move on", outcomeLine: "You stay locked on the primary objective.", tags: ["wait"] },
      },
      {
        id: "heist-6",
        chapterTitle: "The Vault Dial",
        category: "social",
        prompt: "Your tech specialist suggests a noisy drill instead of your quiet override. Who makes the call?",
        optionA: { id: "h6-a", text: "Use my override", outcomeLine: "Clean, silent, and completely on you.", tags: ["alone"] },
        optionB: { id: "h6-b", text: "Back the crew's drill", outcomeLine: "The crew cheers as the bolts snap open fast.", tags: ["group"] },
      },
      {
        id: "heist-7",
        chapterTitle: "Bonus Crate",
        category: "risk",
        prompt: "You hold the main crystal. Grab a locked mystery crate before the timer hits zero?",
        optionA: { id: "h7-a", text: "Bank the main crystal", outcomeLine: "Guaranteed payday secured in the pack.", tags: ["guaranteed"] },
        optionB: { id: "h7-b", text: "Crack the bonus crate", outcomeLine: "Inside: double credits and a frantic sprint!", tags: ["gamble"] },
      },
      {
        id: "heist-8",
        chapterTitle: "The Traitor's Note",
        category: "curiosity",
        prompt: "A sealed envelope with your crew's call-sign rests on the vault pedestal.",
        optionA: { id: "h8-a", text: "Rip it open now", outcomeLine: "It's a tip from an inside contact wishing you luck.", tags: ["reveal"] },
        optionB: { id: "h8-b", text: "Pocket it for later", outcomeLine: "Eyes on the exit first. Answers can wait.", tags: ["wait"] },
      },
      {
        id: "heist-9",
        chapterTitle: "Escape Pod",
        category: "social",
        prompt: "Alarms wail. Launch the pod on your own coordinates or let your pilot plot the jump?",
        optionA: { id: "h9-a", text: "Fly my own route", outcomeLine: "You thread the asteroid belt solo.", tags: ["alone"] },
        optionB: { id: "h9-b", text: "Trust the pilot's route", outcomeLine: "Smooth teamwork clears the blockade.", tags: ["group"] },
      },
      {
        id: "heist-10",
        chapterTitle: "Final Jump",
        category: "risk",
        prompt: "Patrol ships close in. Take the safe slow nebula lane or risk a blind warp jump?",
        optionA: { id: "h10-a", text: "Take the nebula lane", outcomeLine: "Slow, steady, and completely undetected.", tags: ["guaranteed"] },
        optionB: { id: "h10-b", text: "Hit blind warp", outcomeLine: "Stars blur. You vanish before they lock on!", tags: ["gamble"] },
      },
    ],
  },
  manor: {
    id: "manor",
    title: "Midnight at Blackwood Manor",
    subtitle: "Solve a stormy locked-room mystery while the machine reads your instincts.",
    badge: "Mystery Story · 10 Chapters",
    chapters: [
      {
        id: "manor-1",
        chapterTitle: "The Locked Study",
        category: "curiosity",
        prompt: "Thunder shakes the manor. Peek through the study keyhole or wait for the butler's master key?",
        optionA: { id: "m1-a", text: "Peek through the keyhole", outcomeLine: "A candle flickers beside an open wall safe.", tags: ["reveal"] },
        optionB: { id: "m1-b", text: "Wait for the master key", outcomeLine: "You keep your composure until the door swings wide.", tags: ["wait"] },
      },
      {
        id: "manor-2",
        chapterTitle: "The Attic Ladder",
        category: "risk",
        prompt: "Rotten rungs lead to the bell tower. Climb up right now or fetch a sturdy rope first?",
        optionA: { id: "m2-a", text: "Fetch a sturdy rope", outcomeLine: "Takes an extra minute, zero broken floorboards.", tags: ["guaranteed"] },
        optionB: { id: "m2-b", text: "Climb right now", outcomeLine: "Wood groans beneath you, but you reach the rafters.", tags: ["gamble"] },
      },
      {
        id: "manor-3",
        chapterTitle: "Parlor Suspects",
        category: "social",
        prompt: "Three guests are arguing by the fireplace. Question them alone or call everyone into a group vote?",
        optionA: { id: "m3-a", text: "Investigate alone", outcomeLine: "You slip away to check muddy boots in the hall.", tags: ["alone"] },
        optionB: { id: "m3-b", text: "Poll the whole parlor", outcomeLine: "Cross-talk reveals two conflicting alibis.", tags: ["group"] },
      },
      {
        id: "manor-4",
        chapterTitle: "The Torn Diary",
        category: "curiosity",
        prompt: "A charred page from the host's diary lies in the ash. Read the final line first or piece it in order?",
        optionA: { id: "m4-a", text: "Read the final line", outcomeLine: "A single name jumps out from the soot.", tags: ["reveal"] },
        optionB: { id: "m4-b", text: "Assemble it in order", outcomeLine: "Context makes the motive crystal clear.", tags: ["wait"] },
      },
      {
        id: "manor-5",
        chapterTitle: "The Cellar Door",
        category: "risk",
        prompt: "Footsteps echo below. Barricade the kitchen door or head down into the dark cellar?",
        optionA: { id: "m5-a", text: "Hold the kitchen", outcomeLine: "Smart defense. Nobody sneaks past you.", tags: ["guaranteed"] },
        optionB: { id: "m5-b", text: "Descend into the cellar", outcomeLine: "You catch a shadowy figure by the wine rack.", tags: ["gamble"] },
      },
      {
        id: "manor-6",
        chapterTitle: "Shared Clues",
        category: "social",
        prompt: "You found the missing locket. Keep it secret for now or lay it on the table for all?",
        optionA: { id: "m6-a", text: "Keep it to myself", outcomeLine: "Information is leverage until the final reveal.", tags: ["alone"] },
        optionB: { id: "m6-b", text: "Share with the group", outcomeLine: "Gasps around the table expose the nervous heir.", tags: ["group"] },
      },
      {
        id: "manor-7",
        chapterTitle: "The Secret Passage",
        category: "curiosity",
        prompt: "Behind the portrait sits a brass lever. Pull it immediately or inspect the wall markings first?",
        optionA: { id: "m7-a", text: "Pull the lever now", outcomeLine: "Stone grinds open into a hidden gallery.", tags: ["reveal"] },
        optionB: { id: "m7-b", text: "Inspect the markings", outcomeLine: "You spot a hairline tripwire and disarm it.", tags: ["wait"] },
      },
      {
        id: "manor-8",
        chapterTitle: "Storm Bridge",
        category: "risk",
        prompt: "The culprit bolts across the slick garden bridge. Chase at full speed or cut off the gatehouse?",
        optionA: { id: "m8-a", text: "Cut off the gatehouse", outcomeLine: "No slips, and the only exit is blocked.", tags: ["guaranteed"] },
        optionB: { id: "m8-b", text: "Sprint the slick bridge", outcomeLine: "Heart pounding, you close the gap in seconds.", tags: ["gamble"] },
      },
      {
        id: "manor-9",
        chapterTitle: "The Accusation",
        category: "social",
        prompt: "Everyone gathers in the foyer. Name the culprit yourself or ask the guests for a consensus?",
        optionA: { id: "m9-a", text: "Name them myself", outcomeLine: "Your finger points straight at the quietest guest.", tags: ["alone"] },
        optionB: { id: "m9-b", text: "Build group consensus", outcomeLine: "Together the room corners the real thief.", tags: ["group"] },
      },
      {
        id: "manor-10",
        chapterTitle: "Dawn's Verdict",
        category: "curiosity",
        prompt: "The police arrive with a sealed confession. Read it on the porch or save it for the train home?",
        optionA: { id: "m10-a", text: "Read it on the porch", outcomeLine: "Every loose end snaps neatly into place.", tags: ["reveal"] },
        optionB: { id: "m10-b", text: "Save it for the train", outcomeLine: "You step into the morning air, case closed.", tags: ["wait"] },
      },
    ],
  },
};

export interface StoryRoundRecord {
  chapter: StoryChapter;
  dealt: DealtQuestion;
  prediction: FrozenPrediction;
  choice: RecordedChoice;
  outcomeLine: string;
  hit: boolean;
}

export interface StoryState {
  storyId: StoryId;
  seed: string;
  algorithm: PredictorAlgorithm;
  chapterIndex: number;
  currentDealt: DealtQuestion;
  currentPrediction: FrozenPrediction;
  lastOutcomeLine: string | null;
  history: StoryRoundRecord[];
  done: boolean;
}

function dealChapter(
  chapter: StoryChapter,
  index: number,
  seed: string,
): DealtQuestion {
  const rng = createSeededRng(CURRENT_DECK_VERSION, seed, `story:${chapter.id}`);
  const swap = rng.coinFlip();
  const optA = {
    id: chapter.optionA.id,
    text: chapter.optionA.text,
    tags: chapter.optionA.tags,
  };
  const optB = {
    id: chapter.optionB.id,
    text: chapter.optionB.text,
    tags: chapter.optionB.tags,
  };
  return {
    roundIndex: index,
    phase: "faceoff",
    question: {
      id: chapter.id,
      category: chapter.category,
      prompt: chapter.prompt,
      options: [optA, optB],
    },
    leftOption: swap ? optB : optA,
    rightOption: swap ? optA : optB,
  };
}

export function createStoryState(
  storyId: StoryId,
  algorithm: PredictorAlgorithm = "ensemble",
  seed: string = generateRandomSeed(),
): StoryState {
  const campaign = STORY_CAMPAIGNS[storyId];
  const firstChapter = campaign.chapters[0]!;
  const dealt = dealChapter(firstChapter, 0, seed);
  const prediction = computePrediction(
    dealt,
    [],
    CURRENT_DECK_VERSION,
    seed,
    `story-1-${firstChapter.id}`,
    [],
    algorithm,
  );

  return {
    storyId,
    seed,
    algorithm,
    chapterIndex: 0,
    currentDealt: dealt,
    currentPrediction: prediction,
    lastOutcomeLine: null,
    history: [],
    done: false,
  };
}

export function submitStoryChoice(
  state: StoryState,
  side: ChoiceSide,
): StoryState {
  if (state.done) return state;

  const campaign = STORY_CAMPAIGNS[state.storyId];
  const chapter = campaign.chapters[state.chapterIndex]!;
  const chosenOpt =
    side === "left"
      ? state.currentDealt.leftOption
      : state.currentDealt.rightOption;
  const hit = side === state.currentPrediction.side;

  const outcomeLine =
    chosenOpt.id === chapter.optionA.id
      ? chapter.optionA.outcomeLine
      : chapter.optionB.outcomeLine;

  const choice: RecordedChoice = {
    questionId: chapter.id,
    side,
    optionId: chosenOpt.id,
    category: chapter.category,
    tags: chosenOpt.tags,
    phase: "faceoff",
    roundIndex: state.chapterIndex,
  };

  const record: StoryRoundRecord = {
    chapter,
    dealt: state.currentDealt,
    prediction: state.currentPrediction,
    choice,
    outcomeLine,
    hit,
  };

  const nextHistory = [...state.history, record];
  const nextIndex = state.chapterIndex + 1;
  const done = nextIndex >= campaign.chapters.length;

  if (done) {
    return {
      ...state,
      history: nextHistory,
      lastOutcomeLine: outcomeLine,
      done: true,
    };
  }

  const nextChapter = campaign.chapters[nextIndex]!;
  const nextDealt = dealChapter(nextChapter, nextIndex, state.seed);
  const priorChoices = nextHistory.map((h) => h.choice);
  const priorScored: ScoredRound[] = nextHistory.map((h, idx) => ({
    roundNumber: idx + 1,
    dealt: h.dealt,
    prediction: h.prediction,
    choice: h.choice,
    hit: h.hit,
  }));

  const nextPrediction = computePrediction(
    nextDealt,
    priorChoices,
    CURRENT_DECK_VERSION,
    state.seed,
    `story-${nextIndex + 1}-${nextChapter.id}`,
    priorScored,
    state.algorithm,
  );

  return {
    ...state,
    chapterIndex: nextIndex,
    currentDealt: nextDealt,
    currentPrediction: nextPrediction,
    lastOutcomeLine: outcomeLine,
    history: nextHistory,
    done: false,
  };
}

export function getStoryScores(state: StoryState): {
  machine: number;
  player: number;
} {
  let machine = 0;
  let player = 0;
  for (const h of state.history) {
    if (h.hit) machine += 1;
    else player += 1;
  }
  return { machine, player };
}
