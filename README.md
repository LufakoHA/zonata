# Zonata for Sonos

A Home Assistant dashboard card for Sonos speakers: rooms and groups, playback, volume per room, grouping, Sonos favorites, sound settings and sleep timer. Two small companion cards put room selection and favorites wherever you want them on a dashboard.

[Deutsche Fassung](README.de.md)

The name combines _zone_, the room a speaker plays in, and _sonata_.

![Full view with room list and now playing](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/full.png)

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Configuration](#configuration)
- [Companion cards](#companion-cards)
- [Limitations](#limitations)
- [Privacy](#privacy)
- [Security](#security)
- [Development](#development)
- [License](#license)

## Features

- **Rooms and groups:** every Sonos room with cover, title and state. A group appears as one entry, for example “Living room + Kitchen”.
- **Playback:** play/pause, previous/next, shuffle, repeat and a seek bar. Radio shows “Live”.
- **Volume:** one slider for the group, an arrow opens a slider per room. Mute for the group or a single room.
- **Group rooms:** add rooms to the selected room, remove them, select all or ungroup.
- **Sonos favorites:** a tab with all favorites and a quick access row. A tap plays the favorite in the selected room or group; the one playing is marked.
- **Sound & EQ:** bass, treble and loudness, on soundbars also night sound and speech enhancement.
- **Sleep timer:** set or clear with one tap, times are configurable.
- **Visual editor:** every option can be set without YAML, including speaker order, display names, favorites selection and colors.
- **Follows your theme:** colors come from the Home Assistant theme, with optional own colors.
- **Accessible:** keyboard operation, screen reader labels, touch targets of at least 44 px, states also as text, reduced motion respected.
- **German and English**, following the Home Assistant language.

### Views

The card adapts to its own width, not to the window. `layout: auto` (default) picks the view:

| View     | When (`auto`)                    | What it shows                                                                                    |
| -------- | -------------------------------- | ------------------------------------------------------------------------------------------------ |
| `full`   | card 600 px and wider            | room list next to the player, tabs for favorites                                                 |
| `medium` | narrower cards, phones           | compact player with quick access row; rooms, sound and sleep timer open as windows, ⤢ opens full |
| `mini`   | little height, for example 1 row | title, play/pause, progress and volume in a few rows                                             |

| Medium                                                                                        | Mini                                                                                      |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![Medium view](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/medium.png) | ![Mini view](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/mini.png) |

In the sections view the card reports sensible sizes, and you can resize it freely.

![Group rooms window](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/grouping.png)

## Requirements

- Home Assistant **2024.11** or newer, tested with Home Assistant 2026.12.
- The official [Sonos integration](https://www.home-assistant.io/integrations/sonos/), set up with your speakers. The card shows only what this integration reports.
- A current browser (Chrome, Edge, Firefox, Safari 17 or newer) or the Home Assistant app.
- Other media players can be listed with `entities`. Favorites, sound settings and sleep timer are offered only for Sonos speakers.

## Installation

### Marketplace (Home Assistant 2026.11 and newer)

The Marketplace is built in, you no longer need HACS.

1. Open **Settings > Marketplace** and choose **Add from link**.
2. Enter `https://github.com/LufakoHA/zonata`. The type must be **Dashboard**. The first time, Home Assistant asks you to connect GitHub.
3. Open **Zonata** and choose **Install**. The dashboard resource is added for you.
4. Reload the browser (Ctrl+F5). In the Home Assistant app, use **Settings > Companion app > Debugging > Reset frontend cache**.

Shortcut: [Add Zonata to my Home Assistant](https://my.home-assistant.io/redirect/hacs_repository/?owner=LufakoHA&repository=zonata&category=plugin).

### HACS (Home Assistant 2024.11 to 2026.10)

1. Open HACS, menu ⋮ at the top right, **Custom repositories**.
2. Repository `https://github.com/LufakoHA/zonata`, type **Dashboard**, **Add**.
3. Search for **Zonata**, open it and select **Download**.
4. Reload the browser as described above.

HACS registers the dashboard resource for you.

### Manual

1. Download `zonata-card.js` from the [latest release](https://github.com/LufakoHA/zonata/releases/latest).
2. Copy it to `config/www/` of your Home Assistant.
3. **Settings > Dashboards**, menu ⋮, **Resources** (shown when advanced mode is on in your user profile), **Add resource**: URL `/local/zonata-card.js?v=1`, type **JavaScript module**.
4. Reload the browser. After each update raise the number after `?v=`.

If you switch to the Marketplace or HACS later, delete the file and the resource first. Otherwise the card is loaded twice.

### Add the card

Edit a dashboard, **Add card**, search for **Zonata**. Three entries appear: **Zonata for Sonos**, **Zonata for Sonos – Rooms** and **Zonata for Sonos – Favorites**.

The browser console shows the loaded version, for example `Zonata 1.0.0 abc1234`.

## Configuration

Everything can be set in the visual editor. In YAML, a minimal card is:

```yaml
type: custom:zonata-card
```

Without `entities`, the card shows all Sonos speakers. A fuller example:

```yaml
type: custom:zonata-card
title: Music
entities:
  - media_player.living_room
  - media_player.kitchen
  - media_player.office
names:
  media_player.office: Study
layout: auto
show_quick_access: true
quick_access_style: row
quick_access_count: 6
show_names: true
sound_controls: [bass, treble, loudness]
sleep_timer_minutes: [15, 30, 60]
max_height: 640
colors:
  accent: '#3fd0ff'
```

### Options of the main card

| Option                   | Default                                     | Description                                                                                                                |
| ------------------------ | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `entities`               | all Sonos players                           | rooms in the order you want                                                                                                |
| `title`                  | “Rooms & groups”                            | heading of the room list                                                                                                   |
| `names`                  | names from Home Assistant                   | own display names, one per player, for example `media_player.kitchen: Cooking`                                             |
| `link`                   | –                                           | name of the link with [companion cards](#companion-cards)                                                                  |
| `layout`                 | `auto`                                      | `auto`, `full`, `medium` or `mini`                                                                                         |
| `layout_breakpoint`      | `600`                                       | card width in pixels (200–2000) below which `auto` shows the medium view                                                   |
| `height`                 | `auto`                                      | `auto` or a fixed height in pixels (240–2000). Longer content scrolls inside the card                                      |
| `max_height`             | –                                           | highest height in pixels with `height: auto`                                                                               |
| `show_rooms`             | `true`, off next to a linked room card      | `false` hides room list and rooms button, `true` keeps them next to a room card. `show_room_select` is another name for it |
| `show_favorites`         | `true`, off next to a linked favorites card | `false` hides the favorites tab and quick access, `true` keeps them next to a favorites card                               |
| `show_group`             | `true`, off next to a room card that groups | `false` hides “Group”, `true` keeps it next to a room card                                                                 |
| `show_sound`             | `true`                                      | `false` hides “Sound & EQ”                                                                                                 |
| `show_sleep_timer`       | `true`                                      | `false` hides “Sleep timer”                                                                                                |
| `sound_controls`         | all                                         | list of `bass`, `treble`, `loudness`, `night_mode`, `dialog_level`                                                         |
| `sleep_timer_minutes`    | `[15, 30, 45, 60, 90]`                      | times to choose from, in minutes (1–1439)                                                                                  |
| `show_model`             | `true`                                      | `false` hides the speaker model                                                                                            |
| `show_quick_access`      | medium view only                            | `true` also in the full view, `false` never                                                                                |
| `quick_access_style`     | `grid`                                      | `grid`, `row` (swipe) or `off`                                                                                             |
| `quick_access_count`     | as many as fit in one row                   | fixed number of tiles, 1–24                                                                                                |
| `quick_access_favorites` | the first ones                              | favorite IDs in your order; easiest to pick in the editor                                                                  |
| `show_favorite_images`   | `true`                                      | `false` loads no favorite images, see [Privacy](#privacy)                                                                  |
| `show_names`             | `false`                                     | `true` shows names below small favorite tiles. Tiles without an image always show their name                               |
| `marquee`                | `true`                                      | long names and titles scroll slowly; `false` ends them with “…”                                                            |
| `colors`                 | from the theme                              | own colors as `#rrggbb`: `accent`, `surface`, `raised`, `border`, `text`, `text_muted`                                     |

### Theme variables

Colors follow the Home Assistant theme. A theme can set these variables, `colors` in the card takes precedence:

| Variable              | Default                                       | Used for                                         |
| --------------------- | --------------------------------------------- | ------------------------------------------------ |
| `zonata-surface`      | `ha-card-background`, `card-background-color` | background                                       |
| `zonata-raised`       | `secondary-background-color`                  | selected room, badges                            |
| `zonata-border`       | `divider-color`                               | borders and dividers                             |
| `zonata-text`         | `primary-text-color`                          | text                                             |
| `zonata-text-muted`   | `secondary-text-color`                        | secondary text                                   |
| `zonata-accent`       | `primary-color`                               | progress, sliders, selection, focus              |
| `zonata-glow-opacity` | `0.42`                                        | strength of the glow behind the cover, `0` = off |
| `zonata-radius`       | `16px`                                        | corner radius                                    |
| `zonata-scroll-fade`  | `48px`                                        | width of the fade at scrolling edges             |

## Companion cards

The same file contains two small cards, for example for a phone dashboard: a room bar at the top, the player in the middle, favorites below.

![Room bar, medium view and favorites card on a phone](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/companions.png)

Give the cards the same `link` name. They then share the selected room, and a favorite plays in that room:

```yaml
- type: custom:zonata-rooms-card
  link: phone
- type: custom:zonata-card
  link: phone
  layout: medium
- type: custom:zonata-favorites-card
  link: phone
```

- The selection is stored in the browser: your phone and your tablet each keep their own room, also after reloading.
- While a linked room card is on the view, the main card hides its room list and its “Group” button; next to a favorites card it hides the favorites tab and quick access. `show_rooms`, `show_favorites` and `show_group` set to `true` keep them (for `show_group` also the editor switch “Keep the group button, even with a linked room card”).
- When adding a companion card, the card picker suggests the `link` of a main card on the same view.

### Room card

`custom:zonata-rooms-card`

- `style: chips` (default): a swipeable bar of rooms. The group icon at the end opens “Group rooms” for the selected room. A long press on a room (or right click, the context menu key, Shift+F10) opens it with that room as the main room.
- `style: list`: one row with the selected room, its state and “x active”. A tap opens the full list on top of the cards below, with “Group” and optionally “Pause all rooms”. The card stays one row high. `collapsed: false` shows the list open all the time.

![Room list opened](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/rooms-list.png)

### Favorites card

`custom:zonata-favorites-card`

- `style: grid` (default) or `style: row` (swipe). The number of tiles follows width and height.
- A tap plays the favorite in the linked room. The favorite playing carries a play badge.
- For a room that is not a Sonos speaker, the card explains why there are no favorites.

### Options of the companion cards

| Option                   | Card                    | Default                          | Description                                 |
| ------------------------ | ----------------------- | -------------------------------- | ------------------------------------------- |
| `link`                   | both                    | –                                | name of the link, up to 50 characters       |
| `style`                  | both                    | `chips` / `grid`                 | `chips` or `list` / `grid` or `row`         |
| `entities`, `names`      | rooms                   | like the main card               | rooms in order, display names               |
| `show_model`             | rooms                   | like the main card               | speaker model in the list                   |
| `show_group`             | rooms                   | `true` when linked, else `false` | group icon, long press, “Group” in the list |
| `show_pause_all`         | rooms, `list`           | `false`                          | “Pause all rooms” button                    |
| `collapsed`              | rooms, `list`           | `true`                           | one row; `false` keeps the list open        |
| `title`                  | rooms `list`, favorites | “Rooms & groups” / none          | heading                                     |
| `quick_access_favorites` | favorites               | like the main card               | favorites in your order                     |
| `quick_access_count`     | favorites               | as many as fit                   | fixed number, 1–24                          |
| `show_favorite_images`   | favorites               | like the main card               | `false` loads no images                     |
| `show_names`             | favorites               | like the main card, else `false` | names below the tiles                       |
| `marquee`, `colors`      | both                    | like the main card               | scrolling text, own colors                  |

Settings a companion card does not set itself are taken from the linked main card, one by one.

Smallest sizes in the sections view (columns × rows): room bar and favorites 3 × 1, collapsed list 6 × 1, open list 6 × 2 plus one row per button.

## Limitations

- **Sleep timer:** Home Assistant does not report whether a timer is running, so the card shows no remaining time. A new timer replaces a running one.
- **Linked cards** work only within the same dashboard view. The remembered room also applies to other views with the same `link`.
- **“Playing” on favorites** compares names with the station and playlist that Sonos reports. Albums and single tracks are not marked.
- **Favorites** are created, renamed and deleted in the Sonos app only.
- **Streaming services** such as Spotify are usually not named by Home Assistant, so the card cannot show them.
- **Mini view:** no seeking; open the full view for that.
- Not included: queue, alarms, music library browsing and speaker setup.

## Privacy

The card talks to Home Assistant only. It loads no fonts, scripts or other files from the internet, and it never reads or stores your login.

One exception you can turn off: Home Assistant does not proxy the artwork of Sonos favorites. To show it, your browser loads these images directly from the music service or the speaker, which reveals your IP address to that service. Set `show_favorite_images: false` to turn this off; the tiles then show the favorite's name.

## Security

Please report security problems privately, see [SECURITY.md](SECURITY.md).

## Development

Requires Node.js 22.12 or newer, Gitleaks and Google Chrome (browser checks and screenshots only).

```sh
npm ci
git config core.hooksPath .githooks   # secret and privacy checks before each commit
npm run dev                           # preview at http://127.0.0.1:5190/
npm run check                         # lint, tests, build, bundle and privacy checks
npm run check:history                 # privacy check of every file version in all commits
npm run check:layout                  # sizes and controls in Chrome (-- webkit for Safari)
npm run screenshots                   # writes to screenshots/
npm run images                        # README images in docs/images/
```

The preview uses simulated data with example names. It never connects to a Home Assistant instance. Changes are listed in [CHANGELOG.md](CHANGELOG.md); a description of every function (German) is in [docs/FUNKTIONEN.md](docs/FUNKTIONEN.md).

## License

[MIT](LICENSE). The bundled [Lit](https://lit.dev) library is licensed under BSD-3-Clause, see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

---

Sonos is a trademark of Sonos, Inc. This project is not affiliated with, endorsed by or connected to Sonos, Inc.
