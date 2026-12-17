import {
  getDuelOpponentSeat,
  getDuelScores,
  getDuelWinner,
  type DuelRound,
  type DuelSeat,
  type DuelState,
} from "../../game/duel";
import type { ChoiceSide } from "../../game/types";
import type { RoomConnectionStatus } from "../../net/room-client";
import { ICONS } from "../icons";

export interface JoinRoomHandlers {
  onJoin: (name: string) => void;
  onSolo: () => void;
}

export interface JoinRoomOptions {
  code: string;
  defaultName: string;
  storageNotice?: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function categoryLabel(round: DuelRound): string {
  const category = round.dealt.question.category;
  return category.charAt(0).toUpperCase() + category.slice(1);
}

export function renderJoinRoomScreen(
  root: HTMLElement,
  options: JoinRoomOptions,
  handlers: JoinRoomHandlers,
): void {
  const storageHtml = options.storageNotice
    ? `<p class="storage-warning" role="status">${escapeHtml(options.storageNotice)}</p>`
    : "";

  root.innerHTML = `
    <main class="start-screen room-join-screen">
      <header class="masthead">
        <p class="wordmark">A tiny game about your choices</p>
        <p class="game-length">1v1 live duel</p>
      </header>

      <section class="intro">
        <p class="eyebrow">Room ${escapeHtml(options.code)}</p>
        <h1 id="page-title">Join a friend live</h1>
        <p class="description">
          Enter your name to join room ${escapeHtml(options.code)}. You see each round together.
        </p>

        <form class="friend-form room-join-form">
          <label class="friend-field">
            <span>Your name</span>
            <input
              type="text"
              name="name"
              maxlength="20"
              autocomplete="nickname"
              placeholder="Player"
              value="${escapeHtml(options.defaultName)}"
            />
          </label>
          <button type="submit" class="play-button">Join room</button>
          <p class="friend-feedback" role="status" aria-live="polite"></p>
        </form>

        <p class="online-note">Online duels send choices to the room server. Solo play stays on this device.</p>
        ${storageHtml}
        <button type="button" class="restart-trigger" data-action="play-solo">Play solo instead</button>
      </section>
    </main>
  `;

  root
    .querySelector<HTMLFormElement>(".room-join-form")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget as HTMLFormElement;
      const data = new FormData(form);
      const name = String(data.get("name") ?? "");
      const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submit) submit.disabled = true;
      handlers.onJoin(name);
    });

  root
    .querySelector<HTMLButtonElement>('[data-action="play-solo"]')
    ?.addEventListener("click", handlers.onSolo);
}

export interface OnlineRoomView {
  code: string;
  status: RoomConnectionStatus;
  state: DuelState | null;
  seat: DuelSeat | null;
  fatalError: string | null;
  storageNotice: string | null;
  shareUrl: string;
}

export interface OnlineRoomHandlers {
  onPredict: (side: ChoiceSide) => void;
  onChoose: (side: ChoiceSide) => void;
  onNext: () => void;
  onRematch: () => void;
  onLeave: () => void;
  onRetry: () => void;
}

function renderExitButton(
  handlers: OnlineRoomHandlers,
  options: { confirm: boolean },
): string {
  if (!options.confirm) {
    return `<button type="button" class="secondary-action" data-action="leave-room">Leave room</button>`;
  }
  return `
    <button type="button" class="restart-trigger" data-action="request-leave">Leave room</button>
    <div class="restart-confirm leave-confirm" hidden>
      <span>Leave this duel?</span>
      <button type="button" class="confirm-yes" data-action="confirm-leave">Yes, leave</button>
      <button type="button" class="confirm-no" data-action="cancel-leave">Stay</button>
    </div>
  `;
}

function wireLeave(
  root: HTMLElement,
  handlers: OnlineRoomHandlers,
  hasConfirm: boolean,
): void {
  root
    .querySelectorAll<HTMLButtonElement>('[data-action="leave-room"]')
    .forEach((button) => {
      button.addEventListener("click", handlers.onLeave);
    });
  if (!hasConfirm) return;

  const trigger = root.querySelector<HTMLButtonElement>(
    '[data-action="request-leave"]',
  );
  const confirm = root.querySelector<HTMLElement>(".leave-confirm");
  const stay = root.querySelector<HTMLButtonElement>(
    '[data-action="cancel-leave"]',
  );
  const leave = root.querySelector<HTMLButtonElement>(
    '[data-action="confirm-leave"]',
  );

  trigger?.addEventListener("click", () => {
    if (!confirm) return;
    confirm.hidden = false;
    trigger.hidden = true;
    stay?.focus();
  });
  stay?.addEventListener("click", () => {
    if (!confirm || !trigger) return;
    confirm.hidden = true;
    trigger.hidden = false;
    trigger.focus();
  });
  leave?.addEventListener("click", handlers.onLeave);
}

