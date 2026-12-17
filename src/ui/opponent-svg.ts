import type { MachineReaction } from "../game/types";

/*
 * The opponent: a small isometric machine with a lit screen.
 * Same projection as the iso-glow figures. Faces are drawn with
 * matrix transforms on rects, so they sit on the true 3D planes.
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

// Body: 100 x 100 x 80. Visible faces: top, front (y = 100), side (x = 100).
const TOP = plane([0, 0, 80], [1, 0, 0], [0, 1, 0]);
const FRONT = plane([0, 100, 80], [1, 0, 0], [0, 0, -1]);
const SIDE = plane([100, 0, 80], [0, 1, 0], [0, 0, -1]);
// Screen: 72 x 48 units on the front face.
const SCREEN = plane([14, 100, 78], [1, 0, 0], [0, 0, -1]);

const ANT_BASE = P(50, 50, 80);
const ANT_TOP = P(50, 50, 112);

function screenFace(reaction: MachineReaction): string {
  switch (reaction) {
    case "smug":
      return `
        <path class="iso-mouth" d="M18 20h12M42 20h12" />
        <path class="iso-mouth" d="M20 34q16 10 32-2" />`;
    case "nervous":
      return `
        <ellipse class="iso-eye" cx="24" cy="20" rx="5" ry="6" />
        <ellipse class="iso-eye" cx="48" cy="20" rx="5" ry="6" />
        <path class="iso-mouth" d="M22 36q4-4 8 0t8 0t8 0t8 0" />
        <circle class="iso-sweat" cx="62" cy="10" r="3" />`;
    case "stunned":
      return `
        <circle class="iso-eye" cx="24" cy="20" r="8" />
        <circle class="iso-eye" cx="48" cy="20" r="8" />
        <ellipse class="iso-mouth-open" cx="36" cy="38" rx="6" ry="5" />`;
    default:
      return `
        <circle class="iso-eye" cx="24" cy="20" r="5" />
        <circle class="iso-eye" cx="48" cy="20" r="5" />
        <path class="iso-mouth" d="M24 34q12 9 24 0" />`;
  }
}

export function renderOpponentSvg(reaction: MachineReaction): string {
  const [ax, ay] = ANT_BASE;
  const [tx, ty] = ANT_TOP;
  return `
    <div class="opponent opponent--${reaction}" aria-hidden="true">
      <svg viewBox="-95 -122 190 226" width="190" height="226" role="presentation">
        <rect class="iso-side" width="100" height="80" transform="${SIDE}" />
        <rect class="iso-front" width="100" height="80" transform="${FRONT}" />
        <rect class="iso-top" width="100" height="100" transform="${TOP}" />
        <rect class="iso-screen" width="72" height="48" rx="4" transform="${SCREEN}" />
        <g transform="${SCREEN}">${screenFace(reaction)}</g>
        <line class="iso-stalk" x1="${ax}" y1="${ay}" x2="${tx}" y2="${ty}" />
        <circle class="iso-light" cx="${tx}" cy="${ty}" r="5" />
      </svg>
    </div>
  `;
}
