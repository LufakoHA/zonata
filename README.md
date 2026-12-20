# Room Audio Card for Sonos (working title)

Home Assistant dashboard card for Sonos speakers. **Work in progress, not released yet.**

It uses the official [Sonos integration](https://www.home-assistant.io/integrations/sonos/) and loads nothing from external servers by itself.

Current state: room list and now-playing view, display only. See [docs/KONZEPT.md](docs/KONZEPT.md) (German) for the plan.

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

Not decided yet.

---

This project is not affiliated with or endorsed by Sonos, Inc. Sonos is a trademark of Sonos, Inc.
