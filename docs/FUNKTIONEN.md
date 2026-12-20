# Funktionen

Stand: Paket A. Die Karte zeigt an, sie steuert noch nichts.

## Überblick

- **Raumliste:** alle Sonos-Räume und Gruppen mit Cover, Titel und Zustand.
- **Wiedergabeansicht:** großes Cover mit Schein, Titel, Interpret und Album des gewählten Raums.
- **Vorschau:** die Karte ohne Home Assistant ansehen (für die Entwicklung).

Geplant, noch nicht vorhanden: Steuerung, Lautstärke, Gruppieren, Favoriten, Klang, Einschlaftimer, grafischer Editor. Siehe [KONZEPT.md](KONZEPT.md).

## Raumliste

- **Wozu:** Auf einen Blick sehen, wo was läuft, und einen Raum auswählen.
- **Aufruf:** Ab 720 px Kartenbreite steht die Liste links. Darunter öffnet sie ein Tipp auf „Räume & Gruppen“. Ein Tipp auf einen Raum wählt ihn aus.
- **Beispiele:** Spielen Wohnzimmer und Küche als Gruppe und das Bad allein, steht oben „2 aktiv“ und die Gruppe erscheint als „Wohnzimmer + Küche“.
- **Einstellungen:** siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/rooms.ts` liest Register und `group_members`, `src/views/room-list.ts` zeichnet. Der erste Eintrag in `group_members` ist der Koordinator. Siehe [KONZEPT.md](KONZEPT.md).
- **Rechte und Grenzen:** nur lesend. Beim Öffnen ist der erste spielende Raum gewählt. Die Auswahl gilt, bis die Seite neu geladen wird. Ist nur ein Teil einer Gruppe konfiguriert, zeigt die Karte trotzdem die ganze Gruppe.
- **Fehlerbilder:**
  - „Keine Sonos-Lautsprecher gefunden“: Die Sonos-Integration fehlt, oder alle Player sind ausgeblendet.
  - „Nicht verfügbar“: Der Lautsprecher ist aus, oder die Entität in `entities` gibt es nicht.

## Wiedergabeansicht

- **Wozu:** Zeigt, was im gewählten Raum läuft.
- **Aufruf:** immer sichtbar. Ab 1080 px Kartenbreite stehen die Angaben neben dem Cover, sonst darunter.
- **Beispiele:** Bei Radio steht der Sender als kleine Marke unter dem Titel. Läuft nichts, steht dort „Es läuft nichts“.
- **Einstellungen:** Farben, siehe unten.
- **Aufbau:** `src/data/media.ts` liest die Attribute des Koordinators, `src/views/player.ts` zeichnet. Der Schein ist das weichgezeichnete Cover.
- **Rechte und Grenzen:** nur lesend. Musikdienste wie Spotify nennt Home Assistant meist nicht, daher fehlt diese Angabe.
- **Fehlerbilder:** Statt des Covers ein Notensymbol: Es gibt kein Cover, oder es lässt sich nicht laden.

## Konfiguration

```yaml
type: custom:klangzone-card
title: Musik
entities:
  - media_player.wohnzimmer
  - media_player.kueche
```

| Schlüssel | Standard | Bedeutung |
|---|---|---|
| `entities` | alle gefundenen Sonos-Player | Räume in der gewünschten Reihenfolge |
| `title` | „Räume & Gruppen“ | Überschrift der Raumliste |

Die Farben kommen aus dem HA-Theme. Eigene Werte setzt man im Theme über diese Variablen:

| Variable | Standard (Theme, dann Vorlage) | Wirkung |
|---|---|---|
| `klangzone-surface` | `ha-card-background`, `card-background-color`, `#16161a` | Hintergrund |
| `klangzone-raised` | `secondary-background-color`, `#1f1f24` | gewählter Raum, Marken |
| `klangzone-border` | `divider-color`, `#2e2e36` | Rahmen und Trennlinien |
| `klangzone-text` | `primary-text-color`, `#ffffff` | Text |
| `klangzone-text-muted` | `secondary-text-color`, `#9494a0` | Nebentext |
| `klangzone-accent` | `primary-color`, `#e2c07d` | Laufanzeige, Auswahl, Fokus |
| `klangzone-glow-opacity` | `0.42` | Stärke des Scheins, `0` schaltet ihn aus |
| `klangzone-radius` | `16px` | Eckenradius, das Cover nutzt den doppelten Wert |

Die Oberfläche ist bei deutscher HA-Sprache deutsch, sonst englisch.

## Vorschau

- **Wozu:** Die Karte ohne Home Assistant und ohne Lautsprecher ansehen.
- **Aufruf:** im Projektordner `npm run dev`, dann `http://127.0.0.1:5190/` im Browser öffnen. Beenden mit Strg+C.
- **Beispiele:** `http://127.0.0.1:5190/?width=390&theme=light&lang=en` zeigt die helle Handy-Ansicht auf Englisch.
- **Einstellungen:** Auswahlfelder für Breite, Farben und Sprache.
- **Aufbau:** `dev/`, mit nachgestellten Daten aus `dev/mock-hass.ts`.
- **Rechte und Grenzen:** nur am eigenen Rechner erreichbar, keine Verbindung zu Home Assistant, kein Teil des Bundles.
- **Fehlerbilder:** „Port 5190 is already in use“: Es läuft schon eine Vorschau.

## Schnellreferenz

| Aufruf | Wirkung |
|---|---|
| Tipp auf einen Raum | Raum auswählen |
| Tipp auf „Räume & Gruppen“ (schmale Karte) | Liste auf- und zuklappen |
| `npm run dev` | Vorschau starten |
| `npm run check` | alle Prüfungen außer Gitleaks |
| `npm run check:secrets` | Gitleaks über alle Commits |
| `npm run screenshots` | Bilder nach `screenshots/` |
