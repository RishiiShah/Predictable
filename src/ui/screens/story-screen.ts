import {
  STORY_CAMPAIGNS,
  type StoryState,
  getStoryScores,
} from "../../game/stories";
import type { ChoiceSide } from "../../game/types";
import { ICONS } from "../icons";
import { renderOpponentSvg } from "../opponent-svg";

export interface StoryScreenHandlers {
  onChoose: (side: ChoiceSide) => void;
  onRestart: () => void;
  onExit: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderStoryScreen(
  root: HTMLElement,
  state: StoryState,
  handlers: StoryScreenHandlers,
): void {
  const campaign = STORY_CAMPAIGNS[state.storyId];
  const total = campaign.chapters.length;
  const { machine, player } = getStoryScores(state);
  const lastRecord = state.history[state.history.length - 1];

  const reaction = state.done
    ? machine > player
      ? "smug"
      : player > machine
        ? "stunned"
        : "nervous"
    : lastRecord
      ? lastRecord.hit
        ? "smug"
        : "stunned"
      : "neutral";

  const pips = Array.from({ length: total }, (_, i) => {
    const r = state.history[i];
    if (!r) return `<span class="pip pip--upcoming">·</span>`;
    return r.hit
      ? `<span class="pip pip--hit" title="Chapter ${i + 1}: AI predicted you">●</span>`
      : `<span class="pip pip--miss" title="Chapter ${i + 1}: You surprised the AI">○</span>`;
  }).join("");

  const lastLogHtml = lastRecord
    ? `<div class="prediction-seal prediction-seal--opened ${lastRecord.hit ? "is-hit" : "is-miss"}">
         <span class="outcome-badge ${lastRecord.hit ? "outcome-badge--hit" : "outcome-badge--miss"}">
           CH. ${state.history.length} (${escapeHtml(lastRecord.chapter.chapterTitle)}): ${lastRecord.hit ? "AI PREDICTED YOU" : "YOU SURPRISED THE AI"}
         </span>
         <p class="reveal-comparison">${escapeHtml(lastRecord.outcomeLine)}</p>
       </div>`
    : `<div class="prediction-seal prediction-seal--locked">
         <span class="seal-icon">${ICONS.book}</span>
         <div class="seal-copy">
           <span class="seal-title">${escapeHtml(campaign.title.toUpperCase())}</span>
           <span class="seal-sub">The AI seals a prediction before each story choice.</span>
         </div>
       </div>`;

  const chapter = campaign.chapters[state.chapterIndex];
  const pct =
    state.history.length > 0 ? Math.round((machine / total) * 100) : 0;

  root.innerHTML = `
    <main class="play-screen play-screen--wide story-screen">
      <aside class="play-sidebar">
        <div class="duel-top-bar">
          <button type="button" class="restart-trigger" data-action="exit-story">← All Modes</button>
          <span class="phase-badge">STORY MODE</span>
        </div>

        <div class="machine-booth">
          ${renderOpponentSvg(reaction)}
          <span class="algo-chip">${escapeHtml(campaign.badge)}</span>
        </div>

        <header class="arcade-header" aria-label="Story Scoreboard">
          <div class="scoreboard-row">
            <div class="score-cell score-cell--player">
              <span class="score-label">SURPRISED</span>
              <span class="score-value">${player}</span>
            </div>
            <div class="scoreboard-center">
              <span class="phase-badge">${state.history.length}/${total}</span>
              <div class="round-pips">${pips}</div>
            </div>
            <div class="score-cell score-cell--machine">
              <span class="score-label">AI READS</span>
              <span class="score-value">${machine}</span>
            </div>
          </div>
        </header>
      </aside>

      <section class="arena arena--stage">
        ${lastLogHtml}

        ${
          state.done
            ? `<article class="prompt-card">
                 <p class="category-pill">Epilogue</p>
                 <h1 class="prompt-text">${
                   machine > player
                     ? `The AI read ${machine}/${total} (${pct}%) of your story instincts.`
                     : player > machine
                       ? `You outmaneuvered the AI ${player} to ${machine} (${pct}% predictable).`
                       : `Dead even: ${machine} reads, ${player} surprises.`
                 }</h1>
                 <div class="rematch-actions">
                   <button type="button" class="primary-action" data-action="restart-story">Replay Story</button>
                   <button type="button" class="secondary-action" data-action="exit-story">Back to Arcade</button>
                 </div>
               </article>`
            : chapter
              ? `<article class="prompt-card">
                   <p class="category-pill">Chapter ${state.chapterIndex + 1} · ${escapeHtml(chapter.chapterTitle)}</p>
                   <h1 class="prompt-text">${escapeHtml(chapter.prompt)}</h1>
                   <div class="choices-grid" role="group" aria-label="Story choices">
                     <button type="button" class="choice-card story-btn" data-side="left">
                       <span class="choice-hotkey" aria-hidden="true">L · 1</span>
                       <span class="choice-text">${escapeHtml(state.currentDealt.leftOption.text)}</span>
                     </button>
                     <button type="button" class="choice-card story-btn" data-side="right">
                       <span class="choice-hotkey" aria-hidden="true">R · 2</span>
                       <span class="choice-text">${escapeHtml(state.currentDealt.rightOption.text)}</span>
                     </button>
                   </div>
                   <p class="keyboard-hint">Tip: press 1 / ← or 2 / → to choose</p>
                 </article>`
              : ""
        }
      </section>
    </main>
  `;

  root.querySelectorAll<HTMLButtonElement>(".story-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const side = btn.dataset.side as ChoiceSide | undefined;
      if (side) handlers.onChoose(side);
    });
  });

  root
    .querySelector<HTMLButtonElement>('[data-action="restart-story"]')
    ?.addEventListener("click", handlers.onRestart);

  root
    .querySelectorAll<HTMLButtonElement>('[data-action="exit-story"]')
    .forEach((btn) => btn.addEventListener("click", handlers.onExit));
}
