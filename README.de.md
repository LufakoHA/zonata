# Zonata for Sonos

Eine Dashboard-Karte für Home Assistant zur Steuerung von Sonos-Lautsprechern: Räume und Gruppen, Wiedergabe, Lautstärke je Raum, Gruppieren, Sonos-Favoriten, Klang und Einschlaftimer. Zwei kleine Begleitkarten setzen Raumwahl und Favoriten an jede gewünschte Stelle im Dashboard.

[English version](README.md)

Der Name verbindet _Zone_, den Raum, in dem ein Lautsprecher spielt, mit _Sonata_.

![Volle Ansicht mit Raumliste und Wiedergabe](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/full.png)

## Inhalt

- [Funktionen](#funktionen)
- [Voraussetzungen](#voraussetzungen)
- [Installation](#installation)
- [Konfiguration](#konfiguration)
- [Begleitkarten](#begleitkarten)
- [Grenzen](#grenzen)
- [Datenschutz](#datenschutz)
- [Sicherheit](#sicherheit)
- [Entwicklung](#entwicklung)
- [Lizenz](#lizenz)

## Funktionen

- **Räume und Gruppen:** jeder Sonos-Raum mit Cover, Titel und Zustand. Eine Gruppe steht als ein Eintrag da, etwa „Wohnzimmer + Küche“.
- **Wiedergabe:** Play/Pause, Zurück/Weiter, Zufall, Wiederholen und ein Balken zum Springen. Radio zeigt „Live“.
- **Lautstärke:** ein Regler für die Gruppe, ein Pfeil öffnet einen Regler je Raum. Stumm für die Gruppe oder einen Raum.
- **Gruppieren:** Räume zum gewählten Raum hinzufügen, wieder entfernen, alle auswählen oder die Gruppe auflösen.
- **Sonos-Favoriten:** ein Reiter mit allen Favoriten und eine Schnellzugriffsreihe. Ein Tipp spielt den Favoriten im gewählten Raum oder in der Gruppe; der laufende ist markiert.
- **Klang & EQ:** Bass, Höhen und Loudness, bei Soundbars auch Nachtmodus und Sprachverbesserung.
- **Einschlaftimer:** mit einem Tipp setzen oder löschen, die Zeiten sind einstellbar.
- **Grafischer Editor:** jede Einstellung ohne YAML, auch Reihenfolge der Lautsprecher, Anzeigenamen, Auswahl der Favoriten und Farben.
- **Folgt dem Theme:** Farben kommen aus dem Home-Assistant-Theme, eigene Farben sind möglich.
- **Barrierearm:** Tastaturbedienung, Beschriftungen für Bildschirmleser, Klickflächen ab 44 px, Zustände auch als Text, reduzierte Bewegung wird beachtet.
- **Deutsch und Englisch**, je nach Sprache von Home Assistant.

### Ansichten

Die Karte richtet sich nach ihrer eigenen Breite, nicht nach dem Fenster. `layout: auto` (Standard) wählt die Ansicht:

| Ansicht  | Wann (`auto`)                       | Was sie zeigt                                                                                                |
| -------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `full`   | Karte ab 600 px breit               | Raumliste neben der Wiedergabe, Reiter für die Favoriten                                                     |
| `medium` | schmalere Karten, Handys            | kompakte Wiedergabe mit Schnellzugriff; Räume, Klang und Timer öffnen sich als Fenster, ⤢ öffnet die volle |
| `mini`   | wenig Höhe, etwa eine Rasterzeile   | Titel, Play/Pause, Fortschritt und Lautstärke auf wenigen Zeilen                                             |

| Mittel                                                                                          | Mini                                                                                        |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| ![Mittlere Ansicht](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/medium.png) | ![Mini-Ansicht](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/mini.png) |

Im Abschnitte-Layout meldet die Karte passende Größen, sie lässt sich frei anpassen.

![Fenster „Räume gruppieren“](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/grouping.png)

## Voraussetzungen

- Home Assistant **2024.11** oder neuer, geprüft mit Home Assistant 2026.12.
- Die offizielle [Sonos-Integration](https://www.home-assistant.io/integrations/sonos/), eingerichtet mit den Lautsprechern. Die Karte zeigt nur, was diese Integration meldet.
- Ein aktueller Browser (Chrome, Edge, Firefox, Safari ab 17) oder die Home-Assistant-App.
- Andere Mediaplayer lassen sich über `entities` aufnehmen. Favoriten, Klang und Einschlaftimer gibt es nur für Sonos-Lautsprecher.

## Installation

### Über den Marketplace (ab Home Assistant 2026.11)

Der Marketplace ist fest eingebaut, HACS brauchst du nicht mehr.

1. **Einstellungen > Marketplace** öffnen und **Über Link hinzufügen** wählen.
2. `https://github.com/LufakoHA/zonata` eingeben. Der Typ muss **Dashboard** sein. Beim ersten Mal bittet Home Assistant, GitHub zu verbinden.
3. **Zonata** öffnen und **Installieren** wählen. Die Dashboard-Ressource wird dabei eingetragen.
4. Browser neu laden (Strg+F5). In der Home-Assistant-App: **Einstellungen > Companion App > Debugging > Frontend-Cache zurücksetzen**.

Abkürzung: [Zonata zu meinem Home Assistant hinzufügen](https://my.home-assistant.io/redirect/hacs_repository/?owner=LufakoHA&repository=zonata&category=plugin).

### HACS (Home Assistant 2024.11 bis 2026.10)

1. HACS öffnen, Menü ⋮ oben rechts, **Custom repositories** (Benutzerdefinierte Repositories).
2. Repository `https://github.com/LufakoHA/zonata`, Typ **Dashboard**, **Add**.
3. Nach **Zonata** suchen, öffnen und **Download** wählen.
4. Browser wie oben beschrieben neu laden.

HACS trägt die Dashboard-Ressource selbst ein.

### Manuell

1. `zonata-card.js` aus dem [neuesten Release](https://github.com/LufakoHA/zonata/releases/latest) herunterladen.
2. Nach `config/www/` von Home Assistant kopieren.
3. **Einstellungen > Dashboards**, Menü ⋮, **Ressourcen** (sichtbar mit erweitertem Modus im Benutzerprofil), **Ressource hinzufügen**: URL `/local/zonata-card.js?v=1`, Typ **JavaScript-Modul**.
4. Browser neu laden. Nach jedem Update die Zahl hinter `?v=` erhöhen.

Wechselst du später zum Marketplace oder zu HACS, lösche zuerst die Datei und die Ressource. Sonst wird die Karte doppelt geladen.

### Karte hinzufügen

Dashboard bearbeiten, **Karte hinzufügen**, nach **Zonata** suchen. Es erscheinen drei Einträge: **Zonata for Sonos**, **Zonata for Sonos – Rooms** und **Zonata for Sonos – Favorites**.

Die Browser-Konsole nennt die geladene Version, etwa `Zonata 1.0.0 abc1234`.

## Konfiguration

Alles lässt sich im grafischen Editor einstellen. Als YAML genügt:

```yaml
type: custom:zonata-card
```

Ohne `entities` zeigt die Karte alle Sonos-Lautsprecher. Ein ausführlicheres Beispiel:

```yaml
type: custom:zonata-card
title: Musik
entities:
  - media_player.wohnzimmer
  - media_player.kueche
  - media_player.buero
names:
  media_player.buero: Arbeitsplatz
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

### Einstellungen der Hauptkarte

| Schlüssel                | Standard                                        | Bedeutung                                                                                                                       |
| ------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `entities`               | alle Sonos-Player                               | Räume in der gewünschten Reihenfolge                                                                                            |
| `title`                  | „Räume & Gruppen“                               | Überschrift der Raumliste                                                                                                       |
| `names`                  | Namen aus Home Assistant                        | eigene Anzeigenamen je Player, etwa `media_player.kueche: Kochen`                                                               |
| `link`                   | –                                               | Name der Verbindung mit [Begleitkarten](#begleitkarten)                                                                         |
| `layout`                 | `auto`                                          | `auto`, `full`, `medium` oder `mini`                                                                                            |
| `layout_breakpoint`      | `600`                                           | Kartenbreite in Pixeln (200–2000), unter der `auto` die mittlere Ansicht zeigt                                                  |
| `height`                 | `auto`                                          | `auto` oder feste Höhe in Pixeln (240–2000). Längere Inhalte scrollen in der Karte                                             |
| `max_height`             | –                                               | höchste Höhe in Pixeln bei `height: auto`                                                                                       |
| `show_rooms`             | `true`, neben verbundener Raum-Karte aus        | `false` blendet Raumliste und Räume-Symbol aus, `true` zeigt sie auch neben einer Raum-Karte. `show_room_select` ist ein zweiter Name dafür |
| `show_favorites`         | `true`, neben verbundener Favoriten-Karte aus   | `false` blendet Reiter und Schnellzugriff aus, `true` zeigt sie auch neben einer Favoriten-Karte                               |
| `show_group`             | `true`, neben gruppierender Raum-Karte aus      | `false` blendet „Gruppieren“ aus, `true` zeigt es auch neben einer Raum-Karte                                                  |
| `show_sound`             | `true`                                          | `false` blendet „Klang & EQ“ aus                                                                                                |
| `show_sleep_timer`       | `true`                                          | `false` blendet „Einschlaftimer“ aus                                                                                            |
| `sound_controls`         | alle                                            | Liste aus `bass`, `treble`, `loudness`, `night_mode`, `dialog_level`                                                            |
| `sleep_timer_minutes`    | `[15, 30, 45, 60, 90]`                          | wählbare Zeiten in Minuten (1–1439)                                                                                             |
| `show_model`             | `true`                                          | `false` blendet das Lautsprechermodell aus                                                                                      |
| `show_quick_access`      | nur mittlere Ansicht                            | `true` auch in der vollen Ansicht, `false` nirgends                                                                             |
| `quick_access_style`     | `grid`                                          | `grid`, `row` (wischen) oder `off`                                                                                              |
| `quick_access_count`     | so viele, wie in eine Reihe passen              | feste Zahl der Kacheln, 1–24                                                                                                    |
| `quick_access_favorites` | die ersten                                      | Kennungen der Favoriten in eigener Reihenfolge; am einfachsten im Editor wählen                                                 |
| `show_favorite_images`   | `true`                                          | `false` lädt keine Favoritenbilder, siehe [Datenschutz](#datenschutz)                                                           |
| `show_names`             | `false`                                         | `true` zeigt Namen unter kleinen Favoritenkacheln. Kacheln ohne Bild zeigen ihren Namen immer                                  |
| `marquee`                | `true`                                          | lange Namen und Titel laufen langsam durch; `false` kürzt sie mit „…“                                                           |
| `colors`                 | aus dem Theme                                   | eigene Farben als `#rrggbb`: `accent`, `surface`, `raised`, `border`, `text`, `text_muted`                                      |

### Theme-Variablen

Die Farben folgen dem Home-Assistant-Theme. Ein Theme kann diese Variablen setzen, `colors` in der Karte geht vor:

| Variable              | Standard                                      | Wirkung                                          |
| --------------------- | --------------------------------------------- | ------------------------------------------------ |
| `zonata-surface`      | `ha-card-background`, `card-background-color` | Hintergrund                                      |
| `zonata-raised`       | `secondary-background-color`                  | gewählter Raum, Marken                           |
| `zonata-border`       | `divider-color`                               | Rahmen und Trennlinien                           |
| `zonata-text`         | `primary-text-color`                          | Text                                             |
| `zonata-text-muted`   | `secondary-text-color`                        | Nebentext                                        |
| `zonata-accent`       | `primary-color`                               | Fortschritt, Regler, Auswahl, Fokus              |
| `zonata-glow-opacity` | `0.42`                                        | Stärke des Scheins hinter dem Cover, `0` = aus   |
| `zonata-radius`       | `16px`                                        | Eckenradius                                      |
| `zonata-scroll-fade`  | `48px`                                        | Breite der Ausblendung an scrollenden Rändern    |

## Begleitkarten

Dieselbe Datei enthält zwei kleine Karten, etwa für ein Handy-Dashboard: oben eine Raumleiste, in der Mitte die Wiedergabe, darunter die Favoriten.

![Raumleiste, mittlere Ansicht und Favoriten-Karte auf dem Handy](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/companions.png)

Die Karten bekommen denselben Namen unter `link`. Dann teilen sie den gewählten Raum, und ein Favorit spielt in diesem Raum:

```yaml
- type: custom:zonata-rooms-card
  link: handy
- type: custom:zonata-card
  link: handy
  layout: medium
- type: custom:zonata-favorites-card
  link: handy
```

- Die Auswahl steht im Browser: Handy und Tablet behalten jeweils ihren eigenen Raum, auch nach dem Neuladen.
- Solange eine verbundene Raum-Karte in der Ansicht ist, blendet die Hauptkarte Raumliste und „Gruppieren“ aus, neben einer Favoriten-Karte Reiter und Schnellzugriff. `show_rooms`, `show_favorites` und `show_group` auf `true` behalten sie (für `show_group` auch der Editor-Schalter „Gruppieren-Symbol behalten, auch mit verbundener Raum-Karte“).
- Beim Hinzufügen schlägt die Kartenauswahl den `link` einer Hauptkarte in derselben Ansicht vor.

### Raum-Karte

`custom:zonata-rooms-card`

- `style: chips` (Standard): eine Leiste zum Wischen. Das Gruppieren-Symbol am Ende öffnet „Räume gruppieren“ für den gewählten Raum. Langes Drücken auf einen Raum (oder Rechtsklick, Kontextmenü-Taste, Umschalt+F10) öffnet es mit diesem Raum als Hauptraum.
- `style: list`: eine Zeile mit dem gewählten Raum, seinem Zustand und „x aktiv“. Ein Tipp öffnet die ganze Liste über den Karten darunter, mit „Gruppieren“ und auf Wunsch „Alle Räume pausieren“. Die Karte bleibt eine Zeile hoch. `collapsed: false` zeigt die Liste immer offen.

![Aufgeklappte Raum-Liste](https://raw.githubusercontent.com/LufakoHA/zonata/main/docs/images/rooms-list.png)

### Favoriten-Karte

`custom:zonata-favorites-card`

- `style: grid` (Standard) oder `style: row` (wischen). Die Zahl der Kacheln richtet sich nach Breite und Höhe.
- Ein Tipp spielt den Favoriten im verbundenen Raum. Der laufende trägt ein Play-Zeichen.
- Ist der Raum kein Sonos-Lautsprecher, erklärt die Karte, warum es keine Favoriten gibt.

### Einstellungen der Begleitkarten

| Schlüssel                | Karte                   | Standard                          | Bedeutung                                     |
| ------------------------ | ----------------------- | --------------------------------- | --------------------------------------------- |
| `link`                   | beide                   | –                                 | Name der Verbindung, bis 50 Zeichen           |
| `style`                  | beide                   | `chips` / `grid`                  | `chips` oder `list` / `grid` oder `row`       |
| `entities`, `names`      | Räume                   | wie Hauptkarte                    | Räume in Reihenfolge, Anzeigenamen            |
| `show_model`             | Räume                   | wie Hauptkarte                    | Lautsprechermodell in der Liste               |
| `show_group`             | Räume                   | verbunden `true`, sonst `false`   | Symbol, langes Drücken, „Gruppieren“ in Liste |
| `show_pause_all`         | Räume, `list`           | `false`                           | Knopf „Alle Räume pausieren“                  |
| `collapsed`              | Räume, `list`           | `true`                            | eine Zeile; `false` hält die Liste offen      |
| `title`                  | Räume `list`, Favoriten | „Räume & Gruppen“ / keine         | Überschrift                                   |
| `quick_access_favorites` | Favoriten               | wie Hauptkarte                    | Favoriten in eigener Reihenfolge              |
| `quick_access_count`     | Favoriten               | so viele, wie passen              | feste Zahl, 1–24                              |
| `show_favorite_images`   | Favoriten               | wie Hauptkarte                    | `false` lädt keine Bilder                     |
| `show_names`             | Favoriten               | wie Hauptkarte, sonst `false`     | Namen unter den Kacheln                       |
| `marquee`, `colors`      | beide                   | wie Hauptkarte                    | Lauftext, eigene Farben                       |

Was eine Begleitkarte nicht selbst angibt, übernimmt sie einzeln von der verbundenen Hauptkarte.

Kleinste Größen im Abschnitte-Layout (Spalten × Zeilen): Raumleiste und Favoriten 3 × 1, zugeklappte Liste 6 × 1, offene Liste 6 × 2 plus eine Zeile je Knopf.

## Grenzen

- **Einschlaftimer:** Home Assistant meldet nicht, ob ein Timer läuft. Die Karte zeigt deshalb keine Restzeit. Ein neuer Timer ersetzt einen laufenden.
- **Verbundene Karten** wirken nur innerhalb derselben Dashboard-Ansicht. Der gemerkte Raum gilt auch in anderen Ansichten mit demselben `link`.
- **„Läuft“ bei Favoriten** vergleicht Namen mit Sender und Playlist, die Sonos meldet. Alben und einzelne Titel werden nicht markiert.
- **Favoriten** anlegen, umbenennen und löschen geht nur in der Sonos-App.
- **Musikdienste** wie Spotify nennt Home Assistant meist nicht, die Karte kann sie daher nicht anzeigen.
- **Mini-Ansicht:** kein Springen im Titel; dafür die volle Ansicht öffnen.
- Nicht enthalten: Warteschlange, Wecker, Durchsuchen der Musikbibliothek und Einrichtung von Lautsprechern.

## Datenschutz

Die Karte spricht nur mit Home Assistant. Sie lädt keine Schriften, Skripte oder anderen Dateien aus dem Internet und liest oder speichert nie die Anmeldung.

Eine abschaltbare Ausnahme: Home Assistant leitet die Bilder der Sonos-Favoriten nicht weiter. Um sie zu zeigen, lädt der Browser sie direkt vom Musikdienst oder vom Lautsprecher; dieser erfährt dabei die IP-Adresse. `show_favorite_images: false` schaltet das ab; die Kacheln zeigen dann den Namen des Favoriten.

## Sicherheit

Sicherheitsprobleme bitte privat melden, siehe [SECURITY.md](SECURITY.md).

## Entwicklung

Nötig sind Node.js 22.12 oder neuer, Gitleaks und Google Chrome (nur für Browserprüfungen und Bildschirmfotos).

```sh
npm ci
git config core.hooksPath .githooks   # Prüfung auf Geheimnisse und private Angaben vor jedem Commit
npm run dev                           # Vorschau unter http://127.0.0.1:5190/
npm run check                         # Linter, Tests, Build, Bundle- und Datenschutzprüfung
npm run check:history                 # Datenschutzprüfung jeder Fassung jeder Datei aller Commits
npm run check:layout                  # Größen und Bedienelemente in Chrome (-- webkit für Safari)
npm run screenshots                   # Bilder nach screenshots/
npm run images                        # Bilder der README nach docs/images/
```

Die Vorschau nutzt nachgestellte Daten mit Beispielnamen und verbindet sich nie mit Home Assistant. Änderungen stehen in [CHANGELOG.md](CHANGELOG.md), jede Funktion ist in [docs/FUNKTIONEN.md](docs/FUNKTIONEN.md) beschrieben.

## Lizenz

[MIT](LICENSE). Die enthaltene Bibliothek [Lit](https://lit.dev) steht unter BSD-3-Clause, siehe [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

---

Sonos ist eine Marke von Sonos, Inc. Dieses Projekt steht in keiner Verbindung zu Sonos, Inc. und wird von Sonos weder unterstützt noch empfohlen.
