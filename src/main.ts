import "./style.css";
import {
  type BlitzState,
  createBlitzState,
  submitBlitzTap,
} from "./game/blitz";
import { SCORED_COUNT } from "./game/deck";
import {
  advanceFromReveal,
  beginPlayFromStart,
  createInitialSnapshot,
  freezeScoredRound,
  getScores,
  setFoolingSelfReport,
  submitScoredChoice,
  submitWarmupChoice,
} from "./game/engine";
import { normalizePlayerName, normalizeRoomCode } from "./game/duel";
import type { DuelSeat, DuelState } from "./game/duel";
import { CURRENT_DECK_VERSION, generateRandomSeed } from "./game/prng";
import {
  type FingerPick,
  type OddEvenState,
  createOddEvenState,
  submitOddEvenPick,
} from "./game/oddeven";
import {
  type RpsState,
  createRpsState,
  submitRpsMove,
} from "./game/rps";
import {
  type StoryId,
  type StoryState,
  createStoryState,
  submitStoryChoice,
} from "./game/stories";
import { createSessionAdapter } from "./game/session";
import { parseChallengeFragment } from "./game/share-link";
import {
  clearLifetimeStats,
  loadLifetimeStats,
  recordCompletedRun,
} from "./game/stats";
import type {
  ChoiceSide,
  FoolingAnswer,
  PredictorAlgorithm,
  SessionSnapshot,
} from "./game/types";
import {
  connectRoom,
  createRoomRequest,
  loadBackupSeat,
  loadSavedPlayerName,
  loadSessionSeat,
  savePlayerName,
  type RoomConnection,
  type RoomConnectionStatus,
} from "./net/room-client";
import { renderBlitzScreen } from "./ui/screens/blitz-screen";
import { renderOddEvenScreen } from "./ui/screens/oddeven-screen";
import { renderPlayScreen } from "./ui/screens/play-screen";
import { renderReportScreen } from "./ui/screens/report-screen";
import { renderRpsScreen } from "./ui/screens/rps-screen";
import { renderStoryScreen } from "./ui/screens/story-screen";
import {
  renderJoinRoomScreen,
  renderOnlineRoomScreen,
} from "./ui/screens/room-screen";
import {
  isSoundEnabled,
  playClick,
  playHit,
  playMiss,
  playVictory,
  toggleSound,
} from "./ui/sfx";
import { renderStartScreen } from "./ui/start-screen";

const appRoot = document.querySelector<HTMLElement>("#app");
if (!appRoot) {
  throw new Error("App root element #app was not found.");
}
const app: HTMLElement = appRoot;

const session = createSessionAdapter();
const storageNotice = session.storageAvailable
  ? null
  : "Session storage is blocked. Refreshing this page will lose your progress.";

let challengeNotice: string | null = null;
let isChallengeDeck = false;
let startRoomNotice: string | null = null;

type AppMode = "solo" | "join" | "online" | "blitz" | "rps" | "story" | "oddeven";

interface OnlineSession {
  code: string;
  connection: RoomConnection;
  status: RoomConnectionStatus;
  state: DuelState | null;
  seat: DuelSeat | null;
  error: string | null;
  shareUrl: string;
}

let mode: AppMode = "solo";
let joinCode: string | null = null;
let online: OnlineSession | null = null;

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
let blitzState: BlitzState | null = null;
let rpsState: RpsState | null = null;
let storyState: StoryState | null = null;
let oddEvenState: OddEvenState | null = null;
let selectedAlgorithm: PredictorAlgorithm = state.algorithm ?? "ensemble";

function getDailySeed(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `daily-${y}-${m}-${d}`;
}

const initialRoomParam = new URLSearchParams(window.location.search).get("room");
let bootRoomCode: string | null = null;
if (initialRoomParam !== null) {
  const normalized = normalizeRoomCode(initialRoomParam);
  if (normalized) {
    bootRoomCode = normalized;
  } else {
    startRoomNotice =
      "That room code is not valid. Check the link and try again.";
  }
}

function setRoomQuery(code: string): void {
  const url = new URL(window.location.href);
  url.hash = "";
  url.search = "";
  url.searchParams.set("room", code);
  window.history.replaceState(null, "", url.pathname + url.search);
}

