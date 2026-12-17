import { SCORED_COUNT, WARMUP_COUNT, generateDeck } from "../../game/deck";
import {
  getCurrentStreak,
  getMachineReaction,
  getRevealReactionLine,
  getScores,
} from "../../game/engine";
import { ALGORITHM_CATALOG } from "../../game/predictor";
import type { ChoiceSide, SessionSnapshot } from "../../game/types";
import { ICONS } from "../icons";
import { renderOpponentSvg } from "../opponent-svg";

export interface PlayScreenHandlers {
  onSelectSide: (side: ChoiceSide) => void;
  onNext: () => void;
  onRestart: () => void;
  storageNotice?: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderScoreboard(snapshot: SessionSnapshot): string {
  const { machine, player } = getScores(snapshot);
  const isWarmup = snapshot.phase === "warmup";

  const pips = Array.from({ length: SCORED_COUNT }, (_, idx) => {
    const round = snapshot.scoredRounds[idx];
    const isCurrent =
      !isWarmup && idx === snapshot.currentIndex && round?.hit === null;
    if (round?.hit === true) {
      return `<span class="pip pip--hit" title="Round ${idx + 1}: Machine hit" aria-label="Round ${idx + 1}: Machine hit">●</span>`;
    }
    if (round?.hit === false) {
      return `<span class="pip pip--miss" title="Round ${idx + 1}: You won" aria-label="Round ${idx + 1}: You won">○</span>`;
    }
    if (isCurrent) {
      return `<span class="pip pip--current" title="Round ${idx + 1}: Current" aria-label="Round ${idx + 1}: Current">◆</span>`;
    }
    return `<span class="pip pip--upcoming" title="Round ${idx + 1}: Upcoming" aria-label="Round ${idx + 1}: Upcoming">·</span>`;
  }).join("");

  return `
    <header class="arcade-header" aria-label="Scoreboard">
      <div class="scoreboard-row">
        <div class="score-cell score-cell--player">
          <span class="score-label">YOU</span>
          <span class="score-value">${player}</span>
        </div>
        <div class="scoreboard-center">
          <span class="phase-badge">${
            isWarmup
              ? `WARM-UP ${snapshot.currentIndex + 1}/${WARMUP_COUNT}`
              : `ROUND ${snapshot.currentIndex + 1}/${SCORED_COUNT}`
          }</span>
          <div class="round-pips" aria-label="Round progress">${pips}</div>
        </div>
        <div class="score-cell score-cell--machine">
          <span class="score-label">MACHINE</span>
          <span class="score-value">${machine}</span>
        </div>
      </div>
      <div class="header-actions">
        <button type="button" class="restart-trigger" data-action="request-restart">Restart</button>
        <div class="restart-confirm" hidden>
          <span>Reset this run?</span>
          <button type="button" class="confirm-yes" data-action="confirm-restart">Yes, reset</button>
          <button type="button" class="confirm-no" data-action="cancel-restart">Keep playing</button>
        </div>
      </div>
    </header>
  `;
}

export function renderPlayScreen(
  root: HTMLElement,
  snapshot: SessionSnapshot,
  handlers: PlayScreenHandlers,
): void {
  const deck = generateDeck(snapshot.seed, snapshot.deckVersion);
  const reaction = getMachineReaction(snapshot);
  const isWarmup = snapshot.phase === "warmup";
  const isFaceoff = snapshot.phase === "faceoff";
  const isReveal = snapshot.phase === "reveal";

  const currentRound = !isWarmup
    ? snapshot.scoredRounds[snapshot.currentIndex]
    : undefined;

  const dealt = isWarmup
    ? deck.warmup[snapshot.currentIndex]
    : currentRound?.dealt ?? deck.scored[snapshot.currentIndex];

  if (!dealt) {
    throw new Error("Could not resolve current question for play screen.");
  }

  const categoryLabel =
    dealt.question.category.charAt(0).toUpperCase() +
    dealt.question.category.slice(1);

  const storageNoticeHtml = handlers.storageNotice
    ? `<p class="storage-warning" role="status">${escapeHtml(handlers.storageNotice)}</p>`
    : "";

  let envelopeHtml = "";
  let revealHtml = "";
  let liveAnnouncement = "";

  if (isWarmup) {
    envelopeHtml = `
      <div class="training-banner">
        <span class="training-tag">TRAINING ROUND · NO POINTS</span>
        <p class="training-copy">These six answers teach the machine your habits before scoring starts.</p>
      </div>
    `;
    liveAnnouncement = `Warm-up ${snapshot.currentIndex + 1} of ${WARMUP_COUNT}. ${dealt.question.prompt}`;
  } else if (isFaceoff && currentRound) {
    envelopeHtml = `
      <div class="prediction-seal prediction-seal--locked" aria-label="Sealed prediction">
        <span class="seal-icon">${ICONS.envelope}</span>
        <div class="seal-copy">
          <span class="seal-title">SEALED PREDICTION · ROUND ${currentRound.roundNumber}</span>
          <span class="seal-sub">Locked in before your pick. Choose either side.</span>
        </div>
      </div>
    `;
    liveAnnouncement = `Round ${currentRound.roundNumber} of ${SCORED_COUNT}. Sealed prediction locked. ${dealt.question.prompt}`;
  } else if (isReveal && currentRound && currentRound.choice) {
    const predictedOption =
      currentRound.prediction.side === "left"
        ? dealt.leftOption
        : dealt.rightOption;
    const chosenOption =
      currentRound.choice.side === "left"
        ? dealt.leftOption
        : dealt.rightOption;
    const { machine, player } = getScores(snapshot);
    const reactionLine = getRevealReactionLine(currentRound, snapshot);
    const outcomeBadge = currentRound.hit
      ? `<span class="outcome-badge outcome-badge--hit">MACHINE HIT (+1 MACHINE)</span>`
      : `<span class="outcome-badge outcome-badge--miss">MACHINE MISSED (+1 YOU)</span>`;

    envelopeHtml = `
      <div class="prediction-seal prediction-seal--opened ${currentRound.hit ? "is-hit" : "is-miss"}">
        ${outcomeBadge}
        <p class="reveal-comparison">
          You picked <strong>${escapeHtml(chosenOption.text)}</strong> (${currentRound.choice.side}).
          The machine guessed <strong>${escapeHtml(predictedOption.text)}</strong> (${currentRound.prediction.side}).
        </p>
        <p class="reaction-line">“${escapeHtml(reactionLine)}”</p>
      </div>
    `;

    const explanationText =
      currentRound.prediction.detail?.explanation ??
      currentRound.prediction.evidence.join(" · ");

    revealHtml = `
      <section class="reveal-controls" aria-label="Round result details">
        <details class="why-details">
          <summary>Why did the machine guess ${currentRound.prediction.side}?</summary>
          <p class="why-explanation">${escapeHtml(explanationText)}</p>
          <ul class="evidence-list">
            ${currentRound.prediction.evidence
              .map((line) => `<li>${escapeHtml(line)}</li>`)
              .join("")}
          </ul>
        </details>
        <div class="next-action-wrap">
          <button type="button" class="next-button" data-action="next-round">
            ${snapshot.currentIndex + 1 >= SCORED_COUNT ? "See Final Report" : "Next Round"}
          </button>
        </div>
      </section>
    `;

    liveAnnouncement = `${currentRound.hit ? "Machine hit." : "Machine missed."} You picked ${chosenOption.text}. Machine guessed ${predictedOption.text}. Score: You ${player}, Machine ${machine}.`;
  }

  const optionsDisabled = isFaceoff && !currentRound;
  const leftSelected = isReveal && currentRound?.choice?.side === "left";
  const rightSelected = isReveal && currentRound?.choice?.side === "right";
  const leftGuessed = isReveal && currentRound?.prediction.side === "left";
  const rightGuessed = isReveal && currentRound?.prediction.side === "right";

  const renderOptionBadges = (
    selected: boolean,
    guessed: boolean,
  ): string => {
    if (!isReveal) return "";
    const badges: string[] = [];
    if (selected) {
      badges.push(`<span class="pick-tag pick-tag--you">YOUR PICK</span>`);
    }
    if (guessed) {
      badges.push(
        `<span class="pick-tag pick-tag--machine">MACHINE GUESS</span>`,
      );
    }
    return badges.length > 0
      ? `<span class="pick-tags">${badges.join("")}</span>`
      : "";
  };

  const algoMeta =
    ALGORITHM_CATALOG.find((a) => a.id === (snapshot.algorithm ?? "ensemble")) ??
    ALGORITHM_CATALOG[0]!;

  root.innerHTML = `
    <main class="play-screen play-screen--wide">
      <aside class="play-sidebar">
        <div class="machine-booth">
          ${renderOpponentSvg(reaction)}
          <span class="algo-chip">${escapeHtml(algoMeta.name)}</span>
        </div>
        ${renderScoreboard(snapshot)}
        ${storageNoticeHtml}
      </aside>
      <div class="sr-only" aria-live="polite" aria-atomic="true">${escapeHtml(liveAnnouncement)}</div>

      <section class="arena arena--stage" aria-label="Current decision">
        ${envelopeHtml}

        <article class="prompt-card">
          <p class="category-pill">${escapeHtml(categoryLabel)}</p>
          <h1 class="prompt-text">${escapeHtml(dealt.question.prompt)}</h1>

          <div class="choices-grid" role="group" aria-label="Answer choices">
            <button
              type="button"
              class="choice-card ${leftSelected ? "choice-card--you" : ""} ${leftGuessed ? "choice-card--machine" : ""}"
              data-side="left"
              ${optionsDisabled || isReveal ? "disabled" : ""}
            >
              <span class="choice-hotkey" aria-hidden="true">L · 1</span>
              <span class="choice-text">${escapeHtml(dealt.leftOption.text)}</span>
              ${renderOptionBadges(leftSelected, leftGuessed)}
            </button>

            <button
              type="button"
              class="choice-card ${rightSelected ? "choice-card--you" : ""} ${rightGuessed ? "choice-card--machine" : ""}"
              data-side="right"
              ${optionsDisabled || isReveal ? "disabled" : ""}
            >
              <span class="choice-hotkey" aria-hidden="true">R · 2</span>
              <span class="choice-text">${escapeHtml(dealt.rightOption.text)}</span>
              ${renderOptionBadges(rightSelected, rightGuessed)}
            </button>
          </div>
        </article>

        ${revealHtml}
      </section>
    </main>
  `;

  // Wire choice buttons
  if (!isReveal && !optionsDisabled) {
    const choiceButtons =
      root.querySelectorAll<HTMLButtonElement>(".choice-card");
    choiceButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const side = btn.dataset.side as ChoiceSide | undefined;
        if (side === "left" || side === "right") {
          handlers.onSelectSide(side);
        }
      });
    });
  }

  // Wire Next button
  const nextBtn = root.querySelector<HTMLButtonElement>(
    '[data-action="next-round"]',
  );
  nextBtn?.addEventListener("click", handlers.onNext);

  // Wire Restart confirmation
  const restartTrigger = root.querySelector<HTMLButtonElement>(
    '[data-action="request-restart"]',
  );
  const restartConfirm = root.querySelector<HTMLElement>(".restart-confirm");
  const confirmYes = root.querySelector<HTMLButtonElement>(
    '[data-action="confirm-restart"]',
  );
  const confirmNo = root.querySelector<HTMLButtonElement>(
    '[data-action="cancel-restart"]',
  );

  restartTrigger?.addEventListener("click", () => {
    if (restartConfirm) {
      restartConfirm.hidden = false;
      restartTrigger.hidden = true;
      confirmNo?.focus();
    }
  });
  confirmNo?.addEventListener("click", () => {
    if (restartConfirm && restartTrigger) {
      restartConfirm.hidden = true;
      restartTrigger.hidden = false;
      restartTrigger.focus();
    }
  });
  confirmYes?.addEventListener("click", handlers.onRestart);
}
