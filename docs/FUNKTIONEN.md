# Funktionen

Stand: Paket D.

## Überblick

- **Raumliste:** alle Sonos-Räume und Gruppen mit Cover, Titel und Zustand.
- **Wiedergabeansicht:** großes Cover mit Schein, Titel, Interpret und Album des gewählten Raums.
- **Wiedergabe steuern:** Play/Pause, Zurück, Weiter, Zufall, Wiederholen, Springen im Titel, alle Räume pausieren.
- **Lautstärke:** Regler und Stumm je Raum, bei Gruppen zusätzlich für alle zusammen.
- **Gruppieren:** Räume zu einer Gruppe verbinden und wieder trennen.
- **Meldungen:** kurze Bestätigungen und Fehler in der Karte.
- **Vorschau:** die Karte ohne Home Assistant ansehen (für die Entwicklung).

Geplant, noch nicht vorhanden: Favoriten, Klang, Einschlaftimer, grafischer Editor. Siehe [KONZEPT.md](KONZEPT.md).

## Raumliste

- **Wozu:** Auf einen Blick sehen, wo was läuft, und einen Raum auswählen.
- **Aufruf:** Ab 720 px Kartenbreite steht die Liste links. Darunter öffnet sie ein Tipp auf „Räume & Gruppen“. Ein Tipp auf einen Raum wählt ihn aus.
- **Beispiele:** Spielen Wohnzimmer und Küche als Gruppe und das Bad allein, steht oben „2 aktiv“ und die Gruppe erscheint als „Wohnzimmer + Küche“.
- **Modell:** Neben dem Zustand steht das Lautsprechermodell, etwa „Pausiert · Era 100“. Heißt der Raum so wie das Modell (Raum „Roam“ mit einer Roam), entfällt es, ohne Rücksicht auf Groß- und Kleinschreibung. `show_model: false` blendet es überall aus.
- **Einstellungen:** `entities`, `title`, `show_model`, siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/rooms.ts` liest Register und `group_members`, `src/views/room-list.ts` zeichnet. Der erste Eintrag in `group_members` ist der Koordinator. Siehe [KONZEPT.md](KONZEPT.md).
- **Rechte und Grenzen:** nur lesend. Beim Öffnen ist der erste spielende Raum gewählt. Die Auswahl gilt, bis die Seite neu geladen wird. Ist nur ein Teil einer Gruppe konfiguriert, zeigt die Karte trotzdem die ganze Gruppe.
- **Fehlerbilder:**
  - „Keine Sonos-Lautsprecher gefunden“: Die Sonos-Integration fehlt, oder alle Player sind ausgeblendet.
  - „Nicht verfügbar“: Der Lautsprecher ist aus, oder die Entität in `entities` gibt es nicht.

## Wiedergabeansicht

- **Wozu:** Zeigt, was im gewählten Raum läuft.
- **Aufruf:** immer sichtbar. Ab 1080 px Kartenbreite stehen die Angaben neben dem Cover, sonst darunter.
- **Beispiele:** Bei Radio steht der Sender als kleine Marke unter dem Titel. Läuft nichts, steht dort „Es läuft nichts“.
- **Einstellungen:** Farben, siehe unten.
- **Aufbau:** `src/data/media.ts` liest die Attribute des Koordinators, `src/views/player.ts` zeichnet. Der Schein ist das weichgezeichnete Cover.
- **Rechte und Grenzen:** nur lesend. Musikdienste wie Spotify nennt Home Assistant meist nicht, daher fehlt diese Angabe.
- **Fehlerbilder:** Statt des Covers ein Notensymbol: Es gibt kein Cover, oder es lässt sich nicht laden.

## Wiedergabe steuern

- **Wozu:** Musik im gewählten Raum oder in der gewählten Gruppe steuern.
- **Aufruf:** Knöpfe und Balken unter dem Titel. „Alle Räume pausieren“ steht unter der Raumliste.
- **Beispiele:**
  - Tipp auf „Weiter“ bei „Wohnzimmer + Küche“: Beide Räume springen zum nächsten Titel.
  - Balken auf 2:30 ziehen und loslassen: Der Titel läuft ab 2:30 weiter.
  - Mehrmals auf „Wiederholen“: aus → alle Titel → ein Titel → aus. Ein Punkt unter dem Symbol heißt „an“, die 1 steht für „ein Titel“.
- **Einstellungen:** keine.
- **Aufbau:** `src/data/playback.ts` entscheidet, welche Knöpfe aktiv sind, `src/views/controls.ts` zeichnet. Dienste: `media_player.media_play`, `media_pause`, `media_previous_track`, `media_next_track`, `shuffle_set`, `repeat_set`, `media_seek`, immer an den Koordinator. Zwischen den Meldungen von Home Assistant zählt die Karte die Position selbst weiter.
- **Rechte und Grenzen:** schreibend, ohne Rückfrage. Gesperrt sind Knöpfe, die ohne Wirkung blieben: alle, wenn nichts geladen ist oder der Fernsehton läuft; bei Programm ohne Dauer (Radio, Line-in) alle außer Play/Pause. Radio zeigt „Live“ statt des Balkens. „Alle Räume pausieren“ betrifft nur die Räume dieser Karte.
- **Fehlerbilder:**
  - Ein Knopf ist blass: Er hätte gerade keine Wirkung, siehe oben.
  - Die Zeit weicht um einige Sekunden ab: Die Uhr des Geräts und die von Home Assistant gehen verschieden.

## Lautstärke

- **Wozu:** Räume lauter, leiser oder stumm stellen, einzeln oder als Gruppe.
- **Aufruf:** Regler unter den Wiedergabeknöpfen. Das Lautsprecher-Symbol schaltet stumm und wieder laut. Bei Gruppen steht oben „Gruppenlautstärke“, darunter jeder Raum.
- **Beispiele:**
  - Wohnzimmer 60 %, Küche 20 %, die Gruppe steht also auf 40 %. Gruppe auf 30 %: Wohnzimmer 45 %, Küche 15 %.
  - Gruppe auf 80 %: Das Wohnzimmer bleibt bei 100 % stehen, die Küche geht auf 60 %. So stimmt der Durchschnitt.
- **So rechnet die Gruppe:**
  - **Anzeige:** Durchschnitt der hörbaren Räume.
  - **Raum auf 0:** zählt nicht mit und bleibt auf 0. Laut wird er über seinen eigenen Regler.
  - **Alle auf 0:** War es die Karte, stellt sie das alte Verhältnis wieder her (bis zum Neuladen). Sonst bekommen alle denselben Wert.
  - **Stummer Raum:** zählt nicht mit, zieht aber im selben Verhältnis mit und bleibt stumm. Nach dem Einschalten passt er wieder zu den anderen. Ausnahme: Stehen alle hörbaren Räume auf 0, bleibt sein Wert unverändert, bis einer wieder hörbar ist.
  - **Runden:** Ein leiser Raum fällt erst auf 0, wenn die ganze Gruppe auf 0 steht.
- **Einstellungen:** keine.
- **Aufbau:** `src/data/volume.ts` rechnet, `src/controllers/volume.ts` sendet, `src/views/volume.ts` zeichnet. Dienste: `media_player.volume_set` je Raum, `media_player.volume_mute` für alle betroffenen Räume zusammen. Beim Ziehen geht je Raum höchstens alle 0,2 Sekunden ein Aufruf hinaus, der letzte Wert immer.
- **Rechte und Grenzen:** schreibend, ohne Rückfrage. Der Stumm-Knopf der Gruppe schaltet alle stumm. Sind schon alle stumm, schaltet er alle ein. Nicht erreichbare Räume haben keinen Regler.
- **Fehlerbilder:** Der Regler springt nach etwa fünf Sekunden zurück: Der Lautsprecher hat den Wert nicht übernommen. Nach einem Fehler springt er sofort zurück.

## Gruppieren

- **Wozu:** Dieselbe Musik in mehreren Räumen hören.
- **Aufruf:** Knopf „Gruppieren“ oben rechts. Er erscheint nur, wenn mindestens zwei Räume erreichbar sind.
- **Beispiele:**
  - „Wohnzimmer + Küche“ ist gewählt, Haken bei „Bad“: Das Bad spielt mit. Was dort lief, endet.
  - „Alle auswählen“: Alle erreichbaren Räume kommen dazu.
  - „Gruppierung aufheben“: Alle Räume außer dem Hauptraum verlassen die Gruppe. Andere Gruppen im Haus bleiben bestehen.
- **Einstellungen:** Zur Wahl stehen die Räume aus `entities`, siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/grouping.ts`, `src/views/grouping.ts`, gemeinsames Fenster in `src/views/dialog.ts`. Dienste: `media_player.join` an den Hauptraum (Koordinator), `media_player.unjoin` an die Räume, die gehen.
- **Rechte und Grenzen:** schreibend, ohne Rückfrage. Der Hauptraum lässt sich nicht abwählen. Gehört ein Raum zu einer anderen Gruppe, steht das dabei; ein Haken holt nur ihn herüber. Während eine Änderung läuft, nimmt das Fenster keine zweite an. Die Regler im Fenster ändern nur den jeweiligen Raum.
- **Fehlerbilder:**
  - „wird hinzugefügt …“ bleibt einige Sekunden stehen: Sonos gruppiert einen Raum nach dem anderen.
  - Der Haken springt zurück: Die Änderung ist gescheitert, die Meldung nennt den Grund.

