import { type RpsMove, type RpsState, getRpsScores } from "../../game/rps";
import { renderOpponentSvg } from "../opponent-svg";

export interface RpsScreenHandlers {
  onThrow: (move: RpsMove) => void;
  onRestart: () => void;
  onExit: () => void;
}

const MOVE_EMOJI: Record<RpsMove, string> = {
  rock: "🪨",
  paper: "📄",
  scissors: "✂️",
};

const MOVE_LABEL: Record<RpsMove, string> = {
  rock: "Rock",
  paper: "Paper",
  scissors: "Scissors",
};

export function renderRpsScreen(
  root: HTMLElement,
  state: RpsState,
  handlers: RpsScreenHandlers,
): void {
  const { machine, player, ties, reads } = getRpsScores(state);
  const lastRound = state.rounds[state.rounds.length - 1];
  const reaction = state.done
    ? machine > player
      ? "smug"
      : player > machine
        ? "stunned"
        : "nervous"
    : lastRound
      ? lastRound.outcome === "machine"
        ? "smug"
        : lastRound.outcome === "player"
          ? "stunned"
          : "nervous"
      : "neutral";

  const pips = Array.from({ length: state.totalRounds }, (_, i) => {
    const r = state.rounds[i];
    if (!r) return `<span class="pip pip--upcoming">·</span>`;
    if (r.outcome === "machine") {
      return `<span class="pip pip--hit" title="Round ${r.roundNumber}: Machine won">●</span>`;
    }
    if (r.outcome === "player") {
      return `<span class="pip pip--miss" title="Round ${r.roundNumber}: You won">○</span>`;
    }
    return `<span class="pip pip--current" title="Round ${r.roundNumber}: Tie">◆</span>`;
  }).join("");

  const statusHtml = state.done
    ? `<div class="prediction-seal prediction-seal--opened ${machine > player ? "is-hit" : "is-miss"}">
         <span class="outcome-badge ${machine > player ? "outcome-badge--hit" : "outcome-badge--miss"}">
           ${machine > player ? "MACHINE WINS" : player > machine ? "YOU WIN" : "DRAW"} · ${reads}/${state.totalRounds} EXACT READS
         </span>
         <p class="reveal-comparison">
           Final: You <strong>${player}</strong> · Machine <strong>${machine}</strong> · Ties <strong>${ties}</strong>.
         </p>
       </div>`
    : lastRound
      ? `<div class="prediction-seal prediction-seal--opened ${lastRound.outcome === "machine" ? "is-hit" : lastRound.outcome === "player" ? "is-miss" : ""}">
           <span class="outcome-badge ${lastRound.outcome === "machine" ? "outcome-badge--hit" : "outcome-badge--miss"}">
             ROUND ${lastRound.roundNumber}: ${
               lastRound.outcome === "machine"
                 ? "MACHINE WON"
                 : lastRound.outcome === "player"
                   ? "YOU WON"
                   : "TIE"
             }
           </span>
           <p class="reveal-comparison">
             You threw <strong>${MOVE_EMOJI[lastRound.playerMove]} ${MOVE_LABEL[lastRound.playerMove]}</strong> · Machine threw <strong>${MOVE_EMOJI[lastRound.machineMove]} ${MOVE_LABEL[lastRound.machineMove]}</strong>. Next counter is locked!
           </p>
         </div>`
      : `<div class="prediction-seal prediction-seal--locked">
           <span class="seal-icon" aria-hidden="true">✊</span>
           <div class="seal-copy">
             <span class="seal-title">ROCK · PAPER · SCISSORS AI · ${state.totalRounds} ROUNDS</span>
             <span class="seal-sub">The AI predicts your throw and locks in its counter before you tap.</span>
           </div>
         </div>`;

  root.innerHTML = `
    <main class="play-screen play-screen--wide rps-screen">
      <aside class="play-sidebar">
        <div class="duel-top-bar">
          <button type="button" class="restart-trigger" data-action="exit-rps">← All Modes</button>
          <span class="phase-badge">RPS MIND-READ</span>
        </div>

        <div class="machine-booth">
          ${renderOpponentSvg(reaction)}
          <span class="algo-chip">3-Choice Markov AI</span>
        </div>

        <header class="arcade-header" aria-label="RPS Scoreboard">
          <div class="scoreboard-row">
            <div class="score-cell score-cell--player">
              <span class="score-label">YOU</span>
              <span class="score-value">${player}</span>
            </div>
            <div class="scoreboard-center">
              <span class="phase-badge">${state.rounds.length}/${state.totalRounds} · ${ties} TIES</span>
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
          <p class="category-pill">Throw Predictor</p>
          <h1 class="prompt-text">${
            state.done
              ? "Match complete. Want another round?"
              : `Choose your throw (${state.rounds.length + 1}/${state.totalRounds})`
          }</h1>

          ${
            state.done
              ? `<div class="rematch-actions">
                   <button type="button" class="primary-action" data-action="restart-rps">Play Again (15 Rounds)</button>
                   <button type="button" class="secondary-action" data-action="exit-rps">Back to Modes</button>
                 </div>`
              : `<div class="rps-grid" role="group" aria-label="Rock Paper Scissors choices">
                   <button type="button" class="choice-card rps-btn" data-move="rock">
                     <span class="choice-hotkey" aria-hidden="true">1 · R</span>
                     <span class="rps-emoji" aria-hidden="true">🪨</span>
                     <span class="choice-text">Rock</span>
                   </button>
                   <button type="button" class="choice-card rps-btn" data-move="paper">
                     <span class="choice-hotkey" aria-hidden="true">2 · P</span>
                     <span class="rps-emoji" aria-hidden="true">📄</span>
                     <span class="choice-text">Paper</span>
                   </button>
                   <button type="button" class="choice-card rps-btn" data-move="scissors">
                     <span class="choice-hotkey" aria-hidden="true">3 · S</span>
                     <span class="rps-emoji" aria-hidden="true">✂️</span>
                     <span class="choice-text">Scissors</span>
                   </button>
                 </div>
                 <p class="keyboard-hint">Tip: press 1 / R, 2 / P, or 3 / S</p>`
          }
        </article>
      </section>
    </main>
  `;

  root.querySelectorAll<HTMLButtonElement>(".rps-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const move = btn.dataset.move as RpsMove | undefined;
      if (move) handlers.onThrow(move);
    });
  });

  root
    .querySelector<HTMLButtonElement>('[data-action="restart-rps"]')
    ?.addEventListener("click", handlers.onRestart);

  root
    .querySelectorAll<HTMLButtonElement>('[data-action="exit-rps"]')
    .forEach((btn) => btn.addEventListener("click", handlers.onExit));
}
