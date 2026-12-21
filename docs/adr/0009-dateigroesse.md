# ADR 0009: Grenze für die Dateigröße

- Status: angenommen mit Auftrag 9, 21.12.2026

## Frage

Das Bundle stand bei 48,9 von 50 kB gzip. Was lässt sich sparen, und welche Grenze gilt mit den Begleitkarten?

## Messung

| Stand | roh | gzip |
| --- | --- | --- |
| vor Auftrag 9 | 175,2 kB | 48,9 kB |
| CSS und HTML beim Bauen gekürzt | 155,1 kB | 45,3 kB |
| mit beiden Begleitkarten samt Editor | 170,2 kB | 49,5 kB |

- Der Bündler ließ CSS und HTML mit Einrückung und Kommentaren stehen. `scripts/minify-templates.ts` kürzt sie beim Bauen, ohne neue Abhängigkeit.
- Ungenutzte Stile, Texte oder Exporte gab es nicht. Einzige Laufzeit-Abhängigkeit ist Lit.
- Nicht gemacht: private Namen im Code kürzen. Lit findet Eigenschaften über ihren Namen, das Risiko steht in keinem Verhältnis zum Gewinn.

## Entscheidung

Die Grenze ist **60 kB gzip**. Das lässt rund 10 kB für Korrekturen und Funktionen nach Version 1.0. Eine Datei dieser Größe lädt im Heimnetz ohne spürbare Wartezeit und liegt danach im Zwischenspeicher. Der untere Wert des Vorschlags (60 bis 65 kB) reicht, weil die Begleitkarten nur 4,2 kB kosten.

## Folgen

- `scripts/check-bundle.mjs` bricht über 60 kB ab. Eine höhere Grenze braucht eine neue Entscheidung.
- Die Browserprüfungen laufen mit den gekürzten Vorlagen, damit sie denselben Stand prüfen wie das Bundle.
