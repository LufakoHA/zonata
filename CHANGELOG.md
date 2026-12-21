# Changelog

All notable changes to Zonata are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [Semantic Versioning](https://semver.org/).

## [1.0.1] – 2026-12-22

Maintenance: release after successful validation; CI privacy check no longer flags GitHub's own addresses (e.g. from Dependabot). No changes to the card.

## [1.0.0] – 2026-12-22

First public release.

### Added

- **Main card** `custom:zonata-card` for speakers of the official Home Assistant Sonos integration.
  - Three views: full, medium and mini. `layout: auto` picks one by card width.
  - Room list with cover, title and state. Groups appear as one entry.
  - Playback: play/pause, previous/next, shuffle, repeat, seek bar.
  - Volume for the group and for each room, mute.
  - Group rooms: add and remove rooms, select all, ungroup.
  - Sonos favorites: tab with all favorites and a quick access row that fills the width.
  - Sound & EQ: bass, treble, loudness, night sound and speech enhancement, found through the entity registry.
  - Sleep timer with configurable times.
- **Room card** `custom:zonata-rooms-card`: swipeable bar (`chips`) or a list (`list`) that is collapsed to one row by default. Group rooms from the bar, by long press on a room or from the list.
- **Favorites card** `custom:zonata-favorites-card`: grid or swipeable row, optional names below the tiles (`show_names`). Tiles are always square; artwork in other formats is cropped.
- **Linked cards** through `link`: cards with the same name share the selected room. The choice is stored per browser.
- Visual editor for all three cards, including speaker order, display names, favorites selection and colors.
- Sizes for the sections view (`getGridOptions`), container queries for the layout.
- Popups stay below the Home Assistant header and inside the safe areas of the screen.
- Installation through the Home Assistant Marketplace, HACS or manually. Requires Home Assistant 2024.11 or newer.
- German and English texts.
- Keyboard operation, screen reader labels, touch targets of at least 44 px, reduced motion respected.

### Security

- All texts from Home Assistant are rendered as text only. Image addresses are limited to `http`, `https` and paths on Home Assistant.
- The card makes no network requests of its own except favorite images, which can be turned off with `show_favorite_images: false`.
- Security problems can be reported privately, see [SECURITY.md](SECURITY.md).

[1.0.1]: https://github.com/LufakoHA/zonata/releases/tag/v1.0.1
[1.0.0]: https://github.com/LufakoHA/zonata/releases/tag/v1.0.0
