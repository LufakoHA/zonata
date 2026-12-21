# ADR 0007: Größen im Abschnitte-Layout

- Status: angenommen mit Auftrag 8, 21.12.2026 (Test von Auftrag 7 im echten Dashboard)

## Frage

Im Abschnitte-Layout wählt man Spalten und Zeilen. Bei 6 × 7 fehlte der Raumname, Knöpfe ragten aus der Karte, und unten blieb viel Fläche leer. Kleiner ging die Karte nicht. Wie passt sie sich jeder Größe an?

## Entscheidung

- **Mindestgrößen nach Messung** (`getGridOptions`): `mini` 3 × 2, `medium` 6 × 4, `full` 8 × 7 (Spalten × Zeilen). `auto` darf so klein werden wie `mini`.
- **`auto` wählt nach Messung eine Stufe kleiner:** voll → mittel → mini. Die Karte zeichnet die Ansicht, `fit.ts` prüft, ob die Bedienung in der engsten Form hineinpasst. Passt sie nicht, merkt sich die Karte Ansicht und Größe und zeigt die nächstkleinere. Zurück geht es erst, wenn die Karte mehr als 20 px größer wird. Eine fest gewählte Ansicht bleibt stehen.
- **Kopfzeile:** Der Name hat Vorrang. Aus „2 aktiv“ wird die Zahl, dann entfällt sie. Unter 340 px Kartenbreite rücken die Symbole in ein Menü „⋯“; unter 300 px auch der Pfeil zur vollen Ansicht. Die Schwellen hängen an der Breite und nicht am Namen, damit Knöpfe beim Raumwechsel nicht springen.
- **Knöpfe:** Sie rücken zusammen und werden kleiner, aber nie kleiner als 44 px. Unter 238 px Breite passen keine fünf mehr, dann entfallen Zufall und Wiederholen ganz.
- **Zu viel Höhe:** Das Cover wächst, erst neben dem Titel, bei genug Platz groß darüber. Der Rest verteilt sich gleichmäßig.
- **Mini in sehr kleinen Größen:** Zwei Zeilen zeigen Name und Bedienung ohne Kopfzeile. Drei Spalten zeigen nur Name, Cover, Titel und Play; alles Weitere öffnet das Cover oder „⋯“.

## Verworfen

- **Feste Mindesthöhen je Ansicht im Code:** Schriftgröße, Theme und Inhalt (Radio ohne Fortschritt) ändern die nötige Höhe. Messen stimmt immer.
- **Knöpfe unter 44 px:** Sie wären am Handy schwer zu treffen.
- **Ein Cover hinter der ganzen Karte bei drei Spalten:** Text auf beliebigen Bildern ist nicht verlässlich lesbar.

## Folgen

- `scripts/check-sections.mjs` prüft im echten Browser alle Spalten bis 12 und alle Zeilen bis 12 ab der Mindestgröße, in Abschnitten von 320, 374, 500 und 1016 px: nichts ragt heraus, nichts überlappt, Bedienung sichtbar, keine große Leerfläche. Nur wenn das Cover schon die ganze Breite füllt (schmal und sehr hoch), bleibt Luft zwischen den Teilen.
- Die Vorschau stellt Spalten, Zeilen und Abschnittsbreite nach (`columns`, `rows`, `section`).
