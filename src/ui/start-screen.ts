import { normalizeRoomCode } from "../game/duel";
import { ALGORITHM_CATALOG } from "../game/predictor";
import type { LifetimeStats } from "../game/stats";
import type { StoryId } from "../game/stories";
import type { PredictorAlgorithm } from "../game/types";
import { ICONS } from "./icons";

export interface StartScreenOptions {
  onPlay?: () => void;
  onStartStory?: (storyId: StoryId) => void;
  onStartBlitz?: () => void;
  onStartRps?: () => void;
  onStartOddEven?: () => void;
  onStartDaily?: () => void;
  selectedAlgorithm?: PredictorAlgorithm;
  onSelectAlgorithm?: (algo: PredictorAlgorithm) => void;
  onCreateRoom?: (name: string) => Promise<void>;
  onJoinRoom?: (code: string, name: string) => Promise<void>;
  stats?: LifetimeStats;
  onResetStats?: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  savedName?: string;
  challengeNotice?: string | null;
  roomNotice?: string | null;
  storageNotice?: string | null;
  isChallengeDeck?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderStartScreen(
  root: HTMLElement,
  options: StartScreenOptions = {},
): void {
  const hasEnhancedModes = Boolean(
    options.onStartStory ||
      options.onStartBlitz ||
      options.onStartRps ||
      options.onStartOddEven ||
      options.onStartDaily ||
      options.onCreateRoom ||
      options.onJoinRoom,
  );

  const challengeBanner = options.challengeNotice
    ? `<p class="notice-banner notice-banner--warning" role="status">${escapeHtml(options.challengeNotice)}</p>`
    : options.isChallengeDeck
      ? `<p class="notice-banner notice-banner--info" role="status">Friend's deck loaded: same questions, fresh machine.</p>`
      : "";

  const roomBanner = options.roomNotice
    ? `<p class="notice-banner notice-banner--warning" role="status">${escapeHtml(options.roomNotice)}</p>`
    : "";

  const storageBanner = options.storageNotice
    ? `<p class="storage-warning" role="status">${escapeHtml(options.storageNotice)}</p>`
    : "";

  const selectedAlgo = options.selectedAlgorithm ?? "ensemble";
  const activeAlgoMeta =
    ALGORITHM_CATALOG.find((a) => a.id === selectedAlgo) ??
    ALGORITHM_CATALOG[3]!;

  const algoSelectorHtml = options.onSelectAlgorithm
    ? `<div class="difficulty-box" role="group" aria-label="Difficulty level">
         <div class="difficulty-pills">
           ${ALGORITHM_CATALOG.map(
             (a) =>
               `<button
                  type="button"
                  class="difficulty-pill ${a.id === selectedAlgo ? "is-active" : ""}"
                  data-algo="${a.id}"
                  aria-pressed="${a.id === selectedAlgo}"
                >${escapeHtml(a.name)}</button>`,
           ).join("")}
         </div>
         <p class="difficulty-caption">${escapeHtml(activeAlgoMeta.tagline)}</p>
       </div>`
    : "";

  const statsHtml =
    options.stats && options.stats.gamesPlayed > 0
      ? `<div class="stats-strip" aria-label="Your local stats">
           <span>Played: <strong>${options.stats.gamesPlayed}</strong></span>
           <span>Your wins: <strong>${options.stats.playerWins}</strong></span>
           <span>Avg predictability: <strong>${
             options.stats.totalScoredRounds > 0
               ? Math.round(
                   (options.stats.totalMachineHits /
                     options.stats.totalScoredRounds) *
                     100,
                 )
               : 0
           }%</strong></span>
           ${options.onResetStats ? `<button type="button" class="stats-reset-btn" data-action="reset-stats">Clear</button>` : ""}
         </div>`
      : "";

  const soundBtnHtml = options.onToggleSound
    ? `<button type="button" class="sound-toggle" data-action="toggle-sound" aria-pressed="${Boolean(options.soundEnabled)}">${options.soundEnabled ? "Sound: On" : "Sound: Off"}</button>`
    : "";

  const storySectionHtml = options.onStartStory
    ? `<section class="arcade-section" aria-label="Story campaigns">
         <div class="section-header-row">
           <p class="section-kicker">Interactive Story Campaigns</p>
           <span class="section-tag">AI predicts every chapter</span>
         </div>
         <div class="story-grid">
           <button class="story-card story-card--heist" type="button" data-story="heist">
             <span class="story-card-head">
               <span class="mode-icon">${ICONS.orbit}</span>
               <span class="story-badge">Sci-Fi · 10 Chapters</span>
             </span>
             <span class="story-card-title">Space Heist: Station Nine</span>
             <span class="story-card-sub">Crack an orbital vault while the AI predicts your crew calls.</span>
           </button>
           <button class="story-card story-card--manor" type="button" data-story="manor">
             <span class="story-card-head">
               <span class="mode-icon">${ICONS.keyhole}</span>
               <span class="story-badge">Mystery · 10 Chapters</span>
             </span>
             <span class="story-card-title">Midnight at Blackwood Manor</span>
             <span class="story-card-sub">Solve a stormy locked-room mystery while the AI reads your instincts.</span>
           </button>
         </div>
       </section>`
    : "";

  const quickGamesHtml =
    options.onStartBlitz ||
    options.onStartRps ||
    options.onStartOddEven ||
    options.onStartDaily
      ? `<section class="arcade-section" aria-label="Quick prediction games">
           <div class="section-header-row">
             <p class="section-kicker">Quick Prediction Arcade</p>
             <span class="section-tag">Instant rounds</span>
           </div>
           <div class="mode-grid" role="group" aria-label="Quick prediction games">
             ${
               options.onStartBlitz
                 ? `<button class="mode-card" type="button" data-mode="blitz">
                      <span class="mode-icon">${ICONS.bolt}</span>
                      <span class="mode-card-title">Mind-Read Blitz</span>
                      <span class="mode-card-sub">20 rapid Left/Right taps</span>
                    </button>`
                 : ""
             }
             ${
               options.onStartRps
                 ? `<button class="mode-card" type="button" data-mode="rps">
                      <span class="mode-icon">${ICONS.scissors}</span>
                      <span class="mode-card-title">Rock · Paper · Scissors</span>
                      <span class="mode-card-sub">15-round throw predictor</span>
                    </button>`
                 : ""
             }
             ${
               options.onStartOddEven
                 ? `<button class="mode-card" type="button" data-mode="oddeven">
                      <span class="mode-icon">${ICONS.twoPips}</span>
                      <span class="mode-card-title">1 or 2 Bluff</span>
                      <span class="mode-card-sub">15-round number bluff duel</span>
                    </button>`
                 : ""
             }
             ${
               options.onStartDaily
                 ? `<button class="mode-card" type="button" data-mode="daily">
                      <span class="mode-icon">${ICONS.calendar}</span>
                      <span class="mode-card-title">Today's Daily Deck</span>
                      <span class="mode-card-sub">Same 18 prompts for all</span>
                    </button>`
                 : ""
             }
           </div>
         </section>`
      : "";

  const friendSection =
    options.onCreateRoom || options.onJoinRoom
      ? `
        <section class="friend-play" aria-labelledby="friend-heading">
          <div class="friend-head-row">
            <div>
              <h2 id="friend-heading" class="friend-heading">Play a Friend Live (1v1)</h2>
              <p class="friend-copy">Share a room code. Both players predict each other live.</p>
            </div>
          </div>
          <form class="friend-form">
            <label class="friend-field">
              <span>Your name</span>
              <input
                type="text"
                name="name"
                maxlength="20"
                autocomplete="nickname"
                placeholder="Player"
                value="${escapeHtml(options.savedName ?? "")}"
              />
            </label>
            <label class="friend-field">
              <span>Room code</span>
              <input
                type="text"
                name="code"
                maxlength="7"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="ABC234"
              />
            </label>
            <div class="friend-actions">
              <button class="secondary-action" type="submit" data-action="join-room">Join room</button>
              <button class="secondary-action" type="button" data-action="create-room">Create room</button>
            </div>
            <p class="friend-feedback" role="status" aria-live="polite"></p>
          </form>
          <p class="online-note">Online duels send choices to the room server. Solo play stays on this device.</p>
        </section>
      `
      : "";

  root.innerHTML = `
    <main class="start-screen ${hasEnhancedModes ? "start-screen--full" : ""}">
      <header class="masthead">
        <p class="wordmark">Prediction Arcade</p>
        <div class="masthead-right">
          ${soundBtnHtml}
          <p class="game-length">3–5 minutes</p>
        </div>
      </header>

      <section class="intro ${hasEnhancedModes ? "intro--wide" : ""}" aria-labelledby="page-title">
        ${roomBanner}
        ${challengeBanner}

        <div class="${hasEnhancedModes ? "arcade-hero-panel" : "intro-hero-grid"}">
          <div class="intro-bot-col">
            <div class="${hasEnhancedModes ? "bot-monitor" : ""}">
              <div class="opponent" aria-hidden="true">
                <svg viewBox="0 0 176 142" width="176" height="142" role="presentation">
                  <path d="M88 4v16" class="antenna" />
                  <circle cx="88" cy="8" r="5" class="antenna-light" />
                  <rect x="14" y="18" width="148" height="112" rx="38" class="robot-head" />
                  <rect x="2" y="54" width="13" height="42" rx="6.5" class="robot-ear" />
                  <rect x="161" y="54" width="13" height="42" rx="6.5" class="robot-ear" />
                  <ellipse cx="60" cy="69" rx="10" ry="13" class="robot-eye" />
                  <ellipse cx="116" cy="69" rx="10" ry="13" class="robot-eye" />
                  <path d="M68 101q20 16 40 0" class="robot-mouth" />
                  <circle cx="31" cy="94" r="4" class="robot-bolt" />
                  <circle cx="145" cy="94" r="4" class="robot-bolt" />
                </svg>
              </div>
              ${hasEnhancedModes ? `<span class="monitor-status">READY TO PLAY</span>` : ""}
            </div>
          </div>

          <div class="intro-copy-col">
            <p class="eyebrow">Six choices. Twelve face-offs.</p>
            <h1 id="page-title">How predictable are you?</h1>
            <p class="description">
              Make a few quick calls, then see if a tiny machine can get inside your head
              or if you can outsmart it.
            </p>

            ${algoSelectorHtml}

            <div class="primary-cta-row">
              <button class="play-button" type="button">Play</button>
            </div>
            ${statsHtml}
          </div>
        </div>

        ${storySectionHtml}
        ${quickGamesHtml}
        ${friendSection}

        <p class="privacy-note">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <rect x="4" y="8" width="12" height="9" rx="2" />
            <path d="M7 8V5a3 3 0 0 1 6 0v3" />
          </svg>
          Answers stay on this device
        </p>
        ${storageBanner}
      </section>
      <footer class="footer">No account. No pressure. Just twelve guesses.</footer>
    </main>
  `;

  if (options.onPlay) {
    root
      .querySelector<HTMLButtonElement>(".play-button")
      ?.addEventListener("click", options.onPlay);
  }
  if (options.onStartStory) {
    root.querySelectorAll<HTMLButtonElement>(".story-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.story as StoryId | undefined;
        if (id) options.onStartStory?.(id);
      });
    });
  }
  if (options.onStartBlitz) {
    root
      .querySelector<HTMLButtonElement>('[data-mode="blitz"]')
      ?.addEventListener("click", options.onStartBlitz);
  }
  if (options.onStartRps) {
    root
      .querySelector<HTMLButtonElement>('[data-mode="rps"]')
      ?.addEventListener("click", options.onStartRps);
  }
  if (options.onStartOddEven) {
    root
      .querySelector<HTMLButtonElement>('[data-mode="oddeven"]')
      ?.addEventListener("click", options.onStartOddEven);
  }
  if (options.onStartDaily) {
    root
      .querySelector<HTMLButtonElement>('[data-mode="daily"]')
      ?.addEventListener("click", options.onStartDaily);
  }
  if (options.onSelectAlgorithm) {
    root.querySelectorAll<HTMLButtonElement>(".difficulty-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.algo as PredictorAlgorithm | undefined;
        if (val) options.onSelectAlgorithm?.(val);
      });
    });
  }
  if (options.onToggleSound) {
    root
      .querySelector<HTMLButtonElement>('[data-action="toggle-sound"]')
      ?.addEventListener("click", options.onToggleSound);
  }
  if (options.onResetStats) {
    root
      .querySelector<HTMLButtonElement>('[data-action="reset-stats"]')
      ?.addEventListener("click", options.onResetStats);
  }

  const form = root.querySelector<HTMLFormElement>(".friend-form");
  if (form && (options.onCreateRoom || options.onJoinRoom)) {
    const feedback = form.querySelector<HTMLElement>(".friend-feedback");
    const joinButton = form.querySelector<HTMLButtonElement>(
      '[data-action="join-room"]',
    );
    const createButton = form.querySelector<HTMLButtonElement>(
      '[data-action="create-room"]',
    );
    const nameInput = form.querySelector<HTMLInputElement>('input[name="name"]');
    const codeInput = form.querySelector<HTMLInputElement>('input[name="code"]');

    const setBusy = (busy: boolean): void => {
      if (joinButton) joinButton.disabled = busy;
      if (createButton) createButton.disabled = busy;
    };

    const setFeedback = (message: string): void => {
      if (feedback) feedback.textContent = message;
    };

    createButton?.addEventListener("click", async () => {
      if (!options.onCreateRoom) return;
      setBusy(true);
      setFeedback("Creating room...");
      try {
        await options.onCreateRoom(nameInput?.value ?? "");
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "Could not create room.",
        );
        setBusy(false);
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!options.onJoinRoom) return;
      const code = normalizeRoomCode(codeInput?.value ?? "");
      if (!code) {
        setFeedback("Enter a 6-character room code.");
        codeInput?.focus();
        return;
      }
      setBusy(true);
      setFeedback("Joining room...");
      try {
        await options.onJoinRoom(code, nameInput?.value ?? "");
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "Could not join room.",
        );
        setBusy(false);
      }
    });
  }
}
