import type { MachineReaction } from "../game/types";

/*
 * The opponent: a floating screen panel on an isometric plane, with an
 * antenna light. Same projection as the iso-glow figures.
 * Colours come from CSS classes (.iso-*) so the theme stays in style.css.
 */

const C = Math.cos(Math.PI / 6);
const S = Math.sin(Math.PI / 6);
const P = (x: number, y: number, z: number): [number, number] => [
  (x - y) * C,
  (x + y) * S - z,
];

// Matrix that maps local (u, v) units onto a 3D plane through origin o.
function plane(o: number[], u: number[], v: number[]): string {
  const p0 = P(o[0]!, o[1]!, o[2]!);
  const pu = P(o[0]! + u[0]!, o[1]! + u[1]!, o[2]! + u[2]!);
  const pv = P(o[0]! + v[0]!, o[1]! + v[1]!, o[2]! + v[2]!);
  return `matrix(${pu[0] - p0[0]} ${pu[1] - p0[1]} ${pv[0] - p0[0]} ${pv[1] - p0[1]} ${p0[0]} ${p0[1]})`;
}

// Panel: 100 wide, 72 tall, on the front plane (y = 100), top edge at z = 76.
const PANEL = plane([0, 100, 106], [1, 0, 0], [0, 0, -1]);
// Screen: 80 x 52, inset 10 units.
const SCREEN = plane([10, 100, 96], [1, 0, 0], [0, 0, -1]);

const ANT_BASE = P(50, 100, 106);
const ANT_TOP = P(50, 100, 130);

function screenFace(reaction: MachineReaction): string {
  switch (reaction) {
    case "smug":
      return `
        <path class="iso-mouth" d="M18 20h12M50 20h12" />
        <path class="iso-mouth" d="M22 36q16 10 32-2" />`;
    case "nervous":
      return `
        <ellipse class="iso-eye" cx="24" cy="20" rx="5" ry="6" />
        <ellipse class="iso-eye" cx="56" cy="20" rx="5" ry="6" />
        <path class="iso-mouth" d="M22 38q4-4 8 0t8 0t8 0t8 0" />
        <circle class="iso-sweat" cx="72" cy="10" r="3" />`;
    case "stunned":
      return `
        <circle class="iso-eye" cx="24" cy="20" r="8" />
        <circle class="iso-eye" cx="56" cy="20" r="8" />
        <ellipse class="iso-mouth-open" cx="40" cy="40" rx="6" ry="5" />`;
    default:
      return `
        <circle class="iso-eye" cx="24" cy="20" r="5" />
        <circle class="iso-eye" cx="56" cy="20" r="5" />
        <path class="iso-mouth" d="M26 36q14 9 28 0" />`;
  }
}

export function renderOpponentSvg(reaction: MachineReaction): string {
  const [ax, ay] = ANT_BASE;
  const [tx, ty] = ANT_TOP;
  return `
    <div class="opponent opponent--${reaction}" aria-hidden="true">
      <svg viewBox="-100 -65 110 190" width="220" height="380" role="presentation">
        <line class="iso-stalk" x1="${ax}" y1="${ay}" x2="${tx}" y2="${ty}" />
        <circle class="iso-light" cx="${tx}" cy="${ty}" r="6" />
        <rect class="iso-front" width="100" height="72" rx="14" transform="${PANEL}" />
        <rect class="iso-screen" width="80" height="52" rx="8" transform="${SCREEN}" />
        <g transform="${SCREEN}">${screenFace(reaction)}</g>
      </svg>
    </div>
  `;
}
