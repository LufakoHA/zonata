# ADR 0006: Grafischer Editor

- Status: angenommen mit Auftrag 6, 21.12.2026; in der Test-Instanz geprüft am 21.12.2026 (HA 2026.12.3)

## Frage

Wie lässt sich die Karte vollständig in Home Assistant einstellen, ohne dass YAML verloren geht und ohne die eine Datei aufzugeben?

## Entscheidung

- **Eigenes Element `zonata-card-editor`** im selben Bundle. Die Felder zeichnet `ha-form` von Home Assistant, damit Auswahl und Farben aussehen wie überall in HA. Die Gruppen sind einfache `<details>`.
- **Nur Geändertes anfassen:** `src/editor/model.ts` vergleicht die Formularwerte mit dem Stand davor. Unbekannte Schlüssel bleiben. Ein ungültiger Zwischenstand, etwa eine halb getippte Zahl, wird nicht gespeichert.
- **Favoriten als eigene Liste** zum Anhaken mit Pfeilen zum Verschieben, weil `ha-form` kein sortierbares Ankreuzen kennt. Pfeile sind auch mit Tastatur und am Handy bedienbar. Gespeichert wird die Kennung.
- **Lautsprecher als eigene Liste** (Auftrag 7): Reihenfolge, Anzeigename und Entfernen stehen in einer Zeile. Der sortierbare Entitätswähler von `ha-form` lässt sich nicht um einen Stift erweitern. Hinzugefügt wird weiter mit dem Entitätswähler von Home Assistant. Ziehen, Pfeiltasten und Umbenennen sind eigener Code ohne zusätzliche Abhängigkeit.
- **Keine eigenen Farben für Felder von Home Assistant:** Der Editor färbt nur seine eigenen Elemente, mit den Farben des Themes.
- **Farben als `#rrggbb` geprüft** und nur als CSS-Variable gesetzt. So kommt kein anderes CSS über die Konfiguration in die Karte.
- **Größe im Sections-Layout:** Mini und mittel schlagen 12 Spalten vor, die volle Ansicht die ganze Breite. `min_rows` verhindert Höhen, bei denen die Bedienung nicht mehr passt.

## Verworfen

- **`getConfigForm` ohne eigenes Element:** kürzer, kann aber die Favoritenliste nicht laden.
- **Editor als nachgeladene Datei:** widerspricht der Regel „genau eine Datei, kein nachgeladener Code“.

## Folgen

- `ha-form` ist keine zugesicherte Schnittstelle. Fehlt es, zeigt der Editor einen Hinweis, das YAML bleibt bearbeitbar.
- Vorschau und Tests nutzen einen einfachen Ersatz (`dev/mock-form.ts`). Aussehen und Verhalten der echten Felder zeigt erst die Test-Instanz. Dort fiel auf: `ha-form` fragt auch für ein Raster ohne Namen nach einer Beschriftung (die Gruppe „Farben“ blieb leer), und Auswahlfelder ohne `required` haben einen Löschen-Knopf. Beides ist behoben, der Ersatz verhält sich beim Raster jetzt wie das Original.
