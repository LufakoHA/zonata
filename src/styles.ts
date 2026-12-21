import { css } from 'lit';

/**
 * Farben und Maße stehen nur hier. Reihenfolge: eigene Variable (--zonata-…), HA-Theme, Vorlagefarbe.
 * Die Schwellen der Container Queries beziehen sich auf die Kartenbreite.
 */
export const styles = css`
  :host {
    --_surface: var(
      --zonata-surface,
      var(--ha-card-background, var(--card-background-color, #16161a))
    );
    --_raised: var(--zonata-raised, var(--secondary-background-color, #1f1f24));
    --_border: var(--zonata-border, var(--divider-color, #2e2e36));
    --_text: var(--zonata-text, var(--primary-text-color, #ffffff));
    /* Nebentext der Themes ist auf Flächen und Schein oft zu blass (unter 4,5 : 1), darum kräftiger. */
    --_muted: var(
      --zonata-text-muted,
      color-mix(in srgb, var(--secondary-text-color, #9494a0) 65%, var(--_text))
    );
    --_accent: var(--zonata-accent, var(--primary-color, #e2c07d));
    /* Deckend, auch wenn das Theme durchscheinende Flächen nutzt. */
    --_solid: var(--primary-background-color, #0d0d0f);
    --_error: var(--error-color, #ff7a6b);
    --_glow: var(--zonata-glow-opacity, 0.42);
    --_radius: var(--zonata-radius, 16px);
    /* Höhe des Raumlisten-Knopfs auf schmalen Karten, Breite der Randausblendung beim Scrollen. */
    --_toggle-height: 56px;
    --_fade: var(--zonata-scroll-fade, 48px);
    display: block;
    height: 100%;
  }

  /* Helle Themes: Die Akzentfarbe ist auf Weiß oft zu blass für Balken und Regler (unter 3 : 1). */
  ha-card.light {
    --_accent: var(
      --zonata-accent,
      color-mix(in srgb, var(--primary-color, #e2c07d) 75%, var(--_text))
    );
  }

  * {
    box-sizing: border-box;
  }

  .width-probe {
    height: 0;
  }

  ha-card {
    display: flex;
    flex-direction: column;
    height: 100%;
    /* "hidden" würde verhindern, dass die Meldung beim Scrollen sichtbar bleibt. */
    overflow: clip;
    color: var(--_text);
    background: var(--_surface);
    container: zonata / inline-size;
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

  button:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .secondary {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    padding: 8px 16px;
    font-size: 14px;
    font-weight: 500;
    background: var(--_raised);
    border-color: var(--_border);
  }

  .secondary:hover:enabled {
    border-color: var(--_muted);
  }

  .secondary .icon {
    width: 20px;
    height: 20px;
  }

  /* Das Fenster hat beim Öffnen den Fokus, mit Tab geht es zum ersten Knopf weiter. */
  dialog {
    outline: none;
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

  .icon.filled {
    fill: currentColor;
    stroke-width: 1;
  }

  .muted {
    color: var(--_muted);
  }

  /*
   * Lauftext (views/marquee.ts): Was nicht passt, läuft einmal durch, macht am Anfang Pause und
   * beginnt von vorn. Der Text hinter dem Ende ist eine Kopie nur fürs Auge.
   */
  .marquee {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Ohne Lauftext darf der Name in der Liste umbrechen und der Titel zwei Zeilen füllen. */
  .room-name .marquee:not([data-on]),
  .track h3:not([data-single]) .marquee {
    display: inline;
    overflow: visible;
    white-space: normal;
  }

  .marquee[data-run] {
    text-align: start;
    text-overflow: clip;
    mask-image: linear-gradient(to right, #000 calc(100% - 16px), transparent);
  }

  .marquee[data-run] > span {
    position: relative;
    display: inline-block;
    animation: marquee var(--_time) linear infinite;
  }

  .marquee[data-run] > span::after {
    position: absolute;
    left: 100%;
    padding-inline-start: 48px;
    content: attr(data-text);
    content: attr(data-text) / '';
  }

  /* Die Kopie hat nur eine Farbe, sonst spränge sie am Ende des Durchlaufs. */
  .marquee[data-run] .muted {
    color: inherit;
  }

  @media (hover: hover) {
    .marquee[data-run]:hover > span {
      animation-play-state: paused;
    }
  }

  @keyframes marquee {
    0%,
    20% {
      transform: none;
    }
    100% {
      transform: translateX(var(--_shift));
    }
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
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
  }

  /* Scrollen ohne Balken; der Rand blendet aus, wenn es weitergeht (scroll-fade.ts). */

  .scroller::-webkit-scrollbar {
    display: none;
  }

  .scroller {
    --_top: 0px;
    --_bottom: 0px;
    overflow: hidden auto;
    scrollbar-width: none;
    mask-image: linear-gradient(
      to bottom,
      transparent,
      #000 var(--_top),
      #000 calc(100% - var(--_bottom)),
      transparent
    );
  }

  .scroller[data-fade-top] {
    --_top: var(--_fade);
  }

  .scroller[data-fade-bottom] {
    --_bottom: var(--_fade);
  }

  /* Raumliste */

  .sidebar {
    flex: none;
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
    height: var(--_toggle-height);
    padding: 0 16px;
    font-weight: 600;
    border-radius: 0;
  }

  .toggle:focus-visible {
    outline-offset: -2px;
  }

  .toggle .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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

  /* Schmal liegt die offene Liste über der Wiedergabe, damit die Karte ihre Höhe behält. */
  .list.open {
    position: absolute;
    inset: calc(var(--_toggle-height) + 1px) 0 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    padding-top: 12px;
    background: linear-gradient(var(--_surface), var(--_surface)), var(--_solid);
  }

  /* Der Knopf darunter folgt direkt; nur eine zu lange Liste schrumpft und scrollt. */
  .rooms {
    display: grid;
    flex: 0 1 auto;
    align-content: start;
    gap: 8px;
    min-height: 0;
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
    grid-template-columns: minmax(0, 1fr);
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

  .list-foot {
    flex: none;
    padding: 0 12px 16px;
  }

  .list-foot .secondary {
    width: 100%;
  }

  /* Wiedergabe */

  .player {
    --_pad-x: 20px;
    --_pad-y: 16px;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    padding: var(--_pad-y) var(--_pad-x);
    overflow: hidden;
    container: player / inline-size;
  }

  .player-head,
  .tabs {
    flex: none;
  }

  .tabs {
    align-self: flex-start;
  }

  /* Die Wiedergabe bestimmt die Höhe; die Favoriten liegen als Ebene darüber und scrollen. */
  .panel {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    margin: 0 calc(-1 * var(--_pad-x)) calc(-1 * var(--_pad-y));
  }

  /* Oben immer weich: Der Schein hinter dem Cover endet sonst mit einer Kante unter den Reitern. */
  .view {
    --_top: 20px;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 0 var(--_pad-x);
  }

  .view.hidden {
    visibility: hidden;
  }

  .layer {
    position: absolute;
    inset: 0;
    padding: 0 var(--_pad-x) var(--_pad-y);
  }

  .player-head {
    position: relative;
    z-index: 1;
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .player-head h2 {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    font-size: 22px;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .head-text {
    display: flex;
    flex: 1 1 auto;
    flex-wrap: wrap;
    gap: 2px 10px;
    align-items: center;
    min-width: 0;
  }

  .head-text .pill {
    flex: none;
    padding: 2px 8px;
  }

  .head-text p {
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .head-actions {
    display: flex;
    flex: none;
    gap: 4px;
  }

  .head-actions .secondary {
    padding: 0;
  }

  /*
   * Die Wiedergabe schrumpft bei begrenzter Höhe zuerst beim Cover (bis 96 px). Reicht das nicht,
   * setzt fit.ts "data-tight".
   */
  .now {
    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    gap: 16px;
    align-items: center;
    min-height: 0;
    padding: 20px 0 16px;
    margin-block: auto;
  }

  .now > * {
    flex: none;
  }

  .art {
    position: relative;
    flex: 0 1 min(360px, 100cqi - 2 * var(--_pad-x));
    min-height: 96px;
    aspect-ratio: 1;
    max-width: 100%;
  }

  .cover {
    position: relative;
    height: 100%;
    overflow: hidden;
    border: 1px solid var(--_border);
    border-radius: calc(var(--_radius) * 1.5);
    box-shadow: 0 16px 32px rgb(0 0 0 / 35%);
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

  .cover .icon {
    width: 30%;
    height: 30%;
    stroke-width: 1;
  }

  .track {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    justify-items: center;
    width: 100%;
    min-width: 0;
    text-align: center;
  }

  .track h3 {
    display: -webkit-box;
    max-width: 100%;
    overflow: hidden;
    font-size: 24px;
    line-height: 1.2;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .track h3[data-single] {
    display: block;
  }

  .byline {
    max-width: 100%;
    overflow: hidden;
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .deck {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    justify-items: center;
    width: 100%;
    min-width: 0;
  }

  /* So weit von den Knöpfen weg wie der Balken darüber (check:layout prüft das). */
  .deck > .volume {
    margin-top: 22px;
  }

  .progress,
  .transport {
    width: 100%;
    max-width: 560px;
  }

  .times {
    display: flex;
    justify-content: space-between;
    margin-top: -12px;
    font-size: 12px;
    line-height: 16px;
    font-variant-numeric: tabular-nums;
    color: var(--_muted);
  }

  .live {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .slider {
    display: block;
    width: 100%;
    height: 44px;
    margin: 0;
    appearance: none;
    background: none;
    border-radius: 8px;
    cursor: pointer;
  }

  .slider:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .slider::-webkit-slider-runnable-track {
    height: 6px;
    background: linear-gradient(
      to right,
      var(--_accent) var(--_fill),
      color-mix(in srgb, var(--_muted) 45%, transparent) var(--_fill)
    );
    border-radius: 3px;
  }

  .slider::-moz-range-track {
    height: 6px;
    background: color-mix(in srgb, var(--_muted) 45%, transparent);
    border-radius: 3px;
  }

  .slider::-moz-range-progress {
    height: 6px;
    background: var(--_accent);
    border-radius: 3px;
  }

  .slider::-webkit-slider-thumb {
    width: 18px;
    height: 18px;
    margin-top: -6px;
    appearance: none;
    background: var(--_text);
    border: 0;
    border-radius: 50%;
  }

  .slider::-moz-range-thumb {
    width: 18px;
    height: 18px;
    background: var(--_text);
    border: 0;
    border-radius: 50%;
  }

  /* Der Rahmen um das ganze Feld ginge durch die Beschriftung. */
  .slider:focus-visible {
    outline: none;
  }

  .slider:focus-visible::-webkit-slider-thumb {
    outline: 2px solid var(--_accent);
    outline-offset: 3px;
  }

  .slider:focus-visible::-moz-range-thumb {
    outline: 2px solid var(--_accent);
    outline-offset: 3px;
  }

  .transport {
    display: flex;
    gap: clamp(4px, 3cqi, 20px);
    align-items: center;
    justify-content: center;
  }

  .round {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border-radius: 50%;
  }

  .round:hover:enabled {
    background: color-mix(in srgb, var(--_text) 10%, transparent);
  }

  .round.step .icon {
    width: 30px;
    height: 30px;
  }

  .round.mode {
    color: var(--_muted);
  }

  .round.mode[aria-pressed='true'],
  .round.mode.on {
    color: var(--_accent);
  }

  /* Der Punkt zeigt „an“ auch ohne Farbe. */
  .round.mode[aria-pressed='true']::after,
  .round.mode.on::after {
    position: absolute;
    bottom: 4px;
    width: 5px;
    height: 5px;
    content: '';
    background: currentColor;
    border-radius: 50%;
  }

  .round.play {
    width: 60px;
    height: 60px;
    color: var(--_solid);
    background: var(--_text);
  }

  .round.play:hover:enabled {
    background: color-mix(in srgb, var(--_text) 88%, var(--_solid));
  }

  .round.play .icon {
    width: 34px;
    height: 34px;
  }

  /* Lautstärke */

  .volume {
    width: 100%;
    max-width: 560px;
    padding: 8px 6px 4px 4px;
    text-align: start;
    background: color-mix(in srgb, var(--_raised) 85%, transparent);
    border: 1px solid var(--_border);
    border-radius: var(--_radius);
  }

  /* Ohne Pfeil am Ende braucht der Regler selbst Abstand zum Rahmen. */
  .volume.single {
    padding-inline-end: 16px;
  }

  /* Mittlere und Mini-Ansicht: ohne Rahmen. */
  .volume.compact-volume {
    flex: 1;
    min-width: 0;
    max-width: none;
    padding: 0;
    background: none;
    border: 0;
  }

  .volume-row {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .volume-main {
    flex: 1;
    min-width: 0;
  }

  .volume-head {
    display: flex;
    gap: 6px;
    justify-content: space-between;
    margin-bottom: -8px;
    font-size: 13px;
  }

  .volume-name {
    overflow: hidden;
    color: color-mix(in srgb, var(--_muted), var(--_text) 50%);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .volume-value {
    flex: none;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .round.mute.on {
    color: var(--_error);
  }

  .volumes-button {
    color: var(--_muted);
  }

  .volumes-button .icon {
    transition: transform 0.2s;
  }

  .volumes-button[aria-expanded='true'] {
    color: var(--_text);
  }

  .volumes-button[aria-expanded='true'] .icon {
    transform: rotate(180deg);
  }

  /* Lage und Größe setzt controllers/popover.ts. */
  .volume-popover,
  .menu-popover,
  .rooms-popover {
    position: fixed;
    inset: auto;
    z-index: 4;
    padding: 12px 16px 8px 8px;
    margin: 0;
    color: var(--_text);
    text-align: start;
    background: linear-gradient(var(--_raised), var(--_raised)), var(--_solid);
    border: 1px solid var(--_border);
    border-radius: var(--_radius);
    outline: none;
    box-shadow: 0 12px 32px rgb(0 0 0 / 45%);
    mask-image: none;
    overscroll-behavior: contain;
    /*
     * Nur zum Messen für controllers/popover.ts: verdeckt oben (Kopfzeile von Home Assistant und
     * sicherer Rand), unten, und links der sichere Rand oben allein. Das Popover scrollt nie selbst in Sicht.
     */
    scroll-margin: calc(var(--header-height, 0px) + env(safe-area-inset-top, 0px)) 0
      env(safe-area-inset-bottom, 0px) env(safe-area-inset-top, 0px);
  }

  .menu-popover {
    padding: 6px;
  }

  .menu-item {
    display: flex;
    gap: 14px;
    align-items: center;
    width: 100%;
    padding: 8px 12px;
    font-size: 14px;
    font-weight: 500;
  }

  .menu-item:hover {
    background: color-mix(in srgb, var(--_text) 10%, transparent);
  }

  /* Erscheint erst, wenn die Symbole der Kopfzeile keinen Platz haben. */
  .more-button {
    display: none;
  }

  .volume-popover:focus-visible,
  .menu-popover:focus-visible,
  .rooms-popover:focus-visible {
    border-color: var(--_accent);
  }

  /* Ohne Popover-Funktion im Browser stehen die Regler unter dem Gruppenregler. */
  @supports not selector(:popover-open) {
    .volume-popover,
    .menu-popover,
    .rooms-popover {
      position: static;
      width: auto !important;
      max-height: none !important;
    }
  }

  .room-volumes {
    list-style: none;
  }

  /* Fenster */

  dialog {
    width: min(512px, 100vw - 24px);
    max-width: none;
    max-height: 88vh;
    padding: 0;
    overflow: hidden;
    color: var(--_text);
    background: var(--_solid);
    border: 1px solid var(--_border);
    border-radius: calc(var(--_radius) * 1.5);
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 65%);
  }

  .dialog-box {
    display: flex;
    flex-direction: column;
    max-height: calc(88vh - 2px);
  }

  .dialog-foot .toast-area {
    position: static;
    flex: 1;
    justify-items: start;
    height: auto;
    margin: 0;
  }

  .dialog-foot .toast {
    margin: 0;
    border-radius: var(--_radius);
  }

  .dialog-head {
    display: flex;
    flex: none;
    gap: 12px;
    justify-content: space-between;
    padding: 16px 12px 12px 20px;
  }

  .dialog-head h2 {
    font-size: 18px;
  }

  .dialog-head p {
    margin-top: 4px;
    font-size: 13px;
  }

  .dialog-actions {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 8px;
    padding: 0 20px 12px;
    border-bottom: 1px solid var(--_border);
  }

  .dialog-foot {
    display: flex;
    flex: none;
    gap: 12px;
    align-items: center;
    justify-content: flex-end;
    min-height: 69px;
    padding: 12px 20px;
    border-top: 1px solid var(--_border);
  }

  .primary {
    padding: 8px 24px;
    font-size: 14px;
    font-weight: 600;
    color: var(--_solid);
    background: var(--_text);
  }

  .candidates {
    display: grid;
    flex: 1;
    gap: 10px;
    min-height: 0;
    padding: 16px 20px;
    overflow-y: auto;
    list-style: none;
  }

  .candidate {
    padding: 4px 12px;
    background: var(--_raised);
    border: 1px solid transparent;
    border-radius: var(--_radius);
  }

  .candidate.member {
    border-color: var(--_accent);
  }

  .candidate label {
    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 52px;
    padding-inline-start: 13px;
    cursor: pointer;
  }

  .candidate label:has(input:disabled) {
    cursor: default;
  }

  .candidate .line {
    color: color-mix(in srgb, var(--_muted), var(--_text) 50%);
  }

  .candidate input[type='checkbox'] {
    flex: none;
    width: 22px;
    height: 22px;
    margin: 0;
    appearance: none;
    cursor: inherit;
    border: 2px solid var(--_muted);
    border-radius: 6px;
  }

  .candidate input[type='checkbox']:checked {
    background: var(--_accent);
    border-color: var(--_accent);
  }

  .candidate input[type='checkbox']:checked::after {
    display: block;
    width: 5px;
    height: 10px;
    margin: 1px auto;
    content: '';
    border: solid var(--_solid);
    border-width: 0 2.5px 2.5px 0;
    transform: rotate(45deg);
  }

  .candidate input[type='checkbox']:disabled {
    opacity: 0.5;
  }

  .candidate input[type='checkbox']:focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: 2px;
  }

  /* Meldung */

  .tabs {
    display: inline-flex;
    gap: 4px;
    margin-top: 12px;
    padding: 4px;
    background: var(--_raised);
    border: 1px solid var(--_border);
    border-radius: var(--_radius);
  }

  .tabs [role='tab'] {
    padding: 8px 16px;
    font-size: 14px;
    font-weight: 500;
    color: var(--_muted);
    border-radius: calc(var(--_radius) - 4px);
  }

  .tabs [role='tab']:hover {
    color: var(--_text);
  }

  /* Wie in der Vorlage: der aktive Reiter in Textfarbe, die Schrift in Hintergrundfarbe. */
  .tabs [aria-selected='true'],
  .tabs [aria-selected='true']:hover {
    font-weight: 600;
    color: var(--_solid);
    background: var(--_text);
  }

  /* Gibt bei begrenzter Höhe vor allem anderen nach und wird durch Scrollen erreicht. */
  .quick-favorites {
    flex: 0 1000000 auto;
    min-height: 0;
  }

  .quick-inner {
    padding: 12px 0 var(--_pad-y);
    border-top: 1px solid var(--_border);
  }

  .section-head {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .section-head h3 {
    font-size: 15px;
  }

  .link {
    padding: 8px 4px;
    font-size: 13px;
    color: var(--_muted);
  }

  .link:hover {
    color: var(--_text);
  }

  .favorite-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
    gap: 12px;
    margin: 16px 0 0;
    padding: 0;
    list-style: none;
  }

  /* Kacheln teilen sich die Breite: mindestens --_tile, die Abstände bleiben gleich. */
  .favorite-grid.quick {
    --_tile: 130px;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--_tile)), 1fr));
    margin: 0;
  }

  .favorite {
    display: flex;
    gap: 14px;
    align-items: center;
    width: 100%;
    height: 100%;
    padding: 10px;
    background: var(--_raised);
    border-color: var(--_border);
  }

  .favorite:hover:enabled {
    border-color: var(--_muted);
  }

  .favorite.playing {
    border-color: var(--_accent);
  }

  .favorite.quick {
    flex-direction: column;
    gap: 8px;
    align-items: stretch;
    padding: 8px;
  }

  .favorite-art {
    flex: none;
    width: 64px;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: calc(var(--_radius) * 0.75);
  }

  .favorite.quick .favorite-art {
    width: 100%;
  }

  .favorite-art .no-cover .icon {
    width: 40%;
    height: 40%;
    stroke-width: 1.5;
  }

  .favorite-text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .favorite-text > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .favorite-title {
    font-size: 14px;
    font-weight: 600;
  }

  .favorite-text .muted,
  .favorite-status {
    font-size: 12px;
  }

  .favorite-status {
    font-weight: 600;
  }

  .favorites {
    padding-top: 20px;
  }

  .favorites h3 {
    font-size: 20px;
  }

  .favorites > .muted {
    margin-top: 4px;
    font-size: 14px;
  }

  .favorites-notice {
    display: grid;
    gap: 12px;
    justify-items: start;
    margin-top: 20px;
    padding: 20px;
    border: 1px dashed var(--_border);
    border-radius: var(--_radius);
  }

  .sound {
    display: grid;
    flex: 1;
    gap: 20px;
    min-height: 0;
    padding: 16px 20px;
    overflow-y: auto;
  }

  .sound-room {
    display: grid;
    gap: 14px;
    padding-bottom: 20px;
    border-bottom: 1px solid var(--_border);
  }

  .sound-room:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }

  .sound-room h3 {
    font-size: 15px;
  }

  .eq-number {
    display: grid;
    gap: 6px;
  }

  .eq-switch {
    display: flex;
    gap: 12px;
    align-items: center;
    width: 100%;
    padding: 10px 12px;
    background: var(--_raised);
    border-color: var(--_border);
  }

  .eq-switch:hover:enabled {
    border-color: var(--_muted);
  }

  .eq-switch-text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .eq-switch-text .muted {
    font-size: 12px;
  }

  .eq-switch-state {
    font-size: 13px;
    font-weight: 600;
  }

  .switch-track {
    position: relative;
    flex: none;
    width: 40px;
    height: 24px;
    background: var(--_border);
    border-radius: 12px;
    transition: background 0.15s;
  }

  .switch-track.on {
    background: var(--_accent);
  }

  .switch-knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    background: var(--_text);
    border-radius: 50%;
    transition: transform 0.15s;
  }

  .switch-track.on .switch-knob {
    background: var(--_solid);
    transform: translateX(16px);
  }

  .sleep {
    display: grid;
    flex: 1;
    gap: 16px;
    min-height: 0;
    padding: 16px 20px;
    overflow-y: auto;
  }

  .sleep > .muted {
    font-size: 14px;
  }

  .sleep-options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .sleep-options .secondary {
    width: 100%;
  }

  .sleep-clear {
    justify-self: start;
  }

  .toast-area {
    /* Oben, damit sie keine Knöpfe verdeckt. Höhe 0, damit nichts verrutscht. */
    position: sticky;
    top: calc(var(--header-height, 0px) + 12px);
    z-index: 3;
    display: grid;
    justify-items: center;
    height: 0;
    margin: 0 16px;
    pointer-events: none;
  }

  .toast {
    display: flex;
    gap: 10px;
    align-items: center;
    align-self: start;
    max-width: 100%;
    margin-top: 12px;
    padding: 12px 18px;
    font-size: 14px;
    overflow-wrap: anywhere;
    background: linear-gradient(var(--_raised), var(--_raised)), var(--_solid);
    border: 1px solid var(--_border);
    border-radius: 999px;
    box-shadow: 0 8px 24px rgb(0 0 0 / 35%);
  }

  .toast.error {
    border-color: var(--_error);
    border-radius: var(--_radius);
  }

  .toast .icon {
    flex: none;
    color: var(--_error);
  }

  /* Nur für Bildschirmleser sichtbar. */
  .sr-only,
  .favorite.small .favorite-text {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    white-space: nowrap;
    border: 0;
    clip-path: inset(50%);
  }

  /* Kleine Kacheln nur mit Bild: schmale volle Ansicht und mittlere Ansicht. */

  .favorite-grid.quick.small {
    --_tile: 96px;
    gap: 10px;
  }

  .favorite.small {
    position: relative;
    display: block;
    padding: 0;
    overflow: hidden;
    border-radius: calc(var(--_radius) * 0.75);
  }

  .favorite.small .favorite-art {
    position: relative;
    display: block;
    width: 100%;
    border-radius: 0;
  }

  .favorite-badge {
    position: absolute;
    bottom: 4px;
    left: 4px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    color: var(--_text);
    background: color-mix(in srgb, var(--_solid) 88%, transparent);
    border-radius: 50%;
  }

  .favorite-badge .icon {
    width: 14px;
    height: 14px;
  }

  /* Kachel ohne Bild: Der Name steht in der Kachel statt nur des Notensymbols. */
  .favorite-label {
    display: none;
  }

  .favorite.small:not(.named) .favorite-art:has(> .no-cover) > .favorite-label,
  :host([data-flat]) .favorite.small .favorite-art:has(> .no-cover) > .favorite-label {
    position: absolute;
    inset: 50% 4px auto;
    display: block;
    font-size: 11px;
    font-weight: 600;
    line-height: 14px;
    text-align: center;
    transform: translateY(-50%);
  }

  .favorite.small:not(.named) .favorite-art:has(> .favorite-label) > .no-cover .icon,
  :host([data-flat]) .favorite.small .favorite-art:has(> .favorite-label) > .no-cover .icon {
    display: none;
  }

  /* show_names: eine Zeile unter der Kachel, mit Lauftext oder „…“. */
  .favorite-caption {
    display: block;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    padding: 3px 4px 4px;
    font-size: 11px;
    font-weight: 600;
    line-height: 14px;
    text-align: center;
  }

  :host([data-flat]) .favorite-caption {
    display: none;
  }

  /* Eine wischbare Reihe statt des Rasters, auch für die Räume. */
  .favorite-grid.swipe,
  .chips {
    --_start: 0px;
    --_end: 0px;
    display: flex;
    gap: 10px;
    overflow: auto hidden;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
    scroll-padding-inline: 8px;
    scrollbar-width: none;
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 var(--_start),
      #000 calc(100% - var(--_end)),
      transparent
    );
  }

  .hscroller::-webkit-scrollbar {
    display: none;
  }

  .hscroller[data-fade-start] {
    --_start: 32px;
  }

  .hscroller[data-fade-end] {
    --_end: 32px;
  }

  /* min-width: 0, sonst macht ein langer Name unter der Kachel (show_names) sie breiter. */
  .favorite-grid.swipe > li {
    flex: 0 0 150px;
    min-width: 0;
    scroll-snap-align: start;
  }

  .favorite-grid.swipe.small > li {
    flex-basis: 96px;
  }

  /* Mittlere und Mini-Ansicht */

  .compact {
    --_pad-x: 14px;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 8px var(--_pad-x) 0;
  }

  .compact-head {
    display: flex;
    flex: none;
    gap: 8px;
    align-items: center;
  }

  .compact-title {
    display: flex;
    flex: 1 1 auto;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .compact-title h2 {
    min-width: 0;
    overflow: hidden;
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .compact-title .pill {
    flex: none;
    padding: 2px 8px;
  }

  .icon-actions {
    display: flex;
    flex: none;
  }

  .icon-button {
    width: 44px;
    height: 44px;
  }

  .icon-button .icon {
    width: 22px;
    height: 22px;
  }

  .compact-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    flex: 1 1 auto;
    align-content: start;
    gap: 4px;
    min-height: 0;
    padding: 6px var(--_pad-x) 8px;
    margin: 0 calc(-1 * var(--_pad-x));
  }

  .compact-now {
    display: flex;
    gap: 14px;
    align-items: center;
    min-width: 0;
  }

  .compact-cover {
    --_size: 80px;
    flex: none;
    width: var(--_cover, var(--_size));
    height: var(--_cover, var(--_size));
    padding: 0;
    overflow: hidden;
    border-color: var(--_border);
    border-radius: var(--_radius);
  }

  .mini .compact-cover {
    --_size: 56px;
    border-radius: calc(var(--_radius) * 0.75);
  }

  .compact-cover .icon {
    width: 40%;
    height: 40%;
    stroke-width: 1.5;
  }

  .compact-track {
    display: grid;
    flex: 1 1 auto;
    gap: 2px;
    min-width: 0;
  }

  .compact-track > * {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .compact-track h3 {
    font-size: 17px;
    line-height: 1.25;
    overflow-wrap: normal;
  }

  .compact-track p {
    font-size: 14px;
  }

  .mini .compact-track h3 {
    font-size: 15px;
  }

  .compact .transport {
    max-width: none;
    margin-top: 0;
  }

  .medium .volume {
    margin-top: 8px;
  }

  .compact .round.play {
    width: 52px;
    height: 52px;
  }

  .compact .round.play .icon {
    width: 28px;
    height: 28px;
  }

  .mini .round.play {
    width: 56px;
    height: 56px;
  }

  .progress.inline {
    display: flex;
    gap: 10px;
    align-items: center;
    max-width: none;
    margin-top: 0;
  }

  .progress.inline .slider {
    flex: 1;
    min-width: 0;
  }

  .time {
    flex: none;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--_muted);
  }

  .thin-progress {
    height: 4px;
    margin: 4px 0;
    overflow: hidden;
    background: color-mix(in srgb, var(--_muted) 45%, transparent);
    border-radius: 2px;
  }

  .thin-progress > span {
    display: block;
    height: 100%;
    background: var(--_accent);
  }

  .mini-row {
    display: flex;
    gap: 4px;
    align-items: center;
  }

  .volume-row.inline {
    gap: 4px;
  }

  .volume-row.inline .volume-value {
    min-width: 44px;
    font-size: 13px;
    text-align: end;
  }

  .compact .live {
    margin: 0;
  }

  .medium-favorites .favorite-grid.quick {
    --_tile: 56px;
    gap: 8px;
  }

  .medium-favorites {
    margin-top: 6px;
  }

  /* Zu wenig Höhe (fit.ts): erst ohne Favoriten, dann kleiner. Die Bedienung bleibt sichtbar. */
  [data-fit] .medium-favorites {
    display: none;
  }

  .medium[data-fit='tight'] {
    padding-top: 4px;
  }

  .medium[data-fit='tight'] .compact-body {
    gap: 0;
    padding-block: 0 2px;
  }

  .medium[data-fit='tight'] .compact-cover {
    --_size: 48px;
  }

  .medium[data-fit='tight'] .compact-track .muted {
    display: none;
  }

  .medium[data-fit='tight'] .round.play {
    width: 44px;
    height: 44px;
  }

  .medium[data-fit='tight'] .volume {
    margin-top: 0;
  }

  .compact .favorite-grid.swipe.small > li {
    flex-basis: 64px;
  }

  /* Kopfzeile: Der Name hat Vorrang, aus „2 aktiv“ wird die Zahl oder nichts (fit.ts). */
  [data-head='count'] .pill > span {
    display: none;
  }

  [data-head='count'] .pill::before {
    content: attr(data-count);
  }

  [data-head='name'] .pill {
    display: none;
  }

  /* Die Karte ist höher als ihr Inhalt (fit.ts): Cover größer, der Rest gleichmäßig verteilt. */
  [data-room] .compact-body {
    align-content: space-evenly;
  }

  [data-room='tall'] .compact-now {
    flex-direction: column;
    gap: 12px;
  }

  [data-room='tall'] .compact-track {
    flex: none;
    width: 100%;
    text-align: center;
  }

  /* Mini: Play steht neben dem Titel, unter großem Cover und auf schmalen Karten in der Reihe. */
  .mini-row .round.play,
  .mini[data-room='tall'] .compact-now .round.play {
    display: none;
  }

  .mini[data-room='tall'] .mini-row .round.play {
    display: grid;
    width: 48px;
    height: 48px;
  }

  .mini[data-room='tall'] .mini-row {
    flex-wrap: wrap;
    justify-content: center;
  }

  .mini[data-room='tall'] .volume {
    flex-basis: 100%;
  }

  .mini[data-fit] {
    padding-top: 4px;
  }

  .mini[data-fit] .compact-body {
    gap: 0;
    padding-block: 0 4px;
  }

  .mini[data-fit] .compact-cover {
    --_size: 48px;
  }

  .mini[data-fit] .round.play {
    width: 48px;
    height: 48px;
  }

  /* Mini in zwei Zeilen des Rasters: Name und Menü rücken neben das Cover. */
  @container zonata (min-width: 300px) {
    .mini[data-fit='tight'] {
      position: relative;
    }

    .mini[data-fit='tight'] .compact-head {
      position: absolute;
      top: 6px;
      right: var(--_pad-x);
      left: calc(var(--_pad-x) + 60px);
      align-items: start;
      pointer-events: none;
    }

    .mini[data-fit='tight'] .icon-actions {
      pointer-events: auto;
    }

    .mini[data-fit='tight'] .compact-title {
      margin-inline-end: 48px;
    }

    .mini[data-fit='tight'] .compact-title h2 {
      font-size: 13px;
      line-height: 18px;
    }

    .mini[data-fit='tight'] .pill,
    .mini[data-fit='tight'] .artist,
    .mini[data-fit='tight'] .icon-actions > :not(.more-button, .menu-popover) {
      display: none;
    }

    .mini[data-fit='tight'] .more-button {
      display: grid;
    }

    .mini[data-fit='tight'] .compact-now {
      gap: 12px;
      min-height: 52px;
      padding-inline-end: 48px;
    }

    .mini[data-fit='tight'] .compact-track {
      padding-top: 18px;
    }

    .mini[data-fit='tight'] .mini-row .round {
      height: 44px;
    }
  }

  @container zonata (max-width: 339.98px) {
    .icon-actions > :not(.expand-button, .more-button, .menu-popover),
    .head-actions > :not(.close-expanded, .more-button, .menu-popover) {
      display: none;
    }

    .more-button {
      display: grid;
    }
  }

  @container zonata (max-width: 299.98px) {
    .compact {
      --_pad-x: 8px;
    }

    .icon-actions > .expand-button,
    .compact .volume-value,
    .deck .volume > .volume-row .volume-name {
      display: none;
    }

    .compact-now {
      gap: 10px;
    }

    .transport {
      gap: 0;
    }

    .player .transport .round,
    .compact .transport .round,
    .compact .volume .round {
      width: 44px;
      height: 44px;
    }

    .progress.inline {
      gap: 6px;
    }

    .player {
      --_pad-x: 8px;
    }

    .tabs {
      align-self: stretch;
    }

    .tabs [role='tab'] {
      flex: 1 1 auto;
      padding: 8px 4px;
      font-size: 13px;
      text-align: center;
    }

    .tabs .brand {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    /* Mini: Knöpfe und Lautstärke untereinander. */
    .mini .compact-now .round.play {
      display: none;
    }

    .mini-row {
      flex-wrap: wrap;
      gap: 0;
      justify-content: center;
    }

    .mini .mini-row .round.step {
      width: 44px;
      height: 44px;
    }

    .mini .mini-row .round.play {
      display: grid;
      width: 48px;
      height: 48px;
    }

    .mini .volume.compact-volume {
      flex: 1 0 100%;
    }

    .mini .compact-cover {
      --_size: 48px;
    }

    .mini[data-fit] .volume,
    .mini[data-fit='tight'] .compact-cover,
    .mini[data-fit='tight'] .thin-progress,
    .mini[data-fit='tight'] .artist {
      display: none;
    }

    .mini[data-fit='tight'] .compact-track h3 {
      font-size: 13px;
      line-height: 18px;
      text-align: center;
    }

    .mini[data-fit='tight'] .mini-row .round {
      width: 44px;
      height: 44px;
    }
  }

  /* Für fünf Knöpfe zu je 44 px reicht es nicht mehr: Zufall und Wiederholen entfallen ganz. */
  @container zonata (max-width: 237.98px) {
    .transport .mode {
      display: none;
    }

    .transport {
      gap: 4px;
    }
  }

  /* Drei Spalten im Raster: Name, Cover, Titel und Play. Das Cover öffnet alles Weitere. */
  @container zonata (max-width: 149.98px) {
    .mini {
      --_pad-x: 6px;
      padding-top: 6px;
      text-align: center;
    }

    .mini .compact-head {
      flex-direction: column;
      gap: 0;
      align-items: stretch;
    }

    .mini .compact-title h2 {
      width: 100%;
      font-size: 13px;
      line-height: 18px;
    }

    .mini .compact-now {
      flex-direction: column;
      gap: 4px;
    }

    .mini .compact-track {
      flex: none;
      width: 100%;
    }

    .mini .compact-track h3 {
      font-size: 13px;
      line-height: 18px;
    }

    .mini .compact-body {
      gap: 0;
      padding-block: 4px;
    }

    .mini .pill,
    .mini .icon-actions,
    .mini .artist,
    .mini .thin-progress,
    .mini .round.step,
    .mini .volume.compact-volume {
      display: none;
    }

    .mini .mini-row .round.play {
      width: 44px;
      height: 44px;
    }

    /* Zwei Zeilen: Ohne Cover braucht es das Menü für alles Weitere. */
    .mini[data-fit='tight'] .icon-actions {
      display: grid;
      justify-content: center;
    }

    .mini[data-fit='tight'] .compact-now {
      display: none;
    }

    .mini[data-fit='tight'] .compact-body {
      padding-block: 0;
    }
  }

  /* Begleitkarten: Räume als Leiste oder Liste, Favoriten als Kacheln */

  .companion {
    --_fade: 32px;
    justify-content: center;
  }

  .companion > .message {
    padding: 12px;
    font-size: 14px;
  }

  .companion > .toast-area {
    top: 0;
    margin: 0 6px;
  }

  .companion .toast {
    margin-top: 6px;
    padding: 6px 14px;
    font-size: 13px;
  }

  .companion-head {
    display: flex;
    flex: none;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px 8px;
  }

  .companion-head h2 {
    font-size: 15px;
  }

  .companion > .rooms {
    gap: 4px;
    padding: 4px 8px 8px;
  }

  .companion .room {
    padding: 8px;
  }

  .companion .rooms-actions {
    padding: 8px 12px;
  }

  @container zonata (max-width: 239.98px) {
    .companion .rooms-actions .secondary {
      padding: 4px;
      font-size: 12px;
    }
  }

  .link-hint {
    padding: 4px 16px 8px;
    font-size: 13px;
  }

  /* Zugeklappte Raum-Liste: eine Zeile von 56 px, die Liste öffnet sich als Popover darüber. */
  .rooms-picker {
    display: flex;
    flex: none;
    align-items: center;
    padding: 5px;
  }

  .companion .room-current {
    gap: 10px;
    min-height: 44px;
    padding: 3px 8px 3px 3px;
  }

  .room-current .thumb {
    width: 36px;
    height: 36px;
    border-radius: 9px;
  }

  .room-chevron {
    display: grid;
    flex: none;
    color: var(--_muted);
  }

  .room-current[aria-expanded='true'] .room-chevron .icon {
    transform: rotate(180deg);
  }

  .rooms-popover {
    padding: 6px;
  }

  .companion .rooms-popover > .rooms {
    padding: 0;
  }

  .companion .rooms-popover > .rooms-actions {
    padding: 8px 2px 2px;
    margin-top: 6px;
  }

  .chips {
    display: flex;
    flex: none;
    gap: 8px;
    align-items: center;
    padding: 5px 8px;
    list-style: none;
  }

  .chips > li {
    flex: none;
  }

  .chips > .link-hint {
    max-width: 260px;
    padding: 0;
    font-size: 12px;
  }

  .chip {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 5px 12px 5px 6px;
    background: var(--_raised);
    border-color: var(--_border);
    border-radius: 999px;
    /* Langes Drücken öffnet „Räume gruppieren“, nicht die Textauswahl oder das Menü von iOS. */
    -webkit-touch-callout: none;
    user-select: none;
  }

  .chip[aria-current='true'] {
    border-color: var(--_accent);
    box-shadow: inset 0 0 0 1px var(--_accent);
  }

  .chip:hover {
    border-color: var(--_muted);
  }

  .chip:focus-visible {
    outline-offset: -4px;
  }

  .group-chip {
    justify-content: center;
    width: 44px;
    height: 44px;
    padding: 0;
  }

  .chip-cover {
    width: 32px;
    height: 32px;
    overflow: hidden;
    border-radius: 50%;
  }

  .chip-cover .icon {
    width: 18px;
    height: 18px;
  }

  .chip-name {
    max-width: 150px;
    font-size: 14px;
    font-weight: 600;
  }

  .favorites-card .favorite-grid.quick {
    --_tile: 56px;
    gap: 8px;
  }

  .companion > .favorite-grid {
    flex: 1 1 auto;
    align-content: center;
    min-height: 0;
    padding: 8px;
  }

  .companion > .companion-head + .favorite-grid {
    padding-top: 0;
  }

  .companion > .swipe {
    flex: none;
  }

  .companion > .favorite-grid.swipe > li {
    flex-basis: 80px;
  }

  .companion > .favorites-notice {
    margin: 8px;
    padding: 12px;
  }

  /* Eine Zeile im Raster (56 px): nur die Kacheln, so hoch wie ein Finger. */
  :host([data-flat]) .favorites-card > :is(.companion-head, .link-hint) {
    display: none;
  }

  :host([data-flat]) .companion > .favorite-grid {
    padding: 5px 8px;
  }

  :host([data-flat]) .companion > .favorite-grid {
    --_tile: 44px;
  }

  :host([data-flat]) .favorite-art {
    height: 42px;
    aspect-ratio: auto;
  }

  :host([data-flat]) .companion > .favorite-grid.swipe > li {
    flex-basis: 44px;
  }

  /* Raumliste als Fenster */

  .dialog-box > .rooms {
    padding-top: 12px;
  }

  .rooms-actions {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 8px;
    padding: 12px 20px;
    border-top: 1px solid var(--_border);
  }

  .rooms-actions .secondary {
    flex: 1 1 auto;
  }

  /* Volle Ansicht als Fenster, höchstens so groß wie die sichtbare Fläche. */
  dialog.expanded {
    width: min(1100px, 100vw - 16px);
    max-height: calc(
      100dvh - 16px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)
    );
    overscroll-behavior: contain;
    background: linear-gradient(var(--_surface), var(--_surface)), var(--_solid);
  }

  dialog.expanded[open] {
    display: flex;
    flex-direction: column;
  }

  .expanded-box {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    container: zonata / inline-size;
  }

  .expanded-box .toast-area {
    top: 0;
  }

  dialog .scroller {
    overscroll-behavior: contain;
  }

  .close-expanded {
    width: 44px;
    height: 44px;
  }

  /* Schmal steht der Name allein in der ersten Zeile, Gruppe und Zustand darunter. */
  @container zonata (max-width: 759.98px) {
    .head-text h2 {
      flex: 1 0 100%;
      font-size: 19px;
    }

    .head-text p {
      flex: 1 1 0;
    }
  }

  @container zonata (min-width: 760px) {
    .layout {
      flex-direction: row;
    }

    /* Ohne vorgegebene Höhe Platz für fünf Räume in der Liste; eine begrenzte Höhe gilt trotzdem. */
    .layout:not(.no-rooms)::after {
      width: 0;
      height: 560px;
      content: '';
    }

    /* Ohne eigene Höhe: Die Wiedergabe bestimmt sie, eine lange Liste scrollt. */
    .sidebar {
      display: flex;
      flex-direction: column;
      width: 280px;
      contain: size;
      border-inline-end: 1px solid var(--_border);
      border-bottom: 0;
    }

    .toggle {
      display: none;
    }

    .list-head {
      display: flex;
    }

    .list,
    .list.open {
      position: static;
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      min-height: 0;
      padding-top: 0;
      background: none;
    }

    .player {
      --_pad-x: 24px;
      --_pad-y: 20px;
    }
  }

  @container zonata (min-width: 1080px) {
    .sidebar {
      width: 340px;
    }

    .player {
      --_pad-x: 32px;
    }
  }

  /* Ab 460 px Platz (420 px ohne Innenabstand): Cover links, Titel und Bedienung rechts. */
  @container player (min-width: 420px) {
    .now {
      display: grid;
      flex-shrink: 0;
      grid-template-rows: auto auto;
      grid-template-columns:
        max(
          clamp(150px, 38cqi, 260px),
          min(clamp(150px, 38cqi, 260px) + var(--_grow, 0px), 46cqi, 100cqi - 360px)
        )
        minmax(0, 1fr);
      gap: 10px clamp(16px, 4cqi, 40px);
      margin-block: auto;
    }

    .art {
      grid-row: 1 / 3;
      width: 100%;
    }

    .track {
      align-self: end;
      justify-items: start;
      text-align: start;
    }

    .deck {
      align-self: start;
      justify-items: start;
    }

    .transport {
      gap: 0;
      justify-content: space-between;
      max-width: 420px;
    }

    .transport .round {
      flex-shrink: 1;
      min-width: 44px;
    }

    .transport .round.play {
      flex-shrink: 0;
    }
  }

  @container player (max-width: 559.98px) {
    .deck .round.play {
      width: 56px;
      height: 56px;
    }
  }

  @container player (min-width: 800px) {
    .track h3 {
      font-size: 32px;
    }
  }

  /* Wenig Höhe: Vorschaubild neben dem Titel, alles enger. Das größte, das passt (fit.ts). */

  [data-tight] {
    --_thumb: 96px;
  }

  [data-tight='large'] {
    --_thumb: 150px;
  }

  [data-tight='small'] {
    --_thumb: 56px;
  }

  [data-tight] .player {
    --_pad-y: 8px;
  }

  [data-tight] .head-text > :not(h2) {
    display: none;
  }

  [data-tight] .tabs {
    padding: 2px;
    margin-top: 6px;
  }

  [data-tight] .now {
    display: grid;
    flex-shrink: 0;
    grid-template-rows: auto auto;
    grid-template-columns: var(--_thumb) minmax(0, 1fr);
    gap: 6px 14px;
    padding: 8px 0;
  }

  [data-tight] .art {
    grid-row: 1;
    width: var(--_thumb);
    min-height: 0;
  }

  [data-tight] .cover {
    border-radius: var(--_radius);
    box-shadow: none;
  }

  [data-tight] .track {
    align-self: center;
    justify-items: start;
    text-align: start;
  }

  [data-tight] .track h3 {
    font-size: 18px;
    -webkit-line-clamp: 1;
  }

  [data-tight] .byline ~ .source {
    display: none;
  }

  [data-tight] .deck {
    grid-column: 1 / -1;
    gap: 2px;
  }

  [data-tight] .times {
    margin-top: -14px;
  }

  [data-tight] .deck > .volume {
    margin-top: 20px;
  }

  [data-tight] .deck .round.play {
    width: 52px;
    height: 52px;
  }

  @media (prefers-reduced-motion: reduce) {
    .bars.playing i,
    .marquee[data-run] > span,
    .toggle .icon,
    .volumes-button .icon,
    .switch-track,
    .switch-knob {
      transition: none;
      animation: none;
    }
  }
`;

