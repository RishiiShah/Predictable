function svgWrap(paths: string, size = 20): string {
  return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export const ICONS = {
  envelope: svgWrap(
    `<rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />`,
  ),
  bolt: svgWrap(`<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />`),
  orbit: svgWrap(
    `<circle cx="12" cy="12" r="4" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)" />`,
  ),
  keyhole: svgWrap(
    `<circle cx="12" cy="10" r="3" /><path d="M10.5 12.6 9.5 18h5l-1-5.4" /><rect x="4" y="3" width="16" height="18" rx="3" />`,
  ),
  calendar: svgWrap(
    `<rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" />`,
  ),
  rock: svgWrap(
    `<path d="M7 18c-2.5 0-4-1.8-4-4.5 0-2.4 1.5-4.8 3.6-6.2l3.8-2.3c2-.9 4.6-.4 6.2 1.2l2.5 2.6c1.3 1.4 1.5 3.6.5 5.3-.9 1.6-2.6 2.9-4.6 3.4L7 18z" />`,
    24,
  ),
  paper: svgWrap(
    `<path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h6M9 16h6" />`,
    24,
  ),
  scissors: svgWrap(
    `<circle cx="6.5" cy="17.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" /><path d="M8.5 15.5 19 4M15.5 15.5 5 4" />`,
    24,
  ),
  onePip: svgWrap(
    `<rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="12" cy="12" r="1.5" fill="currentColor" />`,
    24,
  ),
  twoPips: svgWrap(
    `<rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1.5" fill="currentColor" /><circle cx="15" cy="15" r="1.5" fill="currentColor" />`,
    24,
  ),
  book: svgWrap(
    `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" />`,
  ),
} as const;