function clearRoomQuery(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("room")) return;
  url.searchParams.delete("room");
  const query = url.searchParams.toString();
  window.history.replaceState(
    null,
    "",
    url.pathname + (query ? `?${query}` : "") + url.hash,
  );
}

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
  startRoomNotice = null;
  commit(beginPlayFromStart({ ...state, algorithm: selectedAlgorithm }));
}

function handleStartBlitz(): void {
  mode = "blitz";
  blitzState = createBlitzState(selectedAlgorithm);
  render();
}

function handleStartRps(): void {
  mode = "rps";
  rpsState = createRpsState();
  render();
}

function handleStartStory(storyId: StoryId): void {
  mode = "story";
  storyState = createStoryState(storyId, selectedAlgorithm);
  render();
}

function handleStartOddEven(): void {
  mode = "oddeven";
  oddEvenState = createOddEvenState();
  render();
}

function handleStartDaily(): void {
  session.clear();
  mode = "solo";
  blitzState = null;
  challengeNotice = null;
  startRoomNotice = null;
  isChallengeDeck = false;
  commit(
    createInitialSnapshot(
      getDailySeed(),
      CURRENT_DECK_VERSION,
      true,
      selectedAlgorithm,
    ),
  );
}

function handleSelectSide(side: ChoiceSide): void {
  if (state.phase === "warmup") {
    playClick();
    commit(submitWarmupChoice(state, side));
  } else if (state.phase === "faceoff") {
    const next = submitScoredChoice(state, side);
    const round = next.scoredRounds[next.currentIndex];
    if (round?.hit === true) playHit();
    else if (round?.hit === false) playMiss();
    commit(next);
  }
}