/** Editor: Farben nur aus dem HA-Theme, er steht in den Dialogen von Home Assistant. */
export const editorStyles = css`
  :host {
    display: block;
    --_text: var(--primary-text-color, #212121);
    --_muted: color-mix(
      in srgb,
      var(--secondary-text-color, #727272) 65%,
      var(--primary-text-color, #212121)
    );
    --_border: var(--divider-color, #e0e0e0);
    --_accent: var(--primary-color, #03a9f4);
  }

  * {
    box-sizing: border-box;
  }

  .editor {
    display: grid;
    gap: 8px;
    color: var(--_text);
  }

  details {
    min-width: 0;
    border: 1px solid var(--_border);
    border-radius: 12px;
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 48px;
    padding: 0 16px;
    font-weight: 500;
    list-style: none;
    cursor: pointer;
    border-radius: 12px;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary::after {
    width: 8px;
    height: 8px;
    content: '';
    border: solid var(--_muted);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
  }

  details[open] > summary::after {
    transform: rotate(-135deg);
  }

  :focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: 2px;
  }

  .fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    padding: 8px 16px 16px;
  }

  .hint,
  small {
    color: var(--_muted);
  }

  .hint,
  .notice {
    margin: 0;
    font-size: 14px;
  }

  .rooms,
  .favorites {
    min-width: 0;
    padding: 0;
    margin: 0;
    border: 0;
  }

  .rooms legend,
  .favorites legend {
    padding: 0;
    font-weight: 500;
  }

  .favorites .notice {
    margin-top: 8px;
  }

  .rooms ul,
  .favorites ul {
    padding: 0;
    margin: 8px 0;
    list-style: none;
  }

  .rooms li,
  .favorites li {
    display: flex;
    align-items: center;
    min-height: 48px;
    border-bottom: 1px solid var(--_border);
  }

  .rooms ul {
    margin-bottom: 0;
  }

  .rooms li {
    min-height: 56px;
  }

  .rooms li.dragging {
    position: relative;
    z-index: 1;
    background: var(--card-background-color, #ffffff);
    border-radius: 8px;
    box-shadow: 0 2px 10px rgb(0 0 0 / 35%);
  }

  .room-name {
    flex: 1;
    min-width: 0;
    padding: 6px 0;
    overflow-wrap: anywhere;
  }

  .room-name small {
    display: block;
  }

  /* Eigene Farben für Feld und Schrift, damit sie in jedem Theme zusammenpassen. */
  .name-input {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0 12px;
    font: inherit;
    color: var(--_text);
    background: var(--card-background-color, #ffffff);
    border: 1px solid var(--_accent);
    border-radius: 8px;
  }

  .name-input::placeholder {
    color: var(--_muted);
    opacity: 1;
  }

  .handle {
    cursor: grab;
    touch-action: none;
  }

  .favorites label {
    display: flex;
    flex: 1;
    gap: 12px;
    align-items: center;
    min-width: 0;
    min-height: 44px;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .favorites input {
    flex: none;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--_accent);
  }

  .favorites small {
    display: block;
  }

  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    background: none;
    border: 1px solid transparent;
  }

  button:disabled {
    cursor: default;
    opacity: 0.35;
  }

  .tool,
  .move {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 50%;
  }

  .move.up {
    transform: rotate(180deg);
  }

  .reset {
    min-height: 44px;
    padding: 0 16px;
    border-color: var(--_border);
    border-radius: 22px;
  }

  .icon {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    white-space: nowrap;
    clip-path: inset(50%);
  }
`;
