import { css } from 'lit';

/**
 * Farben und Maße stehen nur hier. Reihenfolge: eigene Variable (--klangzone-…), HA-Theme, Vorlagefarbe.
 * Die Schwellen der Container Queries beziehen sich auf die Kartenbreite.
 */
export const styles = css`
  :host {
    --_surface: var(
      --klangzone-surface,
      var(--ha-card-background, var(--card-background-color, #16161a))
    );
    --_raised: var(--klangzone-raised, var(--secondary-background-color, #1f1f24));
    --_border: var(--klangzone-border, var(--divider-color, #2e2e36));
    --_text: var(--klangzone-text, var(--primary-text-color, #ffffff));
    --_muted: var(--klangzone-text-muted, var(--secondary-text-color, #9494a0));
    --_accent: var(--klangzone-accent, var(--primary-color, #e2c07d));
    --_glow: var(--klangzone-glow-opacity, 0.42);
    --_radius: var(--klangzone-radius, 16px);
    display: block;
    height: 100%;
  }

  * {
    box-sizing: border-box;
  }

  ha-card {
    display: block;
    height: 100%;
    overflow: hidden;
    color: var(--_text);
    background: var(--_surface);
    container: klangzone / inline-size;
  }

  h2,
  h3,
  p,
  ul {
    margin: 0;
    padding: 0;
  }

  h2,
  h3 {
    font-family: var(--ha-font-family-heading, inherit);
    overflow-wrap: anywhere;
  }

  button {
    min-height: 44px;
    font: inherit;
    color: inherit;
    text-align: start;
    background: none;
    border: 1px solid transparent;
    border-radius: var(--_radius);
    cursor: pointer;
  }

  button:focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: 2px;
  }

  .icon {
    display: block;
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .muted {
    color: var(--_muted);
  }

  .pill {
    display: inline-block;
    padding: 4px 10px;
    font-size: 12px;
    background: var(--_raised);
    border: 1px solid var(--_border);
    border-radius: 999px;
  }

  .message {
    padding: 24px;
  }

  .layout {
    display: flex;
    flex-direction: column;
    min-height: 100%;
  }

  /* Raumliste */

  .sidebar {
    border-bottom: 1px solid var(--_border);
  }

  .list-head {
    display: none;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 20px 20px 12px;
  }

  .list-head h2 {
    font-size: 13px;
    font-weight: 600;
    color: var(--_muted);
  }

  .toggle {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 16px;
    font-weight: 600;
    border-radius: 0;
  }

  .toggle:focus-visible {
    outline-offset: -2px;
  }

  .toggle .label {
    flex: 1;
  }

  .toggle .icon {
    transition: transform 0.2s;
  }

  .toggle[aria-expanded='true'] .icon {
    transform: rotate(180deg);
  }

  .list {
    display: none;
  }

  .list.open {
    display: block;
  }

  .rooms {
    display: grid;
    gap: 8px;
    padding: 0 12px 16px;
    list-style: none;
  }

  .rooms li {
    min-width: 0;
  }

  .room {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 12px;
  }

  .room:hover {
    border-color: var(--_border);
  }

  .room[aria-current='true'] {
    background: var(--_raised);
    border-color: var(--_accent);
  }

  .thumb {
    flex: none;
    width: 48px;
    height: 48px;
    overflow: hidden;
    border-radius: 12px;
  }

  .room-text {
    flex: 1;
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .room-name {
    font-size: 14px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .line {
    overflow: hidden;
    font-size: 12px;
    color: var(--_muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .line:empty {
    display: none;
  }

  /* Auf der hervorgehobenen Fläche wäre der Nebentext heller Themes zu blass (unter 4,5 : 1). */
  .room[aria-current='true'] .line {
    color: color-mix(in srgb, var(--_muted), var(--_text) 50%);
  }

  .bars {
    display: flex;
    flex: none;
    gap: 3px;
    align-items: flex-end;
    width: 15px;
    height: 16px;
    color: var(--_muted);
  }

  .bars i {
    width: 3px;
    height: 22%;
    background: currentColor;
    border-radius: 2px;
  }

  .bars.playing {
    color: var(--_accent);
  }

  .bars.playing i {
    height: 100%;
    transform-origin: bottom;
    animation: bounce 0.8s ease-in-out infinite alternate;
  }

  .bars.playing i:nth-child(2) {
    animation-duration: 0.65s;
    animation-delay: -0.4s;
  }

  .bars.playing i:nth-child(3) {
    animation-duration: 0.9s;
    animation-delay: -0.7s;
  }

  @keyframes bounce {
    from {
      transform: scaleY(0.25);
    }
    to {
      transform: scaleY(1);
    }
  }

  /* Wiedergabe */

  .player {
    flex: 1;
    min-width: 0;
    padding: 20px;
    overflow: hidden;
  }

  .player-head {
    position: relative;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: center;
  }

  .player-head h2 {
    font-size: 22px;
    line-height: 1.25;
  }

  .player-head p {
    flex-basis: 100%;
    font-size: 14px;
  }

  .now {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
    justify-items: center;
    padding: 28px 0 12px;
  }

  .art {
    position: relative;
    width: 100%;
    max-width: 360px;
  }

  .cover {
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    border: 1px solid var(--_border);
    border-radius: calc(var(--_radius) * 2);
    box-shadow: 0 24px 48px rgb(0 0 0 / 35%);
  }

  .glow {
    position: absolute;
    inset: -12%;
    overflow: hidden;
    border-radius: 50%;
    opacity: var(--_glow);
    filter: blur(55px);
  }

  img,
  .no-cover {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .no-cover {
    display: grid;
    place-items: center;
    color: var(--_muted);
    background: var(--_raised);
  }

  .glow .no-cover {
    color: transparent;
    background: var(--_accent);
  }

  .cover .icon {
    width: 30%;
    height: 30%;
    stroke-width: 1;
  }

  .track {
    position: relative;
    display: grid;
    gap: 6px;
    justify-items: center;
    min-width: 0;
    text-align: center;
  }

  .track h3 {
    font-size: 26px;
    line-height: 1.2;
  }

  .track .artist {
    font-size: 17px;
  }

  @container klangzone (min-width: 720px) {
    .layout {
      flex-direction: row;
    }

    .sidebar {
      flex: none;
      width: 300px;
      border-inline-end: 1px solid var(--_border);
      border-bottom: 0;
    }

    .toggle {
      display: none;
    }

    .list-head {
      display: flex;
    }

    .list {
      display: block;
    }

    .player {
      padding: 24px 32px;
    }
  }

  @container klangzone (min-width: 1080px) {
    .sidebar {
      width: 340px;
    }

    .now {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      gap: 48px;
      align-items: center;
    }

    .track {
      justify-self: start;
      justify-items: start;
      text-align: start;
    }

    .track h3 {
      font-size: 36px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bars.playing i,
    .toggle .icon {
      transition: none;
      animation: none;
    }
  }
`;
