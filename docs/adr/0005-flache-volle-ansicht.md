# ADR 0005: Flache volle Ansicht und Einzelregler im Popover

- Status: angenommen mit Auftrag 6, 21.12.2026 (Test von Auftrag 5)

## Frage

Bei 800 px Breite war die volle Ansicht rund 1150 px hoch, und bei fester Höhe nahm das Cover den ganzen Platz ein. Wie bleibt die Bedienung ohne Scrollen sichtbar?

## Entscheidung

- **Zweispaltig ab 460 px Platz für die Wiedergabe.** Gemessen wird der Bereich neben der Raumliste, nicht die Karte (eigener Container `player`). Die Abfrage im Stil steht auf 420 px, weil Container-Abfragen den Innenabstand nicht mitzählen; mit 460 px war die Karte zwischen 762 und 785 px Breite versehentlich einspaltig und über 840 px hoch. Rechts vom Cover brauchen fünf Knöpfe mit je 44 px Klickfläche etwa 235 px, dazu 150 px Cover und die Abstände. Telefone im Hochformat bleiben darunter und damit einspaltig.
- **Raumliste links erst ab 760 px** (vorher 720 px), damit daneben immer Platz für zwei Spalten ist.
- **Mindesthöhe 560 px neben der Raumliste**, damit dort etwa fünf Räume Platz haben. Eine begrenzte Höhe geht vor.
- **Das Cover gibt bei wenig Höhe zuerst nach.** Bis 96 px schrumpft es allein über CSS (Flexbox), auch im Fenster und bei `max_height`. Passt die Bedienung dann noch nicht, setzt `src/views/fit.ts` das Attribut `data-tight`: Vorschaubild neben dem Titel (150, 96 oder 56 px), engere Abstände. Gemessen wird immer in der normalen Form, damit die Karte nicht in der engen hängen bleibt.
- **Einzelregler im Popover:** Der Gruppenregler steht allein, ein Pfeil öffnet die Regler der Räume. Das Popover liegt mit der Popover-Funktion des Browsers in der obersten Ebene, weil Karte, Scrollbereich und Fenster sonst etwas abschneiden. Die Lage berechnet `src/controllers/popover.ts`: über dem Regler, sonst darunter, immer im sichtbaren Bereich.
- **Kein Schnellzugriff in der vollen Ansicht**, solange `show_quick_access` nicht `true` ist. Der Reiter „Sonos Favoriten“ zeigt alle.

## Verworfen

- **Enge Form nur mit Container Queries auf die Höhe:** Das verlangt eine vorgegebene Höhe. Bei `height: auto` fiele die Karte zusammen.
- **Popover mit `popover="auto"`:** Es schließt beim Druck auf den Pfeil und öffnet beim Loslassen sofort wieder. Ein Klick neben das Fenster der vollen Ansicht schlösse beides zugleich.

## Folgen

- Unter etwa 430 px Höhe reicht der Platz auch in der engen Form nicht, dann scrollt die Wiedergabe.
- Browser ohne Popover-Funktion (Safari vor 17) zeigen die Einzelregler unter dem Gruppenregler.
- `npm run check:layout` prüft Höhen, sichtbare Bedienung und Lage des Popovers im echten Browser.