function handleNext(): void {
  if (state.phase === "reveal") {
    const next = advanceFromReveal(state);
    if (next.phase === "report") {
      const { machine, player } = getScores(next);
      recordCompletedRun(machine, player, SCORED_COUNT);
      playVictory();
    } else {
      playClick();
    }
    commit(next);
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

function startRoomConnection(code: string, rawName: string): void {
  const name = normalizePlayerName(rawName);
  if (online) {
    online.connection.close();
  }
  online = null;
  mode = "online";
  joinCode = null;
  startRoomNotice = null;

  const shareUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
  let connection: RoomConnection | null = null;
  connection = connectRoom(
    { code, name },
    {
      onStatus(status) {
        if (!online || online.connection !== connection) return;
        online.status = status;
        if (status === "connected") online.error = null;
        render();
      },
      onState(nextState, identity) {
        if (!online || online.connection !== connection) return;
        online.state = nextState;
        online.seat = identity.seat;
        online.status = "connected";
        online.error = null;
        render();
      },
      onError(message) {
        if (!online || online.connection !== connection) return;
        online.error = message;
        render();
      },
    },
  );
  online = {
    code,
    connection,
    status: "connecting",
    state: null,
    seat: null,
    error: null,
    shareUrl,
  };
  render();
}

async function handleCreateRoom(rawName: string): Promise<void> {
  savePlayerName(rawName);
  const code = await createRoomRequest();
  setRoomQuery(code);
  startRoomConnection(code, rawName);
}

function handleJoinRoom(code: string, rawName: string): void {
  savePlayerName(rawName);
  setRoomQuery(code);
  startRoomConnection(code, rawName);
}

function handleLeaveRoom(): void {
  const current = online;
  online = null;
  mode = "solo";
  joinCode = null;
  current?.connection.leave();
  clearRoomQuery();
  render();
}

function handleRetryRoom(): void {
  if (!online) return;
  online.error = null;
  online.connection.retry();
  render();
}

function handleSoloFromJoin(): void {
  mode = "solo";
  joinCode = null;
  clearRoomQuery();
  render();
}

if (bootRoomCode) {
  const savedName = loadSavedPlayerName();
  const stored =
    loadSessionSeat(bootRoomCode) ?? loadBackupSeat(bootRoomCode);
  if (stored) {
    startRoomConnection(bootRoomCode, savedName || stored.name);
  } else {
    mode = "join";
    joinCode = bootRoomCode;
  }
}

type ThemeId = "ember" | "felt" | "ledger" | "neon" | "night";

/** Picks the visual theme for the current screen (see style.css). */
function themeFor(): ThemeId {
  if (mode === "join" || mode === "story") return "night";
  if (mode === "blitz" || mode === "oddeven") return "neon";
  if (mode === "rps") return "felt";
  if (mode === "online") {
    const stage = online?.state?.stage;
    if (!stage || stage === "lobby") return "night";
    return stage === "report" ? "ledger" : "felt";
  }
  if (state.phase === "start") return "ember";
  if (state.phase === "report") return "ledger";
  return "felt";
}

function render(): void {
  document.body.dataset.theme = themeFor();
  if (mode === "join" && joinCode) {
    const code = joinCode;
    renderJoinRoomScreen(
      app,
      {
        code,
        defaultName: loadSavedPlayerName(),
        storageNotice,
      },
      {
        onJoin: (name) => handleJoinRoom(code, name),
        onSolo: handleSoloFromJoin,
      },
    );
    return;
  }

  if (mode === "story" && storyState) {
    renderStoryScreen(app, storyState, {
      onChoose: (side) => {
        if (!storyState) return;
        const next = submitStoryChoice(storyState, side);
        const last = next.history[next.history.length - 1];
        if (next.done) playVictory();
        else if (last?.hit) playHit();
        else playMiss();
        storyState = next;
        render();
      },
      onRestart: () => {
        if (!storyState) return;
        storyState = createStoryState(storyState.storyId, selectedAlgorithm);
        render();
      },
      onExit: () => {
        mode = "solo";
        storyState = null;
        render();
      },
    });
    return;
  }

  if (mode === "oddeven" && oddEvenState) {
    renderOddEvenScreen(app, oddEvenState, {
      onPick: (pick) => {
        if (!oddEvenState) return;
        const next = submitOddEvenPick(oddEvenState, pick);
        const last = next.rounds[next.rounds.length - 1];
        if (next.done) playVictory();
        else if (last?.hit) playHit();
        else playMiss();
        oddEvenState = next;
        render();
      },
      onRestart: () => {
        oddEvenState = createOddEvenState();
        render();
      },
      onExit: () => {
        mode = "solo";
        oddEvenState = null;
        render();
      },
    });
    return;
  }

  if (mode === "rps" && rpsState) {
    renderRpsScreen(app, rpsState, {
      onThrow: (move) => {
        if (!rpsState) return;
        const next = submitRpsMove(rpsState, move);
        const last = next.rounds[next.rounds.length - 1];
        if (next.done) playVictory();
        else if (last?.outcome === "machine") playHit();
        else if (last?.outcome === "player") playMiss();
        else playClick();
        rpsState = next;
        render();
      },
      onRestart: () => {
        rpsState = createRpsState();
        render();
      },
      onExit: () => {
        mode = "solo";
        rpsState = null;
        render();
      },
    });
    return;
  }

  if (mode === "blitz" && blitzState) {
    renderBlitzScreen(app, blitzState, {
      onTap: (side) => {
        if (!blitzState) return;
        const next = submitBlitzTap(blitzState, side);
        const last = next.rounds[next.rounds.length - 1];
        if (next.done) playVictory();
        else if (last?.hit) playHit();
        else playMiss();
        blitzState = next;
        render();
      },
      onChangeAlgorithm: (algo) => {
        selectedAlgorithm = algo;
        blitzState = createBlitzState(algo);
        render();
      },
      onRestart: () => {
        blitzState = createBlitzState(selectedAlgorithm);
        render();
      },
      onExit: () => {
        mode = "solo";
        blitzState = null;
        render();
      },
    });
    return;
  }

  if (mode === "online" && online) {
    const current = online;
    renderOnlineRoomScreen(
      app,
      {
        code: current.code,
        status: current.status,
        state: current.state,
        seat: current.seat,
        fatalError: current.error,
        storageNotice,
        shareUrl: current.shareUrl,
      },
      {
        onPredict: (side) => current.connection.predict(side),
        onChoose: (side) => current.connection.choose(side),
        onNext: () => current.connection.next(),
        onRematch: () => current.connection.rematch(),
        onLeave: handleLeaveRoom,
        onRetry: handleRetryRoom,
      },
    );
    return;
  }

  if (state.phase === "start") {
    renderStartScreen(app, {
      onPlay: handleStartPlay,
      onStartStory: handleStartStory,
      onStartBlitz: handleStartBlitz,
      onStartRps: handleStartRps,
      onStartOddEven: handleStartOddEven,
      onStartDaily: handleStartDaily,
      selectedAlgorithm,
      onSelectAlgorithm: (algo) => {
        selectedAlgorithm = algo;
        render();
      },
      stats: loadLifetimeStats(),
      onResetStats: () => {
        clearLifetimeStats();
        render();
      },
      soundEnabled: isSoundEnabled(),
      onToggleSound: () => {
        toggleSound();
        render();
      },
      onCreateRoom: handleCreateRoom,
      onJoinRoom: (code, name) => {
        handleJoinRoom(code, name);
        return Promise.resolve();
      },
      savedName: loadSavedPlayerName(),
      roomNotice: startRoomNotice,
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

function handleOnlineKeydown(event: KeyboardEvent): boolean {
  if (mode !== "online" || !online) return false;
  if (online.status !== "connected" || !online.state || online.seat === null) {
    return false;
  }
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
    return false;
  }

  const current = online;
  const duel = current.state!;
  const seat = current.seat!;
  const round = duel.rounds[duel.currentRoundIndex];

  if (duel.stage === "predict" && round?.predictor === seat) {
    if (event.key === "ArrowLeft" || event.key === "1") {
      event.preventDefault();
      current.connection.predict("left");
      return true;
    }
    if (event.key === "ArrowRight" || event.key === "2") {
      event.preventDefault();
      current.connection.predict("right");
      return true;
    }
  } else if (duel.stage === "choose" && round?.chooser === seat) {
    if (event.key === "ArrowLeft" || event.key === "1") {
      event.preventDefault();
      current.connection.choose("left");
      return true;
    }
    if (event.key === "ArrowRight" || event.key === "2") {
      event.preventDefault();
      current.connection.choose("right");
      return true;
    }
  } else if (
    duel.stage === "reveal" &&
    event.key === "Enter" &&
    target?.tagName !== "SUMMARY" &&
    target?.tagName !== "BUTTON"
  ) {
    event.preventDefault();
    current.connection.next();
    return true;
  }
  return false;
}

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (mode === "story" && storyState && !storyState.done) {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "1") {
      event.preventDefault();
      const next = submitStoryChoice(storyState, "left");
      const last = next.history[next.history.length - 1];
      if (next.done) playVictory();
      else if (last?.hit) playHit();
      else playMiss();
      storyState = next;
      render();
    } else if (event.key === "ArrowRight" || event.key === "2") {
      event.preventDefault();
      const next = submitStoryChoice(storyState, "right");
      const last = next.history[next.history.length - 1];
      if (next.done) playVictory();
      else if (last?.hit) playHit();
      else playMiss();
      storyState = next;
      render();
    }
    return;
  }

  if (mode === "oddeven" && oddEvenState && !oddEvenState.done) {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }
    const pick: FingerPick | null =
      event.key === "1" ? 1 : event.key === "2" ? 2 : null;
    if (pick) {
      event.preventDefault();
      const next = submitOddEvenPick(oddEvenState, pick);
      const last = next.rounds[next.rounds.length - 1];
      if (next.done) playVictory();
      else if (last?.hit) playHit();
      else playMiss();
      oddEvenState = next;
      render();
    }
    return;
  }

  if (mode === "rps" && rpsState && !rpsState.done) {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }
    const key = event.key.toLowerCase();
    const move =
      key === "1" || key === "r"
        ? "rock"
        : key === "2" || key === "p"
          ? "paper"
          : key === "3" || key === "s"
            ? "scissors"
            : null;
    if (move) {
      event.preventDefault();
      const next = submitRpsMove(rpsState, move);
      const last = next.rounds[next.rounds.length - 1];
      if (next.done) playVictory();
      else if (last?.outcome === "machine") playHit();
      else if (last?.outcome === "player") playMiss();
      else playClick();
      rpsState = next;
      render();
    }
    return;
  }
  if (mode === "blitz" && blitzState && !blitzState.done) {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "1") {
      event.preventDefault();
      blitzState = submitBlitzTap(blitzState, "left");
      render();
    } else if (event.key === "ArrowRight" || event.key === "2") {
      event.preventDefault();
      blitzState = submitBlitzTap(blitzState, "right");
      render();
    }
    return;
  }
  if (mode !== "solo") {
    handleOnlineKeydown(event);
    return;
  }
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
