import { type BlitzState, getBlitzScores } from "../../game/blitz";
import { ALGORITHM_CATALOG } from "../../game/predictor";
import type { ChoiceSide, PredictorAlgorithm } from "../../game/types";
import { ICONS } from "../icons";
import { renderOpponentSvg } from "../opponent-svg";

export interface BlitzScreenHandlers {
  onTap: (side: ChoiceSide) => void;
  onChangeAlgorithm: (algo: PredictorAlgorithm) => void;
  onRestart: () => void;
  onExit: () => void;
}

export function renderBlitzScreen(
  root: HTMLElement,
  state: BlitzState,
  handlers: BlitzScreenHandlers,
): void {
  const { machine, player } = getBlitzScores(state);
  const lastRound = state.rounds[state.rounds.length - 1];
  const reaction = state.done
    ? machine > player
      ? "smug"
      : player > machine
        ? "stunned"
        : "nervous"
    : lastRound
      ? lastRound.hit
        ? "smug"
        : "stunned"
      : "neutral";

  const pips = Array.from({ length: state.totalRounds }, (_, i) => {
    const r = state.rounds[i];
    if (!r) return `<span class="pip pip--upcoming">·</span>`;
    return r.hit
      ? `<span class="pip pip--hit" title="Round ${r.roundNumber}: Machine hit">●</span>`
      : `<span class="pip pip--miss" title="Round ${r.roundNumber}: You dodged">○</span>`;
  }).join("");

  const algoOptions = ALGORITHM_CATALOG.map(
    (a) =>
      `<option value="${a.id}" ${a.id === state.algorithm ? "selected" : ""}>${a.name}</option>`,
  ).join("");

  const pct =
    state.rounds.length > 0
      ? Math.round((machine / state.rounds.length) * 100)
      : 0;

  const statusHtml = state.done
    ? `<div class="prediction-seal prediction-seal--opened ${machine > player ? "is-hit" : "is-miss"}">
         <span class="outcome-badge ${machine > player ? "outcome-badge--hit" : "outcome-badge--miss"}">
           ${machine > player ? "MACHINE WINS" : player > machine ? "YOU WIN" : "DRAW"} · ${pct}% PREDICTABILITY
         </span>
         <p class="reveal-comparison">
           Final score: Machine <strong>${machine}</strong> · You <strong>${player}</strong> across ${state.totalRounds} rapid taps.
         </p>
       </div>`
    : lastRound
      ? `<div class="prediction-seal prediction-seal--opened ${lastRound.hit ? "is-hit" : "is-miss"}">
           <span class="outcome-badge ${lastRound.hit ? "outcome-badge--hit" : "outcome-badge--miss"}">
             ROUND ${lastRound.roundNumber}: ${lastRound.hit ? "MACHINE HIT" : "YOU DODGED"}
           </span>
           <p class="reveal-comparison">
             You tapped <strong>${lastRound.chosenSide.toUpperCase()}</strong> · Machine guessed <strong>${lastRound.predictedSide.toUpperCase()}</strong>
             (${Math.round(Math.max(lastRound.probabilityLeft, 1 - lastRound.probabilityLeft) * 100)}% confidence). Next prediction is sealed!
           </p>
         </div>`
      : `<div class="prediction-seal prediction-seal--locked">
           <span class="seal-icon">${ICONS.bolt}</span>
           <div class="seal-copy">
             <span class="seal-title">SHANNON MIND-READ · ${state.totalRounds} TAPS</span>
             <span class="seal-sub">Prediction #1 is sealed. Try to outsmart the pattern hunter!</span>
           </div>
         </div>`;

  root.innerHTML = `
    <main class="play-screen play-screen--wide blitz-screen">
      <aside class="play-sidebar">
        <div class="duel-top-bar">
          <button type="button" class="restart-trigger" data-action="exit-blitz">← All Modes</button>
          <span class="phase-badge">MIND-READ BLITZ</span>
        </div>

        <div class="machine-booth">
          ${renderOpponentSvg(reaction)}
          <div class="algo-picker">
            <label for="blitz-algo-select">Difficulty</label>
            <select id="blitz-algo-select">${algoOptions}</select>
          </div>
        </div>

        <header class="arcade-header" aria-label="Blitz Scoreboard">
          <div class="scoreboard-row">
            <div class="score-cell score-cell--player">
              <span class="score-label">YOU</span>
              <span class="score-value">${player}</span>
            </div>
            <div class="scoreboard-center">
              <span class="phase-badge">${state.rounds.length}/${state.totalRounds}</span>
              <div class="round-pips">${pips}</div>
            </div>
            <div class="score-cell score-cell--machine">
              <span class="score-label">MACHINE</span>
              <span class="score-value">${machine}</span>
            </div>
          </div>
        </header>
      </aside>

      <section class="arena arena--stage">
        ${statusHtml}
        <article class="prompt-card blitz-card">
          <p class="category-pill">Pure Binary Prediction</p>
          <h1 class="prompt-text">${
            state.done
              ? "Run complete. Want a rematch?"
              : `Tap Left or Right (${state.rounds.length + 1}/${state.totalRounds})`
          }</h1>

          ${
            state.done
              ? `<div class="rematch-actions">
                   <button type="button" class="primary-action" data-action="restart-blitz">Play Again (20 Taps)</button>
                   <button type="button" class="secondary-action" data-action="exit-blitz">Back to Modes</button>
                 </div>`
              : `<div class="choices-grid" role="group" aria-label="Left or Right">
                   <button type="button" class="choice-card blitz-btn" data-side="left">
                     <span class="choice-hotkey" aria-hidden="true">L · 1</span>
                     <span class="choice-text">LEFT</span>
                   </button>
                   <button type="button" class="choice-card blitz-btn" data-side="right">
                     <span class="choice-hotkey" aria-hidden="true">R · 2</span>
                     <span class="choice-text">RIGHT</span>
                   </button>
                 </div>
                 <p class="keyboard-hint">Tip: tap fast or use ← / → arrow keys</p>`
          }
        </article>
      </section>
    </main>
  `;

  root.querySelectorAll<HTMLButtonElement>(".blitz-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const side = btn.dataset.side as ChoiceSide | undefined;
      if (side) handlers.onTap(side);
    });
  });

  root
    .querySelector<HTMLSelectElement>("#blitz-algo-select")
    ?.addEventListener("change", (e) => {
      const val = (e.currentTarget as HTMLSelectElement).value as PredictorAlgorithm;
      handlers.onChangeAlgorithm(val);
    });

  root
    .querySelector<HTMLButtonElement>('[data-action="restart-blitz"]')
    ?.addEventListener("click", handlers.onRestart);

  root
    .querySelectorAll<HTMLButtonElement>('[data-action="exit-blitz"]')
    .forEach((btn) => btn.addEventListener("click", handlers.onExit));
}
