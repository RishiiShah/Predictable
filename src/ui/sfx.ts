const SOUND_KEY = "predictable.sound.v1";

let soundEnabled = true;
try {
  const saved = window.localStorage.getItem(SOUND_KEY);
  if (saved === "off") soundEnabled = false;
} catch {
  // Ignore blocked storage
}

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (!soundEnabled || typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  delaySec = 0,
): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function toggleSound(): boolean {
  soundEnabled = !soundEnabled;
  try {
    window.localStorage.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
  } catch {
    // Ignore blocked storage
  }
  if (soundEnabled) {
    playClick();
  }
  return soundEnabled;
}

export function playClick(): void {
  playTone(520, 55, "triangle", 0.06);
}

export function playHit(): void {
  // Machine caught you: crisp two-tone descending blip
  playTone(440, 80, "square", 0.04, 0);
  playTone(330, 110, "square", 0.04, 0.07);
}

export function playMiss(): void {
  // You dodged the machine: bright ascending chime
  playTone(523.25, 80, "triangle", 0.07, 0);
  playTone(659.25, 130, "triangle", 0.07, 0.07);
}

export function playVictory(): void {
  playTone(523.25, 100, "triangle", 0.07, 0);
  playTone(659.25, 100, "triangle", 0.07, 0.09);
  playTone(783.99, 180, "triangle", 0.08, 0.18);
}