function renderErrorScreen(
  root: HTMLElement,
  view: OnlineRoomView,
  handlers: OnlineRoomHandlers,
): void {
  const canRetry = view.status === "unavailable";
  root.innerHTML = `
    <main class="status-screen">
      <section class="report-card room-status-card">
        <p class="eyebrow">Room ${escapeHtml(view.code)}</p>
        <h1 class="duel-title">${
          canRetry ? "Room server unavailable" : "Can't join this room"
        }</h1>
        <p class="description" role="alert">${escapeHtml(view.fatalError ?? "")}</p>
        <div class="room-status-actions">
          ${
            canRetry
              ? `<button type="button" class="primary-action" data-action="retry-room">Try again</button>`
              : ""
          }
          <button type="button" class="secondary-action" data-action="leave-room">Back to start</button>
        </div>
      </section>
    </main>
  `;

  root
    .querySelector<HTMLButtonElement>('[data-action="retry-room"]')
    ?.addEventListener("click", handlers.onRetry);
  root
    .querySelector<HTMLButtonElement>('[data-action="leave-room"]')
    ?.addEventListener("click", handlers.onLeave);
}

function renderConnectingScreen(
  root: HTMLElement,
  view: OnlineRoomView,
  handlers: OnlineRoomHandlers,
): void {
  root.innerHTML = `
    <main class="status-screen">
      <section class="report-card room-status-card">
        <p class="eyebrow">Room ${escapeHtml(view.code)}</p>
        <h1 class="duel-title">Connecting to room ${escapeHtml(view.code)}…</h1>
        <p class="description" role="status">Joining the live room.</p>
        <div class="room-status-actions">
          <button type="button" class="secondary-action" data-action="leave-room">Cancel</button>
        </div>
      </section>
    </main>
  `;
  root
    .querySelector<HTMLButtonElement>('[data-action="leave-room"]')
    ?.addEventListener("click", handlers.onLeave);
}

function renderLobbyScreen(
  root: HTMLElement,
  view: OnlineRoomView,
  state: DuelState,
  seat: DuelSeat,
  handlers: OnlineRoomHandlers,
): void {
  const me = state.players[seat];
  if (!me) return;
  const storageHtml = view.storageNotice
    ? `<p class="storage-warning" role="status">${escapeHtml(view.storageNotice)}</p>`
    : "";

  root.innerHTML = `
    <main class="play-screen duel-screen">
      <header class="duel-top-bar">
        <span class="phase-badge">ROOM ${escapeHtml(state.code)} · 1V1 LIVE</span>
      </header>
      ${storageHtml}

      <section class="report-card duel-setup-card room-lobby-card">
        <p class="eyebrow">Room ${escapeHtml(state.code)}</p>
        <h1 class="duel-title">Invite a friend to play live</h1>
        <p class="description">
          You are <strong>${escapeHtml(me.name)}</strong>. The match starts as soon as a second player joins.
        </p>

        <div class="room-share-box">
          <span class="section-label">Room link</span>
          <code class="room-share-link">${escapeHtml(view.shareUrl)}</code>
        </div>

        <div class="room-status-actions">
          <button type="button" class="primary-action" data-action="copy-room-link">Copy room link</button>
          <button type="button" class="secondary-action" data-action="leave-room">Leave room</button>
        </div>
        <p class="share-feedback" role="status" aria-live="polite"></p>
        <p class="online-note">Online duels send choices to the room server. Solo play stays on this device.</p>
      </section>
    </main>
  `;

  const feedback = root.querySelector<HTMLElement>(".share-feedback");
  root
    .querySelector<HTMLButtonElement>('[data-action="copy-room-link"]')
    ?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(view.shareUrl);
        if (feedback) feedback.textContent = "Room link copied. Send it to your friend.";
      } catch {
        if (feedback) feedback.textContent = `Copy this link: ${view.shareUrl}`;
      }
    });
  wireLeave(root, handlers, false);
}