## Meldungen

- **Wozu:** Bestätigt Aktionen, deren Wirkung man leicht übersieht, und zeigt Fehler.
- **Aufruf:** erscheint von selbst oben in der Karte, bei offenem Fenster unten im Fenster, Bestätigungen 3,5 Sekunden, Fehler 7 Sekunden.
- **Beispiele:** „Zufallswiedergabe an“, „Alle Räume pausiert“.
- **Einstellungen:** keine.
- **Aufbau:** `src/controllers/toast.ts`, `src/controllers/confirm.ts`. Eine Bestätigung erscheint erst, wenn Home Assistant den neuen Zustand meldet.
- **Rechte und Grenzen:** Den Fehlertext liefert Home Assistant, oft auf Englisch. Bei „Zurück“ und „Weiter“ prüft die Karte die Wirkung nicht.
- **Fehlerbilder:**
  - „Das hat nicht geklappt.“ mit Zusatz: Home Assistant hat den Aufruf abgelehnt.
  - „Keine Rückmeldung vom Lautsprecher.“: Fünf Sekunden lang kam kein neuer Zustand. Der Lautsprecher hat den Befehl abgelehnt oder meldet sich verspätet.

## Konfiguration

```yaml
type: custom:zonata-card
title: Musik
entities:
  - media_player.wohnzimmer
  - media_player.kueche
```

