# ADR 0002: Bilder der Favoriten

- Status: angenommen mit Auftrag 2, 20.12.2026. Umgesetzt in Paket E (Einstellung `show_favorite_images`)
- Grundlage: Quelltext von Home Assistant Core (`master`), gelesen am 20.12.2026, nicht an echten Geräten geprüft

## Frage

Kann Home Assistant die Favoritenbilder über seinen eigenen Bildproxy ausliefern, damit der Browser keine fremden Server anspricht?

## Befund: nein

- Den Proxy gibt es: `/api/media_player_proxy/<Player>/browse_media/<Art>/<Kennung>`. Er ruft `async_get_browse_image` der Integration auf.
- Die Sonos-Integration beantwortet dort nur die Arten `album`, `artist` und `track`. Für `favorite_item_id` liefert sie nichts, der Proxy antwortet mit 404.
- Beim Auflisten der Favoriten ist `is_internal=True` fest eingetragen. Deshalb enthält `thumbnail` immer die ursprüngliche Adresse, auch bei Zugriff von außen.
- Der Umweg über die Art `track` scheidet aus: Er braucht die Adresse des Titels, und die nennen die Favoriten nicht.

Das Cover der **laufenden** Wiedergabe (`entity_picture`) ist davon nicht betroffen.

## Entscheidung

- Die Karte lädt Favoritenbilder direkt von der gemeldeten Adresse (Musikdienst oder Lautsprecher).
- Eine Einstellung schaltet das ab, Standard ist an. Abgeschaltet entsteht keine Anfrage.
- Relative Adressen laufen über Home Assistant und bleiben auch dann erlaubt.
- Zugelassen sind nur `http`, `https` und Pfade auf Home Assistant. `javascript:`, `data:`, `blob:` und Ähnliches werden verworfen, ebenso beim Cover der laufenden Wiedergabe.
- Ohne Bild, bei Ladefehlern und abgeschaltet steht ein neutraler Platzhalter.

## Folgen

- Der Musikdienst sieht beim Öffnen der Favoriten die Internetadresse des Geräts. Das kommt ins README.
- Läuft Home Assistant über `https`, kann der Browser `http`-Bilder vom Lautsprecher blockieren. Dann erscheint der Platzhalter.
- Liefert die Integration später Proxy-Adressen, nutzt die Karte sie ohne Änderung.
