# ADR 0003: Kartenhöhe und Scrollen

- Status: angenommen mit Auftrag 4, 21.12.2026 (Fehler aus dem Test von Paket E)

## Frage

Der Reiter „Sonos Favoriten“ machte die Karte je nach Anzahl der Favoriten höher, das Dashboard sprang. Wie bleibt die Höhe gleich, ohne sie zu messen oder fest vorzugeben?

## Entscheidung

- **Die Wiedergabe gibt die Höhe vor.** Sie bleibt auch auf dem Reiter „Sonos Favoriten“ im Dokument, unsichtbar (`visibility: hidden`) und gesperrt (`inert`). Die Favoriten liegen als Ebene mit `position: absolute` darüber und scrollen. So stimmt die Höhe bei jeder Breite und jedem Inhalt, ohne JavaScript-Messung.
- **Die Raumliste** hat auf breiten Karten mit `contain: size` keine eigene Höhe und scrollt. Auf schmalen Karten liegt die aufgeklappte Liste über der Wiedergabe. Der Knopf darüber hat dafür eine feste Höhe von 56 px.
- **Feste Höhe:** `height: <px>` setzt die Höhe von `ha-card`; dann scrollt auch die Wiedergabe. `min-height` und `max-height` von 100 % lassen im Sections-Raster die Zelle gewinnen. `getGridOptions` schlägt passende Zeilen vor. `max_height` begrenzt die automatische Höhe.
- **Scrollen ohne Balken:** `scrollbar-width: none`. Eine Maske blendet den Rand aus, wenn es weitergeht. Ob es weitergeht, prüft `src/views/scroll-fade.ts` beim Scrollen, nach jedem Zeichnen und bei Größenänderung. Der obere Rand der Wiedergabe ist immer weich, damit der Schein hinter dem Cover nicht hart abgeschnitten wird.

## Verworfen

- **Höhe beim Reiterwechsel messen und festhalten:** Das versagt, wenn sich die Breite ändert oder der Schnellzugriff später lädt.
- **Feste Standardhöhe:** Sie passt nicht zu allen Breiten und Inhalten und widerspricht „Höhe automatisch“.
- **Fenster (Gruppieren, Klang & EQ, Timer) in die Karte verlegen:** Sie liegen als Dialog über der Seite und ändern die Kartenhöhe ohnehin nicht. Sie bekommen nur dasselbe Scrollen ohne Balken.

## Folgen

- Die Wiedergabe wird auf dem Favoriten-Reiter weiter gezeichnet (unsichtbar). Der Aufwand ist gering, Bilder sind schon geladen.
- Auf dem Handy ist die Wiedergabe mit Schnellzugriff sehr hoch. Damit ist auch die Favoritenliste hoch, und die aufgeklappte Raumliste lässt viel Fläche frei. `max_height` begrenzt das. Eine kompaktere Kopfzeile folgt in Paket I (umgesetzt mit Auftrag 5, siehe ADR 0004).
- Geprüft wird die Höhe im echten Browser mit `npm run check:layout`, weil happy-dom kein Layout berechnet. Die Unit-Tests prüfen den Aufbau dahinter.