| Schlüssel | Standard | Bedeutung |
|---|---|---|
| `entities` | alle gefundenen Sonos-Player | Räume in der gewünschten Reihenfolge |
| `title` | „Räume & Gruppen“ | Überschrift der Raumliste |
| `show_model` | `true` | `false` blendet das Lautsprechermodell in Liste, Kopfzeile und Gruppenfenster aus |

Die Farben kommen aus dem HA-Theme. Eigene Werte setzt man im Theme über diese Variablen:

| Variable | Standard (Theme, dann Vorlage) | Wirkung |
|---|---|---|
| `zonata-surface` | `ha-card-background`, `card-background-color`, `#16161a` | Hintergrund |
| `zonata-raised` | `secondary-background-color`, `#1f1f24` | gewählter Raum, Marken |
| `zonata-border` | `divider-color`, `#2e2e36` | Rahmen und Trennlinien |
| `zonata-text` | `primary-text-color`, `#ffffff` | Text |
| `zonata-text-muted` | `secondary-text-color`, `#9494a0` | Nebentext |
| `zonata-accent` | `primary-color`, `#e2c07d` | Laufanzeige, Auswahl, Fokus |
| `zonata-glow-opacity` | `0.42` | Stärke des Scheins, `0` schaltet ihn aus |
| `zonata-radius` | `16px` | Eckenradius, das Cover nutzt den doppelten Wert |

Die Oberfläche ist bei deutscher HA-Sprache deutsch, sonst englisch.

## Vorschau

- **Wozu:** Die Karte ohne Home Assistant und ohne Lautsprecher ansehen.
- **Aufruf:** im Projektordner `npm run dev`, dann `http://127.0.0.1:5190/` im Browser öffnen. Beenden mit Strg+C.
- **Beispiele:** `http://127.0.0.1:5190/?width=390&theme=light&lang=en` zeigt die helle Handy-Ansicht auf Englisch.
- **Einstellungen:** Auswahlfelder für Breite, Farben, Sprache, Dienste und Modell (entspricht `show_model`). „Dienste“ stellt langsame Antworten, einen Lautsprecher ohne Reaktion und Fehler nach. Neu laden setzt alles zurück.
- **Aufbau:** `dev/`, mit nachgestellten Daten aus `dev/mock-hass.ts` und nachgestellten Diensten aus `dev/simulator.ts`.
- **Rechte und Grenzen:** nur am eigenen Rechner erreichbar, keine Verbindung zu Home Assistant, kein Teil des Bundles.
- **Fehlerbilder:** „Port 5190 is already in use“: Es läuft schon eine Vorschau.

## Schnellreferenz

| Aufruf | Wirkung |
|---|---|
| Tipp auf einen Raum | Raum auswählen |
| Tipp auf „Räume & Gruppen“ (schmale Karte) | Liste auf- und zuklappen |
| Play/Pause, Zurück, Weiter, Zufall, Wiederholen | steuert Raum oder Gruppe |
| Balken ziehen | im Titel springen |
| Regler „Lautstärke“ oder „Gruppenlautstärke“ | Lautstärke stellen |
| Lautsprecher-Symbol | stumm schalten, wieder einschalten |
| „Gruppieren“ | Fenster zum Verbinden und Trennen öffnen |
| Escape, „Fertig“ oder Klick neben das Fenster | Fenster schließen |
| „Alle Räume pausieren“ | pausiert jeden spielenden Raum der Karte |
| `npm run dev` | Vorschau starten |
| `npm run check` | alle Prüfungen außer Gitleaks |
| `npm run check:secrets` | Gitleaks über alle Commits |
| `npm run screenshots` | Bilder nach `screenshots/`, mit `-- b-` nur die eines Pakets |
