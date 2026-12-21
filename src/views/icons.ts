import { html, svg, type SVGTemplateResult, type TemplateResult } from 'lit';

/** Eigene Symbole, damit die Karte ohne nachgeladene Icons auskommt. */
const icon = (content: SVGTemplateResult, filled = false): TemplateResult =>
  html`<svg class=${filled ? 'icon filled' : 'icon'} viewBox="0 0 24 24" aria-hidden="true">
    ${content}
  </svg>`;

export const musicIcon = icon(
  svg`<path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" />`,
);
export const chevronIcon = icon(svg`<path d="m6 9 6 6 6-6" />`);
export const playIcon = icon(svg`<path d="M8 5.5v13l10.5-6.5z" />`, true);
export const pauseIcon = icon(svg`<path d="M7 5.5h3v13H7zM14 5.5h3v13h-3z" />`, true);
export const previousIcon = icon(svg`<path d="M18 6.5v11L9.5 12zM6 6.5h1v11H6z" />`, true);
export const nextIcon = icon(svg`<path d="M6 6.5v11l8.5-5.5zM17 6.5h1v11h-1z" />`, true);
export const shuffleIcon = icon(
  svg`<path d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.3 4-3M13 9.7C14 8.2 15.4 7 17.5 7H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" />`,
);
const repeatArrows = svg`<path d="m17 3 3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4" />`;
export const repeatIcon = icon(repeatArrows);
export const repeatOneIcon = icon(svg`${repeatArrows}<path d="m11 11 1.3-1v4.5" />`);
const speaker = svg`<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />`;
export const volumeIcon = icon(
  svg`${speaker}<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />`,
);
export const mutedIcon = icon(svg`${speaker}<path d="m16 9.5 5 5M21 9.5l-5 5" />`);
export const groupIcon = icon(
  svg`<rect x="3" y="4" width="8" height="16" rx="2" /><circle cx="7" cy="14.5" r="2" /><path d="M7 8v.1M15 8.5v7M18 6v12M21 9.5v5" />`,
);
export const closeIcon = icon(svg`<path d="m6 6 12 12M18 6 6 18" />`);
export const alertIcon = icon(svg`<circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16v.1" />`);
export const soundIcon = icon(
  svg`<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" />`,
);
export const moonIcon = icon(svg`<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />`);
export const speakerIcon = icon(
  svg`<rect x="6" y="3" width="12" height="18" rx="2.5" /><circle cx="12" cy="14" r="3" /><path d="M12 7.5v.1" />`,
);
export const pencilIcon = icon(
  svg`<path d="m4 20 .8-4L16 4.8a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8 19.2zM14 7l3 3" />`,
);
export const dragIcon = icon(svg`<path d="M5 9.5h14M5 14.5h14" />`);
export const expandIcon = icon(svg`<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" />`);
export const moreIcon = icon(
  svg`<circle cx="5.5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18.5" cy="12" r="1.4" />`,
  true,
);
export const hourglassIcon = icon(
  svg`<path d="M7 4h10M7 20h10M8 4c0 5 8 6 8 11v5M16 4c0 5-8 6-8 11v5" />`,
);