function renderRoomBanners(
  view: OnlineRoomView,
  state: DuelState,
  oppSeat: DuelSeat,
): string {
  const opponent = state.players[oppSeat];
  const parts: string[] = [];
  if (view.status === "reconnecting") {
    parts.push(
      `<p class="notice-banner notice-banner--warning room-banner" role="status">Connection lost. Reconnecting…</p>`,
    );
  }
  if (opponent && !opponent.connected) {
    parts.push(
      `<p class="notice-banner notice-banner--warning room-banner" role="status">${escapeHtml(opponent.name)} disconnected. Waiting for them to reconnect…</p>`,
    );
  }
  if (view.storageNotice) {
    parts.push(
      `<p class="storage-warning" role="status">${escapeHtml(view.storageNotice)}</p>`,
    );
  }
  return parts.join("");
}

function renderReportView(
  root: HTMLElement,
  view: OnlineRoomView,
  state: DuelState,
  seat: DuelSeat,
  handlers: OnlineRoomHandlers,
): void {
  const oppSeat = getDuelOpponentSeat(seat);
  const me = state.players[seat]!;
  const opp = state.players[oppSeat];
  const oppName = opp?.name ?? "Opponent";
  const scores = getDuelScores(state);
  const myStats = scores.seats[seat];
  const oppStats = scores.seats[oppSeat];
  const winner = getDuelWinner(state);
  const connected = view.status === "connected";

  const headline =
    winner === "draw"
      ? "It's a draw."
      : winner === seat
        ? "You win!"
        : `${oppName} wins.`;
  const lead =
    winner === "draw"
      ? `${me.name} ${myStats.points} · ${oppStats.points} ${oppName}. Evenly matched.`
      : winner === seat
        ? `You beat ${oppName} ${myStats.points}–${oppStats.points}.`
        : `${oppName} beat you ${oppStats.points}–${myStats.points}.`;

  const historyRows = state.rounds
    .map((round) => {
      const predicted = round.predictedSide ?? "left";
      const chosen = round.chosenSide ?? "left";
      const predictedText =
        predicted === "left"
          ? round.dealt.leftOption.text
          : round.dealt.rightOption.text;
      const chosenText =
        chosen === "left"
          ? round.dealt.leftOption.text
          : round.dealt.rightOption.text;
      const hit = predicted === chosen;
      const predictorName =
        state.players[round.predictor]?.name ?? `Player ${round.predictor}`;
      const chooserName =
        state.players[round.chooser]?.name ?? `Player ${round.chooser}`;
      const scoredName =
        round.scoredSeat === seat ? "You" : oppName;
      return `
        <li class="history-item ${hit ? "is-hit" : "is-miss"}">
          <div class="history-head">
            <span class="history-round">Round ${round.roundNumber} · ${escapeHtml(categoryLabel(round))} · ${escapeHtml(predictorName)} read ${escapeHtml(chooserName)}</span>
            <span class="history-badge">${escapeHtml(scoredName)} +1</span>
          </div>
          <p class="history-prompt">${escapeHtml(round.dealt.question.prompt)}</p>
          <p class="history-picks">${escapeHtml(chooserName)} picked <strong>${escapeHtml(chosenText)}</strong> · ${escapeHtml(predictorName)} guessed <strong>${escapeHtml(predictedText)}</strong></p>
        </li>
      `;
    })
    .join("");

  const myReady = state.rematchReady[seat];
  const oppReady = state.rematchReady[oppSeat];
  const rematchHint = myReady
    ? `Waiting for ${oppName} to click rematch.`
    : oppReady
      ? `${oppName} is ready for a rematch. Click rematch to start with a new deck.`
      : "Both players must click rematch to start again with a new deck.";

  root.innerHTML = `
    <main class="report-screen">
      <header class="duel-top-bar">
        <span class="phase-badge">ROOM ${escapeHtml(state.code)} · ${state.totalRounds} ROUNDS</span>
      </header>
      ${renderRoomBanners(view, state, oppSeat)}

      <section class="report-hero">
        <p class="eyebrow">1v1 Duel Complete · ${scores.completedRounds}/${state.totalRounds} Rounds</p>
        <h1 class="report-headline">${escapeHtml(headline)}</h1>
        <p class="lead-observation">${escapeHtml(lead)}</p>
      </section>

      <section class="report-grid">
        <div class="report-card">
          <h2 class="card-heading">Your reads</h2>
          <ul class="habit-stats">
            <li>Guessed right: <strong>${myStats.readHits}/${myStats.readTotal}</strong></li>
            <li>Dodged a guess: <strong>${myStats.dodgeCount}/${myStats.choiceTotal}</strong></li>
            <li>Points: <strong>${myStats.points}</strong></li>
          </ul>
        </div>
        <div class="report-card">
          <h2 class="card-heading">${escapeHtml(oppName)}'s reads</h2>
          <ul class="habit-stats">
            <li>Guessed right: <strong>${oppStats.readHits}/${oppStats.readTotal}</strong></li>
            <li>Dodged a guess: <strong>${oppStats.dodgeCount}/${oppStats.choiceTotal}</strong></li>
            <li>Points: <strong>${oppStats.points}</strong></li>
          </ul>
        </div>
      </section>

      <section class="report-card">
        <details class="history-details">
          <summary>Round-by-round history (${scores.completedRounds} rounds)</summary>
          <ol class="history-list">${historyRows}</ol>
        </details>
      </section>

      <section class="report-card share-section" aria-label="Rematch and leave">
        <h2 class="card-heading">Rematch</h2>
        <p class="description">${escapeHtml(rematchHint)}</p>
        <div class="rematch-actions">
          <button type="button" class="primary-action" data-action="rematch" ${myReady || !connected ? "disabled" : ""}>${myReady ? "Waiting for opponent…" : "Rematch"}</button>
          <button type="button" class="secondary-action" data-action="leave-room">Leave room</button>
        </div>
      </section>
    </main>
  `;

  root
    .querySelector<HTMLButtonElement>('[data-action="rematch"]')
    ?.addEventListener("click", handlers.onRematch);
  wireLeave(root, handlers, false);
}

