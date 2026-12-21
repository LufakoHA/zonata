# ADR 0004: Ansichten voll, mittel, mini und das Fenster der vollen Ansicht

- Status: angenommen mit Auftrag 5, 21.12.2026 (Test von Auftrag 4 im echten Dashboard am iPhone)

## Frage

Am iPhone nahm die Karte fast die halbe Seite ein: Kopf, Werkzeugzeile, Reiter, großes Cover, Titel, Fortschritt, Steuerung, Lautstärke, sechs große Favoriten. Wie wird sie im Dashboard kompakt, ohne Funktionen zu verlieren?

## Entscheidung

- **Drei Ansichten:** `full` (wie bisher), `medium` (etwa 380 px hoch) und `mini` (etwa 195 px hoch). `layout: auto` wählt nach der Kartenbreite: unter `layout_breakpoint` (Standard 600 px) `medium`, sonst `full`. Telefone im Hochformat liegen immer darunter, breite Dashboards darüber.
- **Die volle Ansicht öffnet sich als Fenster** (`<dialog>` mit `showModal`) über der Seite. Darin steckt dieselbe volle Ansicht wie in der Karte, keine zweite Fassung. Das Fenster ist höchstens so groß wie die sichtbare Fläche (`100dvh` abzüglich der sicheren Ränder), der Inhalt scrollt innen wie bei fester Kartenhöhe (ADR 0003). Schließen: X, Escape, Tipp daneben, nach unten wischen.
- **Die Seite dahinter scrollt nicht:** Beim Öffnen setzt die Karte `overflow: hidden` auf `html` und `body` und stellt die alten Werte beim Schließen wieder her, auch wenn das Fenster verschwindet, weil die Karte breit genug für die volle Ansicht wird. Scrollbereiche im Fenster haben `overscroll-behavior: contain`.
- **Fenster aus den kompakten Ansichten:** Die Raumliste ist dort ein eigenes Fenster mit „Gruppieren“ und „Alle Räume pausieren“. Klang & EQ und Timer öffnen dasselbe Fenster wie bisher. Aus dem Fenster der vollen Ansicht öffnet es sich darüber.
- **Breite messen ohne Schleife:** Ein ResizeObserver beobachtet ein Element ohne Höhe statt der Karte. Wechselt die Ansicht, ändert sich die Kartenhöhe; beim Beobachten der Karte selbst meldete Chrome dann „ResizeObserver loop completed with undelivered notifications“. Zurück zur vollen Ansicht geht es erst 20 px über der Schwelle, damit ein Bildlaufbalken der Seite, der mit der Kartenhöhe kommt und geht, nicht hin und her schaltet.
- **Schmale volle Ansicht:** Die Knöpfe der Kopfzeile zeigen nur ihr Symbol; der Name bleibt als unsichtbarer Text im Knopf (Bildschirmleser) und als Tooltip. Die Kopfzeile bricht nicht um. Der Schnellzugriff zeigt kleine Kacheln nur mit Bild, drei je Reihe; `quick_access_style` wählt Raster, wischbare Reihe oder aus.

## Verworfen

- **Kompakte Ansicht nur per CSS (Container Query):** Mini und mittel haben einen anderen Aufbau (Play-Knopf neben dem Titel, Zurück/Weiter neben der Lautstärke). Nur verstecken und verschieben wäre unübersichtlicher als eine eigene Vorlage.
- **Volle Ansicht durch Aufklappen in der Karte:** Die Karte würde wieder sehr hoch und das Dashboard springen, also genau das, was ADR 0003 verhindert.
- **HA-eigener Dialog (`ha-dialog`) oder `browser_mod`:** fremde Bausteine, deren Aufbau sich mit HA-Versionen ändert; das eingebaute `<dialog>` reicht und funktioniert auch in der Vorschau.
- **Schwelle 720 px wie für die Raumliste:** Auch Tablets im Hochformat bekämen die mittlere Ansicht. 600 px trennt Telefone sicher ab; wer es anders will, stellt `layout_breakpoint` oder `layout` ein.

## Folgen

- Auf breiten Dashboards ändert sich nichts. Ist die Karte am PC schmaler als 600 px (eine Spalte im Sections-Layout), erscheint die mittlere Ansicht; `layout: full` stellt den alten Zustand her.
- In der Mini-Ansicht springt man nicht im Titel; der dünne Balken zeigt nur den Stand. Springen geht in der vollen Ansicht.
- Während das Fenster offen ist, verändert die Karte den Stil von `html` und `body` der Seite. Das ist zeitlich begrenzt und wird zurückgesetzt.
- Geprüft wird im echten Browser mit `npm run check:layout`: Höhe der mittleren und der Mini-Ansicht am Handy, Fenster höchstens Displayhöhe, Seite dahinter gesperrt, einzeilige Kopfzeile, alle Varianten des Schnellzugriffs, keine Konsolenfehler.
