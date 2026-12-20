# ADR 0001: Technik und Datenwege

- Status: angenommen mit Auftrag 1, 20.12.2026
- Grundlage: Quelltext der Sonos-Integration (Home Assistant Core, `master`) und Entwicklerdokumentation, Stand 20.12.2026

## Technik

**Entscheidung:** Lit 3, TypeScript 6, Vite 8 (Bundle, Vorschau) und Vitest (Tests).

- Lit nutzt auch das HA-Frontend. Es ist klein und passt zu Custom Elements.
- Vite deckt Bundle, Vorschauserver und Testkonfiguration mit einem Werkzeug ab. Rollup allein bräuchte dafür mehrere Zusätze.
- TypeScript 7 wird von `typescript-eslint` noch nicht unterstützt, daher 6.
- Die wenigen benötigten HA-Typen stehen in `src/types.ts`. Eine Hilfsbibliothek wie `custom-card-helpers` entfällt.
- Bildschirmfotos macht `playwright-core` mit dem installierten Chrome, ohne eigenen Browser-Download.

**`hass`-Eigenschaft:** Die Entwicklerdokumentation empfiehlt inzwischen Kontexte (`context-request`). Das Frontend übergibt Karten weiterhin `hass` mit aktuellen Zuständen. Die Karte nutzt `hass`, weil es auch in älteren Versionen funktioniert. Der Zugriff liegt an einer Stelle und kann später umgestellt werden.

**Layout:** Container Queries statt ResizeObserver, also ohne Code. In der Abschnittsansicht belegt die Karte standardmäßig die volle Breite und bestimmt ihre Höhe selbst.

## Favoriten

| Weg | Vorteile | Nachteile |
|---|---|---|
| **A: Medienbrowser** (`media_player/browse_media`) | immer verfügbar, mit Bild, Art und eindeutiger Kennung | zwei Ebenen, also mehrere Anfragen; Arten, die die Integration nicht kennt, fehlen; keine Meldung bei Änderungen |
| **B: Favoriten-Sensor** (`items`) | eindeutige Kennung, meldet Änderungen | standardmäßig deaktiviert, keine Bilder, keine Art |
| **C: `source_list` des Players** | immer verfügbar, vollständig, meldet Änderungen | nur Titel; doppelte Titel sind nicht abspielbar |

**Entscheidung:** A ist der Hauptweg. C ergänzt Favoriten, die in A fehlen, und zeigt Änderungen an (dann lädt die Karte A neu). Abgespielt wird über `play_media` mit `favorite_item_id`, bei Einträgen nur aus C über `select_source`. B wird nicht gebraucht, damit muss niemand einen Sensor aktivieren.

## Klang & EQ

**Entscheidung:** Suche über `hass.entities`: gleiche `device_id` wie der Player, `platform: sonos`, fester `translation_key` und passende Domäne.

- Das ist unabhängig von Entitätsnamen, Sprache und Umbenennungen.
- Ob ein Gerät eine Soundbar ist, ergibt sich aus den vorhandenen Entitäten, nicht aus einer Modellliste.
- Ausweichweg: manuelle Zuordnung je Raum in der Konfiguration.

## Folgen

- Ändert die Integration einen `translation_key`, fehlt der Regler, bis die Karte angepasst ist. Die manuelle Zuordnung überbrückt das.
- Favoriten brauchen beim ersten Öffnen mehrere Anfragen. Sie werden zwischengespeichert.

Umgesetzt werden Favoriten in Paket E und Klang in Paket F.
