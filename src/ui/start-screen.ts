export interface StartScreenOptions {
  onPlay?: () => void;
  challengeNotice?: string | null;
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
  const challengeBanner = options.challengeNotice
    ? `<p class="notice-banner notice-banner--warning" role="status">${escapeHtml(options.challengeNotice)}</p>`
    : options.isChallengeDeck
      ? `<p class="notice-banner notice-banner--info" role="status">Friend's deck loaded — same questions, fresh machine.</p>`
      : "";

  const storageBanner = options.storageNotice
    ? `<p class="storage-warning" role="status">${escapeHtml(options.storageNotice)}</p>`
    : "";

  root.innerHTML = `
    <main class="start-screen">
      <header class="masthead">
        <p class="wordmark">A tiny game about your choices</p>
        <p class="game-length">3–5 minutes</p>
      </header>

      <section class="intro" aria-labelledby="page-title">
        ${challengeBanner}
        <div class="opponent" aria-hidden="true">
          <svg viewBox="0 0 176 142" role="presentation">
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

        <p class="eyebrow">Six choices. Twelve face-offs.</p>
        <h1 id="page-title">How predictable are you?</h1>
        <p class="description">
          Make a few quick calls. Then see if a tiny machine can get inside your head
          — or if you can outsmart it.
        </p>

        <button class="play-button" type="button">Play</button>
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
    const playButton = root.querySelector<HTMLButtonElement>(".play-button");
    playButton?.addEventListener("click", options.onPlay);
  }
}
