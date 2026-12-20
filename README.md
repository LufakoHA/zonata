# Zonata for Sonos

Home Assistant dashboard card for Sonos speakers. **Work in progress, not released yet.**

The name combines *zone*, the room a speaker plays in, and *sonata*.

It uses the official [Sonos integration](https://www.home-assistant.io/integrations/sonos/) and loads nothing from external servers by itself.

Current state: room list, now-playing view, playback controls, volume (including proportional group volume) and grouping. See [docs/KONZEPT.md](docs/KONZEPT.md) (German) for the plan.

## Development

Requires Node.js 22.12 or newer, Gitleaks and Google Chrome (screenshots only).

```sh
npm ci
git config core.hooksPath .githooks   # secret and privacy checks before each commit
npm run dev                           # preview at http://127.0.0.1:5190/
npm run check                         # lint, tests, build, bundle and privacy checks
npm run screenshots                   # writes to screenshots/
```

The preview uses simulated data. It never connects to a Home Assistant instance.

## License

[MIT](LICENSE)

---

Sonos is a trademark of Sonos, Inc. This project is not affiliated with, endorsed by or connected to Sonos, Inc.
