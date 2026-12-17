import "./style.css";
import {
  advanceFromReveal,
  beginPlayFromStart,
  createInitialSnapshot,
  freezeScoredRound,
  setFoolingSelfReport,
  submitScoredChoice,
  submitWarmupChoice,
} from "./game/engine";
import { CURRENT_DECK_VERSION, generateRandomSeed } from "./game/prng";
import { createSessionAdapter } from "./game/session";
import { parseChallengeFragment } from "./game/share-link";
import type { ChoiceSide, FoolingAnswer, SessionSnapshot } from "./game/types";
import { renderPlayScreen } from "./ui/screens/play-screen";
import { renderReportScreen } from "./ui/screens/report-screen";
import { renderStartScreen } from "./ui/start-screen";

const appRoot = document.querySelector<HTMLElement>("#app");
if (!appRoot) {
  throw new Error("App root element #app was not found.");
}
const app: HTMLElement = appRoot;

const session = createSessionAdapter();
const storageNotice = session.storageAvailable
  ? null
  : "Session storage is blocked — refreshing this page will lose your progress.";

let challengeNotice: string | null = null;
let isChallengeDeck = false;

function initState(): SessionSnapshot {
  const parsed = parseChallengeFragment(window.location.hash);
  const saved = session.load();

  if (parsed.status === "valid") {
    isChallengeDeck = true;
    if (
      saved &&
      saved.seed === parsed.seed &&
      saved.deckVersion === parsed.deckVersion &&
      saved.phase !== "start"
    ) {
      return saved;
    }
    return createInitialSnapshot(parsed.seed, parsed.deckVersion, false);
  }

  if (parsed.status === "invalid") {
    challengeNotice = parsed.reason;
    return createInitialSnapshot(generateRandomSeed(), CURRENT_DECK_VERSION, false);
  }

  if (saved && saved.phase !== "start") {
    if (saved.phase === "faceoff" && !saved.scoredRounds[saved.currentIndex]) {
      return freezeScoredRound(saved);
    }
    return saved;
  }

  return createInitialSnapshot(generateRandomSeed(), CURRENT_DECK_VERSION, false);
}

let state: SessionSnapshot = initState();

function commit(nextState: SessionSnapshot, persist = true): void {
  state = nextState;
  if (persist && state.phase !== "start") {
    session.save(state);
  }
  render();
}

function handleStartPlay(): void {
  if (challengeNotice && window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  challengeNotice = null;
  commit(beginPlayFromStart(state));
}

function handleSelectSide(side: ChoiceSide): void {
  if (state.phase === "warmup") {
    commit(submitWarmupChoice(state, side));
  } else if (state.phase === "faceoff") {
    commit(submitScoredChoice(state, side));
  }
}

function handleNext(): void {
  if (state.phase === "reveal") {
    commit(advanceFromReveal(state));
  }
}

function handleRestart(): void {
  session.clear();
  isChallengeDeck = false;
  challengeNotice = null;
  if (window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  commit(
    createInitialSnapshot(generateRandomSeed(), CURRENT_DECK_VERSION, false),
    false,
  );
}

function handleSameQuestions(): void {
  session.clear();
  commit(
    createInitialSnapshot(state.seed, state.deckVersion, true),
    true,
  );
}

function handleNewGame(): void {
  session.clear();
  isChallengeDeck = false;
  if (window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  commit(
    createInitialSnapshot(generateRandomSeed(), CURRENT_DECK_VERSION, true),
    true,
  );
}

function handleSelfReport(answer: FoolingAnswer): void {
  commit(setFoolingSelfReport(state, answer));
}

function render(): void {
  if (state.phase === "start") {
    renderStartScreen(app, {
      onPlay: handleStartPlay,
      challengeNotice,
      storageNotice,
      isChallengeDeck,
    });
    return;
  }

  if (state.phase === "report") {
    renderReportScreen(app, state, {
      onSameQuestions: handleSameQuestions,
      onNewGame: handleNewGame,
      onSelfReport: handleSelfReport,
      storageNotice,
    });
    return;
  }

  renderPlayScreen(app, state, {
    onSelectSide: handleSelectSide,
    onNext: handleNext,
    onRestart: handleRestart,
    storageNotice,
  });
}

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
    return;
  }

  if (state.phase === "warmup" || state.phase === "faceoff") {
    if (event.key === "ArrowLeft" || event.key === "1") {
      event.preventDefault();
      handleSelectSide("left");
    } else if (event.key === "ArrowRight" || event.key === "2") {
      event.preventDefault();
      handleSelectSide("right");
    }
  } else if (state.phase === "reveal") {
    if (
      event.key === "Enter" &&
      target?.tagName !== "SUMMARY" &&
      target?.tagName !== "BUTTON"
    ) {
      event.preventDefault();
      handleNext();
    }
  }
});

render();