function renderRoundView(
  root: HTMLElement,
  view: OnlineRoomView,
  state: DuelState,
  seat: DuelSeat,
  handlers: OnlineRoomHandlers,
): void {
  const oppSeat = getDuelOpponentSeat(seat);
  const opp = state.players[oppSeat];
  const oppName = opp?.name ?? "Opponent";
  const round = state.rounds[state.currentRoundIndex];
  if (!round) {
    renderErrorScreen(
      root,
      {
        ...view,
        status: "closed",
        fatalError: "This round could not be loaded. Leave the room and try again.",
      },
      handlers,
    );
    return;
  }

  const connected = view.status === "connected";
  const scores = getDuelScores(state);
  const isPredict = state.stage === "predict";
  const isChoose = state.stage === "choose";
  const isReveal = state.stage === "reveal";
  const isPredictor = round.predictor === seat;
  const role = isPredictor ? "predictor" : "chooser";
  const dealt = round.dealt;

  const pips = Array.from({ length: state.totalRounds }, (_, idx) => {
    const past = state.rounds[idx];
    if (past?.scoredSeat === seat) {
      return `<span class="pip pip--you" title="Round ${idx + 1}: You scored" aria-label="Round ${idx + 1}: You scored">●</span>`;
    }
    if (past?.scoredSeat === oppSeat) {
      return `<span class="pip pip--them" title="Round ${idx + 1}: ${escapeHtml(oppName)} scored" aria-label="Round ${idx + 1}: ${escapeHtml(oppName)} scored">●</span>`;
    }
    if (idx === state.currentRoundIndex) {
      return `<span class="pip pip--current" title="Round ${idx + 1}: Current" aria-label="Round ${idx + 1}: Current">◆</span>`;
    }
    return `<span class="pip pip--upcoming" title="Round ${idx + 1}: Upcoming" aria-label="Round ${idx + 1}: Upcoming">·</span>`;
  }).join("");

  const headerHtml = `
    <header class="arcade-header" aria-label="Duel scoreboard">
      <div class="scoreboard-row">
        <div class="score-cell score-cell--player">
          <span class="score-label">${escapeHtml(state.players[seat]?.name ?? "You")} (YOU)</span>
          <span class="score-value">${scores.seats[seat].points}</span>
        </div>
        <div class="scoreboard-center">
          <span class="phase-badge">ROOM ${escapeHtml(state.code)} · ROUND ${round.roundNumber}/${state.totalRounds}</span>
          <div class="round-pips" aria-label="Round progress">${pips}</div>
        </div>
        <div class="score-cell score-cell--machine">
          <span class="score-label">${escapeHtml(oppName)}</span>
          <span class="score-value">${scores.seats[oppSeat].points}</span>
        </div>
      </div>
      <div class="header-actions">
        ${renderExitButton(handlers, { confirm: true })}
      </div>
    </header>
  `;

  let envelopeHtml = "";
  let announcement = "";
  let optionsDisabled = true;
  let revealHtml = "";

  if (isPredict) {
    if (isPredictor) {
      envelopeHtml = `
        <div class="prediction-seal prediction-seal--locked">
          <span class="seal-icon" aria-hidden="true">?</span>
          <div class="seal-copy">
            <span class="seal-title">LOCK IN YOUR READ</span>
            <span class="seal-sub">What will ${escapeHtml(oppName)} pick?</span>
          </div>
        </div>
      `;
      optionsDisabled = !connected;
      announcement = `Round ${round.roundNumber} of ${state.totalRounds}. Guess what ${oppName} will pick. ${dealt.question.prompt}`;
    } else {
      envelopeHtml = `
        <div class="training-banner">
          <span class="training-tag">${escapeHtml(oppName)} IS THINKING</span>
          <p class="training-copy">${escapeHtml(oppName)} is locking a guess about your pick. The choices unlock after the guess is sealed.</p>
        </div>
      `;
      optionsDisabled = true;
      announcement = `Round ${round.roundNumber} of ${state.totalRounds}. Waiting for ${oppName} to lock a guess. ${dealt.question.prompt}`;
    }
  } else if (isChoose) {
    if (role === "chooser") {
      envelopeHtml = `
        <div class="prediction-seal prediction-seal--locked">
          <span class="seal-icon">${ICONS.envelope}</span>
          <div class="seal-copy">
            <span class="seal-title">GUESS SEALED · YOUR TURN</span>
            <span class="seal-sub">${escapeHtml(oppName)} locked a guess. Pick what you'd really choose.</span>
          </div>
        </div>
      `;
      optionsDisabled = !connected;
      announcement = `Round ${round.roundNumber} of ${state.totalRounds}. ${oppName} locked a guess. Make your choice. ${dealt.question.prompt}`;
    } else {
      const guessedOption =
        round.predictedSide === "left"
          ? dealt.leftOption
          : round.predictedSide === "right"
            ? dealt.rightOption
            : null;
      envelopeHtml = `
        <div class="prediction-seal prediction-seal--locked">
          <span class="seal-icon">${ICONS.envelope}</span>
          <div class="seal-copy">
            <span class="seal-title">GUESS SEALED</span>
            <span class="seal-sub">You locked <strong>${escapeHtml(guessedOption?.text ?? "")}</strong>. Waiting for ${escapeHtml(oppName)} to choose.</span>
          </div>
        </div>
      `;
      optionsDisabled = true;
      announcement = `Guess sealed. Waiting for ${oppName} to choose.`;
    }
  } else if (isReveal) {
    const predicted = round.predictedSide ?? "left";
    const chosen = round.chosenSide ?? "left";
    const predictedOption =
      predicted === "left" ? dealt.leftOption : dealt.rightOption;
    const chosenOption = chosen === "left" ? dealt.leftOption : dealt.rightOption;
    const hit = predicted === chosen;
    const scoredSeat = round.scoredSeat ?? (hit ? round.predictor : round.chooser);
    const predictorName = state.players[round.predictor]?.name ?? "Predictor";
    const chooserName = state.players[round.chooser]?.name ?? "Chooser";
    const scoredLabel = scoredSeat === seat ? "You" : oppName;

    envelopeHtml = `
      <div class="prediction-seal prediction-seal--opened ${hit ? "is-hit" : "is-miss"}">
        <span class="outcome-badge ${hit ? "outcome-badge--hit" : "outcome-badge--miss"}">
          ${hit ? "READ" : "DODGED"} · +1 ${escapeHtml(scoredLabel)}
        </span>
        <p class="reveal-comparison">
          ${escapeHtml(chooserName)} picked <strong>${escapeHtml(chosenOption.text)}</strong>.
          ${escapeHtml(predictorName)} guessed <strong>${escapeHtml(predictedOption.text)}</strong>.
        </p>
        <p class="reaction-line">${escapeHtml(scoredSeat === seat ? "You scored this round." : `${oppName} scored this round.`)}</p>
      </div>
    `;

    revealHtml = `
      <section class="reveal-controls" aria-label="Round result actions">
        <div class="next-action-wrap">
          <button type="button" class="next-button" data-action="next-round" ${!connected ? "disabled" : ""}>
            ${round.roundNumber >= state.totalRounds ? "See final result" : "Next round"}
          </button>
        </div>
      </section>
    `;
    announcement = `${hit ? `${predictorName} read ${chooserName}` : `${chooserName} dodged`}. ${scoredLabel} scored. Score: you ${scores.seats[seat].points}, ${oppName} ${scores.seats[oppSeat].points}.`;
  }

  const leftSelected = isReveal && round.chosenSide === "left";
  const rightSelected = isReveal && round.chosenSide === "right";
  const leftGuessed = (isReveal || (isChoose && isPredictor)) && round.predictedSide === "left";
  const rightGuessed = (isReveal || (isChoose && isPredictor)) && round.predictedSide === "right";

  const renderBadges = (selected: boolean, guessed: boolean): string => {
    if (!isReveal && !isChoose) return "";
    const badges: string[] = [];
    if (isReveal && selected) {
      badges.push(`<span class="pick-tag pick-tag--you">PICK</span>`);
    }
    if (guessed) {
      badges.push(
        `<span class="pick-tag pick-tag--machine">${isReveal ? "GUESS" : "YOUR GUESS"}</span>`,
      );
    }
    return badges.length > 0
      ? `<span class="pick-tags">${badges.join("")}</span>`
      : "";
  };

  root.innerHTML = `
    <main class="play-screen duel-screen">
      ${headerHtml}
      ${renderRoomBanners(view, state, oppSeat)}
      <div class="sr-only" aria-live="polite" aria-atomic="true">${escapeHtml(announcement)}</div>

      <section class="arena" aria-label="Current duel round">
        ${envelopeHtml}

        <article class="prompt-card">
          <p class="category-pill">${escapeHtml(categoryLabel(round))}</p>
          <h1 class="prompt-text">${escapeHtml(dealt.question.prompt)}</h1>

          <div class="choices-grid" role="group" aria-label="Answer choices">
            <button
              type="button"
              class="choice-card ${leftSelected ? "choice-card--you" : ""} ${leftGuessed ? "choice-card--machine" : ""}"
              data-side="left"
              ${optionsDisabled ? "disabled" : ""}
            >
              <span class="choice-hotkey" aria-hidden="true">L · 1</span>
              <span class="choice-text">${escapeHtml(dealt.leftOption.text)}</span>
              ${renderBadges(leftSelected, leftGuessed)}
            </button>
            <button
              type="button"
              class="choice-card ${rightSelected ? "choice-card--you" : ""} ${rightGuessed ? "choice-card--machine" : ""}"
              data-side="right"
              ${optionsDisabled ? "disabled" : ""}
            >
              <span class="choice-hotkey" aria-hidden="true">R · 2</span>
              <span class="choice-text">${escapeHtml(dealt.rightOption.text)}</span>
              ${renderBadges(rightSelected, rightGuessed)}
            </button>
          </div>
        </article>

        ${revealHtml}
      </section>
    </main>
  `;

  if (!optionsDisabled && (isPredict || isChoose)) {
    root.querySelectorAll<HTMLButtonElement>(".choice-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const side = btn.dataset.side;
        if (side !== "left" && side !== "right") return;
        if (isPredict) {
          handlers.onPredict(side);
        } else {
          handlers.onChoose(side);
        }
      });
    });
  }

  root
    .querySelector<HTMLButtonElement>('[data-action="next-round"]')
    ?.addEventListener("click", handlers.onNext);
  wireLeave(root, handlers, true);
}

export function renderOnlineRoomScreen(
  root: HTMLElement,
  view: OnlineRoomView,
  handlers: OnlineRoomHandlers,
): void {
  if (view.fatalError) {
    renderErrorScreen(root, view, handlers);
    return;
  }
  if (!view.state || view.seat === null) {
    renderConnectingScreen(root, view, handlers);
    return;
  }
  if (view.state.stage === "lobby") {
    renderLobbyScreen(root, view, view.state, view.seat, handlers);
    return;
  }
  if (view.state.stage === "report") {
    renderReportView(root, view, view.state, view.seat, handlers);
    return;
  }
  renderRoundView(root, view, view.state, view.seat, handlers);
}
