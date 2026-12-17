import type { MachineReaction } from "../game/types";

export function renderOpponentSvg(reaction: MachineReaction): string {
  let eyesMarkup = `
    <ellipse cx="60" cy="69" rx="10" ry="13" class="robot-eye" />
    <ellipse cx="116" cy="69" rx="10" ry="13" class="robot-eye" />
    <circle cx="62" cy="69" r="4" class="robot-pupil" />
    <circle cx="118" cy="69" r="4" class="robot-pupil" />
  `;
  let mouthMarkup = `<path d="M68 101q20 16 40 0" class="robot-mouth" />`;
  let extraMarkup = "";

  if (reaction === "smug") {
    eyesMarkup = `
      <path d="M48 66q12-8 24 0" class="robot-brow" />
      <path d="M104 66q12-8 24 0" class="robot-brow" />
      <path d="M49 72h22v6a11 11 0 0 1-22 0z" class="robot-eye" />
      <path d="M105 72h22v6a11 11 0 0 1-22 0z" class="robot-eye" />
      <circle cx="62" cy="76" r="3.5" class="robot-pupil" />
      <circle cx="118" cy="76" r="3.5" class="robot-pupil" />
    `;
    mouthMarkup = `<path d="M66 102q24 14 44-4" class="robot-mouth" />`;
  } else if (reaction === "nervous") {
    eyesMarkup = `
      <ellipse cx="60" cy="68" rx="12" ry="14" class="robot-eye" />
      <ellipse cx="116" cy="68" rx="12" ry="14" class="robot-eye" />
      <circle cx="64" cy="70" r="3.5" class="robot-pupil" />
      <circle cx="120" cy="70" r="3.5" class="robot-pupil" />
    `;
    mouthMarkup = `<path d="M64 103q10-7 20 0t20 0t10-3" class="robot-mouth" />`;
    extraMarkup = `<path d="M144 40c4 6 6 10 6 13a6 6 0 1 1-12 0c0-3 2-7 6-13z" class="robot-sweat" />`;
  } else if (reaction === "stunned") {
    eyesMarkup = `
      <circle cx="60" cy="68" r="14" class="robot-eye" />
      <circle cx="116" cy="68" r="14" class="robot-eye" />
      <circle cx="60" cy="68" r="3" class="robot-pupil" />
      <circle cx="116" cy="68" r="3" class="robot-pupil" />
    `;
    mouthMarkup = `<ellipse cx="88" cy="103" rx="12" ry="10" class="robot-mouth-open" />`;
  }

  return `
    <div class="opponent opponent--${reaction}" aria-hidden="true">
      <svg viewBox="0 0 176 142" width="176" height="142" role="presentation">
        <path d="M88 4v16" class="antenna" />
        <circle cx="88" cy="8" r="5" class="antenna-light" />
        <rect x="14" y="18" width="148" height="112" rx="38" class="robot-head" />
        <rect x="2" y="54" width="13" height="42" rx="6.5" class="robot-ear" />
        <rect x="161" y="54" width="13" height="42" rx="6.5" class="robot-ear" />
        ${eyesMarkup}
        ${mouthMarkup}
        ${extraMarkup}
        <circle cx="31" cy="94" r="4" class="robot-bolt" />
        <circle cx="145" cy="94" r="4" class="robot-bolt" />
      </svg>
    </div>
  `;
}
