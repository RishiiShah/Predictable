import {
  type FingerPick,
  type OddEvenState,
  getOddEvenScores,
} from "../../game/oddeven";
import { ICONS } from "../icons";
import { renderOpponentSvg } from "../opponent-svg";

export interface OddEvenScreenHandlers {
  onPick: (pick: FingerPick) => void;
  onRestart: () => void;
  onExit: () => void;
}

export function renderOddEvenScreen(
  root: HTMLElement,
  state: OddEvenState,
  handlers: OddEvenScreenHandlers,
): void {
  const { machine, player } = getOddEvenScores(state);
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
      ? `<span class="pip pip--hit" title="Round ${r.roundNumber}: Matched">●</span>`
      : `<span class="pip pip--miss" title="Round ${r.roundNumber}: Dodged">○</span>`;
  }).join("");

  const pct =
    state.rounds.length > 0
      ? Math.round((machine / state.rounds.length) * 100)
      : 0;

  const statusHtml = state.done
    ? `<div class="prediction-seal prediction-seal--opened ${machine > player ? "is-hit" : "is-miss"}">
         <span class="outcome-badge ${machine > player ? "outcome-badge--hit" : "outcome-badge--miss"}">
           ${machine > player ? "MACHINE WINS" : player > machine ? "YOU WIN" : "DRAW"} · ${pct}% MATCHED
         </span>
         <p class="reveal-comparison">
           Final: Machine matched <strong>${machine}</strong> · You dodged <strong>${player}</strong>.
         </p>
       </div>`
    : lastRound
      ? `<div class="prediction-seal prediction-seal--opened ${lastRound.hit ? "is-hit" : "is-miss"}">
           <span class="outcome-badge ${lastRound.hit ? "outcome-badge--hit" : "outcome-badge--miss"}">
             ROUND ${lastRound.roundNumber}: ${lastRound.hit ? "MATCHED (+1 MACHINE)" : "DODGED (+1 YOU)"}
           </span>
           <p class="reveal-comparison">
             You picked <strong>${lastRound.playerPick}</strong> · Machine picked <strong>${lastRound.machinePick}</strong>. Next guess is locked!
           </p>
         </div>`
      : `<div class="prediction-seal prediction-seal--locked">
           <span class="seal-icon">${ICONS.twoPips}</span>
           <div class="seal-copy">
             <span class="seal-title">1 OR 2 BLUFF · ${state.totalRounds} ROUNDS</span>
             <span class="seal-sub">Pick 1 or 2. If the AI matches your number, it scores!</span>
           </div>
         </div>`;

  root.innerHTML = `
    <main class="play-screen play-screen--wide oddeven-screen">
      <aside class="play-sidebar">
        <div class="duel-top-bar">
          <button type="button" class="restart-trigger" data-action="exit-oddeven">← All Modes</button>
          <span class="phase-badge">1 OR 2 BLUFF</span>
        </div>

        <div class="machine-booth">
          ${renderOpponentSvg(reaction)}
          <span class="algo-chip">Bluff Predictor</span>
        </div>

        <header class="arcade-header" aria-label="1 or 2 Bluff Scoreboard">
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
        <article class="prompt-card">
          <p class="category-pill">Number Bluff</p>
          <h1 class="prompt-text">${
            state.done
              ? "Bluff duel complete. Rematch?"
              : `Pick 1 or 2 (${state.rounds.length + 1}/${state.totalRounds})`
          }</h1>

          ${
            state.done
              ? `<div class="rematch-actions">
                   <button type="button" class="primary-action" data-action="restart-oddeven">Play Again (15 Rounds)</button>
                   <button type="button" class="secondary-action" data-action="exit-oddeven">Back to Arcade</button>
                 </div>`
              : `<div class="choices-grid" role="group" aria-label="Pick 1 or 2">
                   <button type="button" class="choice-card oe-btn" data-pick="1">
                     <span class="choice-hotkey" aria-hidden="true">KEY 1</span>
                     <span class="mode-icon">${ICONS.onePip}</span>
                     <span class="choice-text">One (1)</span>
                   </button>
                   <button type="button" class="choice-card oe-btn" data-pick="2">
                     <span class="choice-hotkey" aria-hidden="true">KEY 2</span>
                     <span class="mode-icon">${ICONS.twoPips}</span>
                     <span class="choice-text">Two (2)</span>
                   </button>
                 </div>
                 <p class="keyboard-hint">Tip: press 1 or 2 on your keyboard</p>`
          }
        </article>
      </section>
    </main>
  `;

  root.querySelectorAll<HTMLButtonElement>(".oe-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = Number(btn.dataset.pick) as FingerPick;
      if (val === 1 || val === 2) handlers.onPick(val);
    });
  });

  root
    .querySelector<HTMLButtonElement>('[data-action="restart-oddeven"]')
    ?.addEventListener("click", handlers.onRestart);

  root
    .querySelectorAll<HTMLButtonElement>('[data-action="exit-oddeven"]')
    .forEach((btn) => btn.addEventListener("click", handlers.onExit));
}
