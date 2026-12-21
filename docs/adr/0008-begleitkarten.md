# ADR 0008: Begleitkarten und ihre Verbindung

- Status: angenommen mit Auftrag 9, 21.12.2026

## Frage

In schmalen Dashboards sollen Raumwahl und Favoriten eigene kleine Karten sein, die sich frei anordnen lassen. Wie erfahren die Karten voneinander, welcher Raum gewählt ist?

## Entscheidung

- `custom:zonata-rooms-card` und `custom:zonata-favorites-card` liegen in derselben Datei wie die Hauptkarte. Eine zweite Ressource ist nicht nötig, und alle Karten einer Seite teilen sich denselben Speicher im Browser.
- Karten mit demselben `link` bilden eine Verbindung. Sie teilt nur eines: den gewählten Raum. Ohne `link` ändert sich nichts.
- Die Auswahl gilt je Browser. Die Entitäts-ID steht im lokalen Speicher unter `zonata-link-<name>`. Ist er gesperrt, gilt die Auswahl bis zum Neuladen.
- Reihenfolge: der zuletzt gewählte Raum, sonst der erste spielende Raum der Hauptkarte. Ein gemerkter Raum gilt nur, solange ihn eine der verbundenen Karten zeigt.
- Begleitkarten übernehmen von der Hauptkarte, was sie nicht selbst angeben: Räume samt Reihenfolge, Namen, Modell, Favoritenbilder, Auswahl der Favoriten, Lauftext und Farben. Jede Einstellung einzeln, eine eigene geht vor.
- Die Hauptkarte blendet Raumliste oder Favoriten aus, solange die passende Begleitkarte auf der Seite ist. `show_rooms: true` und `show_favorites: true` behalten beides.
- Gemeinsames liegt in der Basisklasse `src/base-card.ts`: Räume, Verbindung, Dienstaufrufe mit Rückmeldung, Favoriten und Gruppieren. Die Begleitkarten setzen nur vorhandene Ansichten zusammen.

## Verworfen

- **Hilfsentität in Home Assistant:** Handy und iPad würden sich gegenseitig umschalten, und jeder Wechsel stünde im Verlauf.
- **Ereignisse im Dokument:** Eine Karte, die später dazukommt, kennt den Stand nicht.
- **Verbindung ohne Namen:** Zwei Hauptkarten auf einer Seite ließen sich nicht trennen.

## Folgen

- Verbunden sind nur Karten in derselben Ansicht. Die gemerkte Auswahl gilt auch in anderen Ansichten mit demselben Namen.
- Findet eine Begleitkarte 1,5 Sekunden lang keinen Partner, zeigt sie einen Hinweis und arbeitet für sich weiter.

## Nachtrag: Gruppieren und zugeklappte Liste

- **Gruppieren** gehört zur Raum-Karte, sobald sie verbunden ist: Symbol am Ende der Leiste, langes Drücken auf einen Raum (mit Rechtsklick, Kontextmenü-Taste und Umschalt+F10 als Alternativen) oder Knopf unter der Liste. Die Hauptkarte fragt über die Verbindung, ob eine Raum-Karte es anbietet, und blendet ihr Symbol dann aus. `show_group: true` an der Hauptkarte behält es.
- **Zugeklappte Liste** (`collapsed`, Standard `true`): Die Karte ist eine Zeile hoch (eine Rasterzeile, 56 px) und wächst beim Aufklappen nicht. Die Liste öffnet sich als Popover in der obersten Ebene des Browsers, genau so breit wie die Karte, unter der Zeile oder darüber, wenn unten der Platz fehlt; ist sie länger, scrollt sie. Als verfügbare Höhe zählt nur der sichtbare Bereich unter der Kopfzeile von Home Assistant (`--header-height`) und innerhalb der sicheren Ränder (`env(safe-area-inset-*)`); in einem Fenster über der ganzen Seite nur die sicheren Ränder. Gemessen wird über `scroll-margin` des Popovers, damit der Browser `var()` und `env()` selbst ausrechnet. Klick daneben, Escape, Tab hinaus und die Wahl eines Raums klappen zu.
- **Verworfen:** Wachsen der Karte im Abschnitte-Layout. Home Assistant legt die Höhe über die Zeilen fest; eine Karte, die beim Aufklappen wächst, schiebt alle Karten darunter weg, bei fester Zeilenzahl würde sie abgeschnitten. Wer die Liste immer sehen will, nimmt `collapsed: false`.
