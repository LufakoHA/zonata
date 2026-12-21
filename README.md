# Zonata for Sonos

Home Assistant dashboard card for Sonos speakers. **Work in progress, not released yet.**

The name combines *zone*, the room a speaker plays in, and *sonata*.

It uses the official [Sonos integration](https://www.home-assistant.io/integrations/sonos/) and loads nothing from external servers by itself.

Current state: room list, now-playing view, playback controls, volume (including proportional group volume), grouping and Sonos favorites. See [docs/KONZEPT.md](docs/KONZEPT.md) (German) for the plan.

## Companion cards

The same file contains two small cards for narrow dashboards:

- `custom:zonata-rooms-card` selects the room, as a swipeable bar (`style: chips`, default) or a list (`style: list`).
- `custom:zonata-favorites-card` shows Sonos favorites as tiles, as a grid (`style: grid`, default) or a swipeable row (`style: row`).

Give the cards the same `link` name. They then share the selected room, and a favorite plays in the room shown by the main card:

```yaml
- type: custom:zonata-rooms-card
  link: phone
- type: custom:zonata-card
  link: phone
- type: custom:zonata-favorites-card
  link: phone
```

The selection is stored in the browser, so each device keeps its own room. The main card hides its own room list and favorites while the matching companion card is on the same view.

## Development

Requires Node.js 22.12 or newer, Gitleaks and Google Chrome (browser checks and screenshots only).

```sh
npm ci
git config core.hooksPath .githooks   # secret and privacy checks before each commit
npm run dev                           # preview at http://127.0.0.1:5190/
npm run check                         # lint, tests, build, bundle and privacy checks
npm run screenshots                   # writes to screenshots/
npm run check:layout                  # sizes and controls in Chrome
npm run check:layout -- webkit        # the same in WebKit (Safari), also for screenshots
```

The preview uses simulated data. It never connects to a Home Assistant instance.

## Privacy note

Home Assistant does not proxy the artwork of Sonos favorites. To show it, your browser loads these images directly from the music service or the speaker, which reveals your IP address to that service. Set `show_favorite_images: false` to turn this off; the card then shows a neutral placeholder.

## License

[MIT](LICENSE)

---

Sonos is a trademark of Sonos, Inc. This project is not affiliated with, endorsed by or connected to Sonos, Inc.
