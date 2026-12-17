import { getMachineReaction } from "../../game/engine";
import { buildReport } from "../../game/report";
import { buildChallengeUrl } from "../../game/share-link";
import type { FoolingAnswer, SessionSnapshot } from "../../game/types";
import {
  DEFAULT_SITE_ADDRESS,
  canvasToPngBlob,
  formatShareSummaryText,
  renderShareCardToCanvas,
} from "../card";
import { renderOpponentSvg } from "../opponent-svg";

export interface ReportScreenHandlers {
  onSameQuestions: () => void;
  onNewGame: () => void;
  onSelfReport: (answer: FoolingAnswer) => void;
  storageNotice?: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderReportScreen(
  root: HTMLElement,
  snapshot: SessionSnapshot,
  handlers: ReportScreenHandlers,
): void {
  const report = buildReport(snapshot);
  const reaction = getMachineReaction(snapshot);
  const baseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : `https://${DEFAULT_SITE_ADDRESS}/`;
  const challengeUrl = buildChallengeUrl(
    baseUrl,
    snapshot.seed,
    snapshot.deckVersion,
  );
  const shareSummaryText = formatShareSummaryText(report, challengeUrl);

  const storageNoticeHtml = handlers.storageNotice
    ? `<p class="storage-warning" role="status">${escapeHtml(handlers.storageNotice)}</p>`
    : "";

  const categoryRows = report.categoryBreakdown
    .map(
      (cat) => `
      <div class="cat-row">
        <div class="cat-meta">
          <span class="cat-name">${escapeHtml(cat.label)}</span>
          <span class="cat-score">${cat.hits}/${cat.total} hits</span>
        </div>
        <div class="cat-bar" aria-hidden="true">
          <div class="cat-bar-fill" style="width: ${Math.round((cat.hits / cat.total) * 100)}%"></div>
        </div>
      </div>
    `,
    )
    .join("");

  const matchedPairRows = report.matchedPairs
    .map(
      (pair) => `
      <li class="pair-item">
        <span class="pair-cat">${escapeHtml(pair.category)}</span>
        <span class="pair-status">${pair.changed ? "Changed between wordings" : "Same choice in both wordings"}</span>
        <p class="pair-picks">
          1st: “${escapeHtml(pair.firstChosenText)}” · 2nd: “${escapeHtml(pair.secondChosenText)}”
        </p>
      </li>
    `,
    )
    .join("");

  const historyRows = report.roundHistory
    .map((round) => {
      const chosen =
        round.choice?.side === "left"
          ? round.dealt.leftOption.text
          : round.dealt.rightOption.text;
      const guessed =
        round.prediction.side === "left"
          ? round.dealt.leftOption.text
          : round.dealt.rightOption.text;
      return `
        <li class="history-item ${round.hit ? "is-hit" : "is-miss"}">
          <div class="history-head">
            <span class="history-round">Round ${round.roundNumber} · ${escapeHtml(round.dealt.question.category)}</span>
            <span class="history-badge">${round.hit ? "✓ Hit" : "★ Miss"}</span>
          </div>
          <p class="history-prompt">${escapeHtml(round.dealt.question.prompt)}</p>
          <p class="history-picks">You: <strong>${escapeHtml(chosen)}</strong> · Machine: <strong>${escapeHtml(guessed)}</strong></p>
        </li>
      `;
    })
    .join("");

  const selfReportSection = report.selfReportJoke
    ? `<p class="self-report-joke" role="status">${escapeHtml(report.selfReportJoke)}</p>`
    : `
      <div class="self-report-box">
        <p class="self-report-q">Were you trying to fool me?</p>
        <div class="self-report-actions">
          <button type="button" class="pill-btn" data-fool="yes">Yes</button>
          <button type="button" class="pill-btn" data-fool="sometimes">Sometimes</button>
          <button type="button" class="pill-btn" data-fool="no">No</button>
        </div>
      </div>
    `;

  root.innerHTML = `
    <main class="report-screen">
      ${storageNoticeHtml}
      <section class="report-hero">
        <div class="report-hero-top">
          ${renderOpponentSvg(reaction)}
          <div class="report-score-summary">
            <p class="eyebrow">Final Scorecard · 12 Scored Rounds</p>
            <h1 class="report-headline">${escapeHtml(report.headline)}</h1>
            <p class="predictability-stat">
              Predictability: <strong>${report.predictabilityScore}%</strong>
              <span class="raw-count">(${report.machineScore}/${report.totalScoredRounds} machine hits)</span>
            </p>
          </div>
        </div>
        <p class="lead-observation">${escapeHtml(report.leadObservation)}</p>
        <p class="baseline-caveat">
          Random guessing averages 6/12 (50%). One short run cannot prove a stable trait.
        </p>
      </section>

      <section class="report-card title-section" aria-label="Title earned">
        <p class="section-label">Title earned</p>
        <button
          type="button"
          class="title-badge-btn"
          aria-expanded="false"
          data-action="toggle-title-evidence"
        >
          <span class="title-name">${escapeHtml(report.title.name)}</span>
          <span class="title-tap-hint">Tap for evidence</span>
        </button>
        <p class="title-evidence" hidden>${escapeHtml(report.title.evidence)}</p>
      </section>

      <section class="report-grid">
        <div class="report-card">
          <h2 class="card-heading">Accuracy by category (12 scored rounds)</h2>
          <div class="cat-list">${categoryRows}</div>
          <p class="streak-line">Longest machine hit streak: <strong>${report.longestHitStreak}</strong></p>
        </div>

        <div class="report-card">
          <h2 class="card-heading">Your habits (18 total choices)</h2>
          <ul class="habit-stats">
            <li>Gambles taken: <strong>${report.preferenceCounts.gambles}/6</strong></li>
            <li>Immediate reveals: <strong>${report.preferenceCounts.reveals}/6</strong></li>
            <li>Group decisions: <strong>${report.preferenceCounts.groupDecisions}/6</strong></li>
            <li>Side split: <strong>${report.preferenceCounts.leftPicks} left · ${report.preferenceCounts.rightPicks} right</strong> (out of ${report.totalChoices})</li>
          </ul>
        </div>
      </section>

      <section class="report-card">
        <h2 class="card-heading">Reworded pairs</h2>
        <p class="card-sub">Same odds and outcomes in two different framings (no causal claims):</p>
        <ul class="pair-list">${matchedPairRows}</ul>
      </section>

      <section class="report-card">
        ${selfReportSection}
      </section>

      <section class="report-card">
        <details class="history-details">
          <summary>Round-by-round predictions (${report.totalScoredRounds} scored rounds)</summary>
          <ul class="history-list">${historyRows}</ul>
        </details>
      </section>

      <section class="report-card share-section" aria-label="Share and rematch">
        <h2 class="card-heading">Share &amp; rematch</h2>
        <div class="share-actions">
          <button type="button" class="primary-action" data-action="preview-card">Preview &amp; Share Card</button>
          <button type="button" class="secondary-action" data-action="copy-link">Copy challenge link</button>
        </div>
        <p class="share-feedback" role="status" aria-live="polite"></p>

        <div class="card-preview-panel" hidden>
          <img class="card-preview-img" alt="Shareable 1080 by 1350 result card preview" />
          <div class="card-preview-actions">
            <button type="button" class="primary-action" data-action="native-share" hidden>Share PNG</button>
            <button type="button" class="secondary-action" data-action="download-card">Download PNG</button>
            <button type="button" class="secondary-action" data-action="copy-summary">Copy summary text</button>
          </div>
        </div>

        <div class="rematch-actions">
          <button type="button" class="secondary-action" data-action="same-questions">Same questions</button>
          <button type="button" class="primary-action" data-action="new-game">New game</button>
        </div>
      </section>
    </main>
  `;

  // Title evidence toggle
  const titleBtn = root.querySelector<HTMLButtonElement>(
    '[data-action="toggle-title-evidence"]',
  );
  const titleEvidence = root.querySelector<HTMLElement>(".title-evidence");
  titleBtn?.addEventListener("click", () => {
    if (!titleEvidence) return;
    const expanded = titleBtn.getAttribute("aria-expanded") === "true";
    titleBtn.setAttribute("aria-expanded", String(!expanded));
    titleEvidence.hidden = expanded;
  });

  // Self-report buttons
  root
    .querySelectorAll<HTMLButtonElement>("[data-fool]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const answer = btn.dataset.fool as FoolingAnswer | undefined;
        if (answer) handlers.onSelfReport(answer);
      });
    });

  // Rematch buttons
  root
    .querySelector<HTMLButtonElement>('[data-action="same-questions"]')
    ?.addEventListener("click", handlers.onSameQuestions);
  root
    .querySelector<HTMLButtonElement>('[data-action="new-game"]')
    ?.addEventListener("click", handlers.onNewGame);

  // Share & Card preview
  const feedbackEl = root.querySelector<HTMLElement>(".share-feedback");
  const setFeedback = (msg: string): void => {
    if (feedbackEl) feedbackEl.textContent = msg;
  };

  root
    .querySelector<HTMLButtonElement>('[data-action="copy-link"]')
    ?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(challengeUrl);
        setFeedback("Challenge link copied. Friends get the same deck with a fresh machine.");
      } catch {
        setFeedback(`Challenge link: ${challengeUrl}`);
      }
    });

  let cachedCanvas: HTMLCanvasElement | null = null;
  let cachedBlob: Blob | null = null;

  const previewBtn = root.querySelector<HTMLButtonElement>(
    '[data-action="preview-card"]',
  );
  const previewPanel = root.querySelector<HTMLElement>(".card-preview-panel");
  const previewImg = root.querySelector<HTMLImageElement>(".card-preview-img");
  const nativeShareBtn = root.querySelector<HTMLButtonElement>(
    '[data-action="native-share"]',
  );

  previewBtn?.addEventListener("click", async () => {
    if (!previewPanel || !previewImg) return;
    if (!cachedCanvas) {
      cachedCanvas = renderShareCardToCanvas(report, DEFAULT_SITE_ADDRESS);
      cachedBlob = await canvasToPngBlob(cachedCanvas);
      previewImg.src = cachedCanvas.toDataURL("image/png");
    }
    previewPanel.hidden = false;

    if (
      nativeShareBtn &&
      cachedBlob &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function"
    ) {
      const file = new File([cachedBlob], "predictable-result.png", {
        type: "image/png",
      });
      if (navigator.canShare({ files: [file] })) {
        nativeShareBtn.hidden = false;
      }
    }
  });

  nativeShareBtn?.addEventListener("click", async () => {
    if (!cachedBlob) return;
    const file = new File([cachedBlob], "predictable-result.png", {
      type: "image/png",
    });
    try {
      await navigator.share({
        title: "How Predictable Are You?",
        text: shareSummaryText,
        files: [file],
      });
      setFeedback("Card shared.");
    } catch {
      setFeedback("Sharing cancelled or unavailable. Try Download PNG or Copy summary.");
    }
  });

  root
    .querySelector<HTMLButtonElement>('[data-action="download-card"]')
    ?.addEventListener("click", () => {
      if (!cachedCanvas) return;
      const link = document.createElement("a");
      link.download = `predictable-${snapshot.seed}.png`;
      link.href = cachedCanvas.toDataURL("image/png");
      link.click();
      setFeedback("PNG card downloaded.");
    });

  root
    .querySelector<HTMLButtonElement>('[data-action="copy-summary"]')
    ?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(shareSummaryText);
        setFeedback("Summary text copied to clipboard.");
      } catch {
        setFeedback(shareSummaryText);
      }
    });
}
