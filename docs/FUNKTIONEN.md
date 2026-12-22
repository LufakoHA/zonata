# Funktionen

Stand: Auftrag 9, 21.12.2026. Mit Auftrag 7 vollständig gegen den Code geprüft, seither je Änderung nachgetragen.

## Überblick

- **Raumliste:** alle Sonos-Räume und Gruppen mit Cover, Titel und Zustand.
- **Wiedergabeansicht:** großes Cover mit Schein, Titel, Interpret und Album des gewählten Raums.
- **Wiedergabe steuern:** Play/Pause, Zurück, Weiter, Zufall, Wiederholen, Springen im Titel, alle Räume pausieren.
- **Lautstärke:** Regler und Stumm, bei Gruppen für alle zusammen und über einen Pfeil je Raum.
- **Gruppieren:** Räume zu einer Gruppe verbinden und wieder trennen.
- **Favoriten:** die Sonos-Favoriten als Kacheln, ein Tipp spielt sie im gewählten Raum.
- **Klang & EQ:** Bass, Höhen und Loudness je Raum, bei Soundbars Nachtmodus und Sprachverbesserung.
- **Einschlaftimer:** Timer mit fester Zeit setzen oder löschen.
- **Meldungen:** kurze Bestätigungen und Fehler in der Karte.
- **Kartenhöhe und Scrollen:** Die Karte springt nicht. Längere Inhalte scrollen in der Karte.
- **Ansichten (voll, mittel, mini):** auf schmalen Karten eine kompakte Ansicht, die volle öffnet sich als Fenster.
- **Begleitkarten:** Raumwahl und Favoriten als eigene kleine Karten, verbunden mit der Hauptkarte.
- **Lauftext:** zu lange Namen und Titel laufen langsam durch, statt abgeschnitten zu werden.
- **Grafischer Editor:** alle Einstellungen in Home Assistant anklicken, ohne YAML.
- **Version und Aktualisierung:** welche Fassung geladen ist, steht in der Browser-Konsole.
- **Prüfungen auf GitHub und Release:** automatische Prüfung jedes Stands, Release mit fertiger Datei für HACS.
- **Vorschau:** die Karte ohne Home Assistant ansehen (für die Entwicklung).
- **Test-Instanz:** die Karte mit einem Befehl in die eigene Test-Instanz ausrollen (für die Entwicklung).


## Raumliste

- **Wozu:** Auf einen Blick sehen, wo was läuft, und einen Raum auswählen.
- **Aufruf:** Ab 760 px Breite der vollen Ansicht steht die Liste links. Darunter öffnet sie ein Tipp auf „Räume & Gruppen“; sie liegt dann über der Wiedergabe, ohne die Karte zu verlängern. Ein Tipp auf einen Raum, ein erneuter Tipp auf „Räume & Gruppen“ oder Escape schließt sie. Ein Tipp auf einen Raum wählt ihn aus.
- **Beispiele:** Spielen Wohnzimmer und Küche als Gruppe und das Bad allein, steht oben „2 aktiv“ und die Gruppe erscheint als „Wohnzimmer + Küche“.
- **Modell:** Neben dem Zustand steht das Lautsprechermodell, etwa „Pausiert · Era 100“. Heißt der Raum so wie das Modell (Raum „Roam“ mit einer Roam), entfällt es, ohne Rücksicht auf Groß- und Kleinschreibung. `show_model: false` blendet es überall aus.
- **Einstellungen:** `entities`, `names`, `title`, `show_model`, `show_rooms` (`false` blendet Liste und Räume-Symbol aus), siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/rooms.ts` liest Register und `group_members`, `src/views/room-list.ts` zeichnet. Der erste Eintrag in `group_members` ist der Koordinator.
- **Rechte und Grenzen:** nur lesend. Beim Öffnen ist der erste spielende Raum gewählt. Die Auswahl gilt, bis die Seite neu geladen wird. Ist nur ein Teil einer Gruppe konfiguriert, zeigt die Karte trotzdem die ganze Gruppe.
- **Fehlerbilder:**
  - „Keine Sonos-Lautsprecher gefunden“: Die Sonos-Integration fehlt, oder alle Player sind ausgeblendet.
  - „Nicht verfügbar“: Der Lautsprecher ist aus, oder die Entität in `entities` gibt es nicht.

## Wiedergabeansicht

- **Wozu:** Zeigt, was im gewählten Raum läuft.
- **Aufruf:** immer sichtbar. Ist der Platz neben der Raumliste mindestens 460 px breit, steht das Cover links, Titel und Bedienung stehen rechts. Das gilt für jede Karte mit Raumliste links und ab rund 465 px Breite auch ohne sie. Schmaler, etwa im Fenster am Handy, steht das Cover oben. Unter den Knöpfen ist überall mindestens so viel Luft wie darüber; reicht bei fester Höhe der Platz nicht, wird das Cover kleiner.
- **Wenig Höhe:** Zuerst wird das Cover kleiner, bis 96 px. Reicht das nicht, rückt es als Vorschaubild (150, 96 oder 56 px) neben den Titel und die Abstände werden enger. So bleiben Name, Titel, Fortschritt, Knöpfe und Lautstärke ab etwa 430 px Kartenhöhe ohne Scrollen sichtbar.
- **Beispiele:** Bei Radio steht der Sender als kleine Marke unter dem Titel. Läuft nichts, steht dort „Es läuft nichts“. Spielt der Lautsprecher, ohne dass Home Assistant einen Titel meldet, steht dort „Kein Titel gemeldet“.
- **Einstellungen:** `colors`, `height`, `max_height` und Theme-Variablen, siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/media.ts` liest die Attribute des Koordinators, `src/views/player.ts` zeichnet, `src/views/fit.ts` wählt bei wenig Höhe die enge Form. Siehe [ADR 0005](adr/0005-flache-volle-ansicht.md). Der Schein ist das weichgezeichnete Cover; ohne Cover gibt es keinen.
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
- **Aufruf:** Regler unter den Wiedergabeknöpfen. Das Lautsprecher-Symbol schaltet stumm und wieder laut. Bei Gruppen steht dort der Regler „Gruppenlautstärke“ mit einem Pfeil daneben. Der Pfeil öffnet am Regler ein kleines Feld mit den Reglern und Stumm-Knöpfen der einzelnen Räume, in jeder Ansicht. Es schließt mit Klick daneben, Escape oder erneutem Druck auf den Pfeil.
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
- **Aufbau:** `src/data/volume.ts` rechnet, `src/controllers/volume.ts` sendet, `src/views/volume.ts` zeichnet, `src/controllers/popover.ts` öffnet und platziert das Feld der Einzelregler. Dienste: `media_player.volume_set` je Raum, `media_player.volume_mute` für alle betroffenen Räume zusammen. Beim Ziehen geht je Raum höchstens alle 0,2 Sekunden ein Aufruf hinaus, der letzte Wert immer.
- **Rechte und Grenzen:** schreibend, ohne Rückfrage. Der Stumm-Knopf der Gruppe schaltet alle stumm. Sind schon alle stumm, schaltet er alle ein. Nicht erreichbare Räume haben keinen Regler. Zerfällt die Gruppe, während die Einzelregler offen sind, schließt das Feld und der Regler des verbliebenen Raums übernimmt.
- **Fehlerbilder:**
  - Der Regler springt nach etwa fünf Sekunden zurück: Der Lautsprecher hat den Wert nicht übernommen. Nach einem Fehler springt er sofort zurück.
  - Kein Pfeil neben dem Regler: Der gewählte Raum ist nicht gruppiert, oder nur ein Raum der Gruppe ist erreichbar.
  - Die Einzelregler stehen unter dem Gruppenregler statt darüber: Der Browser ist alt und kennt keine Popover (Safari vor Version 17).

## Gruppieren

- **Wozu:** Dieselbe Musik in mehreren Räumen hören.
- **Aufruf:** Knopf „Gruppieren“ oben rechts. Er erscheint nur, wenn mindestens zwei Räume erreichbar sind. Mit verbundener Raum-Karte geht es dort (siehe [Begleitkarten](#begleitkarten)): Symbol am Ende der Leiste, langes Drücken auf einen Raum oder Knopf unter der Liste.
- **Beispiele:**
  - „Wohnzimmer + Küche“ ist gewählt, Haken bei „Bad“: Das Bad spielt mit. Was dort lief, endet.
  - „Alle auswählen“: Alle erreichbaren Räume kommen dazu.
  - „Gruppierung aufheben“: Alle Räume außer dem Hauptraum verlassen die Gruppe. Andere Gruppen im Haus bleiben bestehen.
- **Einstellungen:** Zur Wahl stehen die Räume aus `entities`. `show_group: false` blendet den Knopf aus. Bietet eine verbundene Raum-Karte „Gruppieren“ an, entfällt der Knopf in der Hauptkarte; `show_group: true` behält ihn, im Editor der Schalter „Gruppieren-Symbol behalten, auch mit verbundener Raum-Karte“ (englisch „Keep the group button, even with a linked room card“) in der Gruppe „Bereiche ein- und ausblenden“ („Show or hide areas“); er erscheint nur, solange „Knopf „Gruppieren““ an ist. Siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/grouping.ts`, `src/views/grouping.ts`, gemeinsames Fenster in `src/views/dialog.ts`. Dienste: `media_player.join` an den Hauptraum (Koordinator), `media_player.unjoin` an die Räume, die gehen.
- **Rechte und Grenzen:** schreibend, ohne Rückfrage. Der Hauptraum lässt sich nicht abwählen. Gehört ein Raum zu einer anderen Gruppe, steht das dabei; ein Haken holt nur ihn herüber. Während eine Änderung läuft, nimmt das Fenster keine zweite an. Die Regler im Fenster ändern nur den jeweiligen Raum.
- **Fehlerbilder:**
  - „wird hinzugefügt …“ bleibt einige Sekunden stehen: Sonos gruppiert einen Raum nach dem anderen.
  - Der Haken springt zurück: Die Änderung ist gescheitert, die Meldung nennt den Grund.

## Favoriten

- **Wozu:** Sonos-Favoriten (Playlists, Sender, Alben) mit einem Tipp im gewählten Raum oder in der gewählten Gruppe starten.
- **Aufruf:**
  - Reiter „Sonos Favoriten“ über der Wiedergabe: alle Favoriten. Pfeiltasten links/rechts wechseln zwischen den Reitern.
  - Schnellzugriff: in der mittleren Ansicht eine Reihe mit so vielen Kacheln, wie in die Breite passen. In der vollen Ansicht nur mit `show_quick_access: true`, dann unter der Wiedergabe; „Alle anzeigen“ öffnet den Reiter.
  - Tipp auf eine Kachel spielt den Favoriten.
- **Beispiele:**
  - Gewählt ist „Wohnzimmer + Küche“, Tipp auf „Beispielradio“: Die ganze Gruppe spielt den Sender, oben steht „„Beispielradio“ läuft in Wohnzimmer + Küche.“
  - Läuft gerade ein Sender oder eine Playlist mit dem Namen eines Favoriten, hat dessen Kachel einen Rahmen in Akzentfarbe und den Zusatz „Läuft“. Kleine Kacheln tragen stattdessen ein Play-Zeichen, beim Starten eine Sanduhr; das Wort steht im Tooltip und für Bildschirmleser.
- **Namen:** Kleine Kacheln (mittlere Ansicht, schmale volle Ansicht, Favoriten-Karte) zeigen nur das Bild, der Name steht im Tooltip und für Bildschirmleser. `show_names: true` setzt ihn in einer Zeile unter jede Kachel, zu lange Namen laufen durch (oder enden mit „…“, wenn `marquee: false`). Eine Kachel ohne Bild trägt ihren Namen immer, in der Kachel statt des Notensymbols (eine Zeile, ebenfalls mit Lauftext oder „…“). In der einzeiligen Favoriten-Karte (eine Rasterzeile) entfallen die Namen darunter. Kachelbilder sind immer quadratisch und gleich groß: Bilder im Quer- oder Hochformat werden mittig zugeschnitten, nicht verzerrt, mit und ohne Namen, als Raster und als Reihe. Ein Name ist nie breiter als seine Kachel.
- **Einstellungen:** `show_favorite_images` (Standard `true`). `false` lädt keine Favoritenbilder, alle Kacheln zeigen dann ihren Namen. `show_names` (Standard `false`) zeigt Namen unter den Kacheln. `show_favorites: false` blendet Reiter und Schnellzugriff aus. Den Schnellzugriff steuern `show_quick_access`, `quick_access_style`, `quick_access_count` und `quick_access_favorites`, siehe [Konfiguration](#konfiguration).
- **Aufbau:** `src/data/favorites.ts` fragt den Medienbrowser von Home Assistant (`media_player/browse_media`): erst die Favoriten, dann jeden Ordner (Playlists, Radio …). Der Ordnername steht als Art unter dem Titel. Abgespielt wird mit `media_player.play_media`, Art `favorite_item_id`, immer am Koordinator der Gruppe. `src/controllers/favorites.ts` hält die Liste, `src/views/favorites.ts` zeichnet. Zu den Bildern siehe [ADR 0002](adr/0002-favoritenbilder.md).
- **Rechte und Grenzen:**
  - Reiter und Schnellzugriff gibt es nur, wenn der gewählte Raum ein Sonos-Player ist. In einer gemischten Gruppe zählt der Hauptraum (Koordinator).
  - Favoriten gelten für das ganze Sonos-System. Geladen wird einmal über den gewählten oder einen anderen erreichbaren Lautsprecher, beim Öffnen des Reiters erneut. Die alte Liste bleibt dabei stehen.
  - Anlegen, Umbenennen und Löschen geht nur in der Sonos-App.
  - Favoritenbilder lädt der Browser direkt vom Musikdienst oder vom Lautsprecher, denn Home Assistant leitet sie nicht weiter. Zugelassen sind nur `http`, `https` und Pfade auf Home Assistant.
  - „Läuft“ ist ein Namensvergleich mit Sender und Playlist. Sonos meldet keine Kennung des laufenden Favoriten, bei Alben und Titeln gibt es deshalb keine Markierung.
  - Eine Bestätigung erscheint erst, wenn Home Assistant die neue Wiedergabe meldet. Bis dahin sind die Kacheln gesperrt und die gewählte zeigt „Startet …“.
- **Fehlerbilder:**
  - „Keine Sonos-Favoriten vorhanden.“: In der Sonos-App gibt es keine Favoriten. Nach dem Anlegen den Reiter neu öffnen oder „Erneut laden“ drücken.
  - „Die Favoriten konnten nicht geladen werden.“ mit „Erneut laden“: Der Medienbrowser hat nicht geantwortet, etwa weil der Lautsprecher gerade neu startet.
  - „… ist nicht erreichbar.“: Der gewählte Raum ist aus. Die Kacheln sind gesperrt, ein anderer Raum lässt sich wählen.
  - Name statt Bild: kein Bild gemeldet, Bilder abgeschaltet, Adresse nicht zugelassen oder vom Browser blockiert (etwa ein `http`-Bild vom Lautsprecher, wenn Home Assistant über `https` läuft).

## Klang & EQ

- **Wozu:** Klang der Lautsprecher anpassen, ohne die Sonos-App zu öffnen.
- **Aufruf:** Knopf „Klang & EQ“ in der Kopfzeile. Er erscheint nur, wenn mindestens ein Raum der Auswahl erreichbar ist und Klangeinstellungen hat. Schließen mit „Fertig“, Escape oder Klick neben das Fenster.
- **Beispiele:**
  - Bad allein: Fenster „Einstellungen für Bad“ mit Bass, Höhen und Loudness.
  - Gruppe „Wohnzimmer + Küche“ mit Soundbar im Wohnzimmer: je Raum ein Abschnitt. Beim Wohnzimmer stehen zusätzlich Nachtmodus und Sprachverbesserung, bei der Küche nicht.
  - Ein Raum ohne Klangeinstellungen in einer Gruppe: „Für diesen Raum meldet Home Assistant keine Klangeinstellungen.“
- **Einstellungen:** `show_sound: false` blendet den Knopf aus, `sound_controls` wählt die gezeigten Regler und Schalter. Gezeigt wird höchstens, was Home Assistant zum Gerät meldet.
- **Aufbau:** `src/data/eq.ts` sucht im Entitätsregister nach Entitäten am selben Gerät wie der Player, von der Sonos-Integration und mit festem `translation_key`: `number` `bass` und `treble`, `switch` `loudness`, `night_mode` und `dialog_level`. Namen und Sprache der Entitäten spielen keine Rolle. Regler senden `number.set_value` gedrosselt wie die Lautstärke (höchstens alle 200 ms ein Aufruf je Regler, am Ende immer der letzte Wert). Schalter senden `switch.turn_on` oder `switch.turn_off`. `src/views/sound.ts` zeichnet.
- **Rechte und Grenzen:**
  - Änderungen wirken sofort, es gibt kein Speichern und kein Zurücksetzen.
  - Ein Schalter zeigt den neuen Zustand sofort und ist gesperrt, bis Home Assistant ihn meldet.
  - Grenzen der Regler kommen aus der Entität (`min`, `max`, `step`), meist −10 bis +10.
  - In Home Assistant deaktivierte Entitäten sieht die Karte nicht. Balance, Subwoofer, Surround, Crossfade und die Stufe der Sprachverbesserung zeigt die Karte bewusst nicht.
- **Fehlerbilder:**
  - Knopf fehlt: Der Lautsprecher ist nicht erreichbar, Home Assistant meldet für keinen Raum der Auswahl Klang-Entitäten, oder sie sind deaktiviert.
  - Regler oder Schalter gesperrt: Die Entität ist gerade nicht verfügbar.
  - „Keine Rückmeldung vom Lautsprecher.“: Der Schalter springt nach fünf Sekunden auf den echten Zustand zurück.

## Einschlaftimer

- **Wozu:** Die Wiedergabe nach einer festen Zeit beenden, etwa beim Einschlafen.
- **Aufruf:** Knopf „Einschlaftimer“ in der Kopfzeile, dann eine Zeit wählen oder „Timer löschen“. Der Knopf erscheint nur bei einem erreichbaren Sonos-Player.
- **Beispiele:**
  - „Wohnzimmer + Küche“, Tipp auf „30 Min.“: Das Fenster schließt, oben steht „Einschlaftimer für Wohnzimmer + Küche auf 30 Minuten gesetzt.“ Nach 30 Minuten stoppt die ganze Gruppe.
  - „Timer löschen“: „Einschlaftimer für Bad gelöscht.“
- **Einstellungen:** `sleep_timer_minutes` mit den wählbaren Zeiten in ganzen Minuten, 1 bis 1439. Standard `[15, 30, 45, 60, 90]`. `show_sleep_timer: false` blendet den Knopf aus.
- **Aufbau:** `sonos.set_sleep_timer` mit `sleep_time` in Sekunden, `sonos.clear_sleep_timer`, beide am Koordinator der Gruppe. Ansicht in `src/views/sleep.ts`.
- **Rechte und Grenzen:**
  - Home Assistant meldet nicht, ob ein Timer läuft und wie lange noch. Die Karte zeigt deshalb keine Restzeit und keine Markierung, auch nicht für einen eben gesetzten Timer. Ein Satz im Fenster sagt das.
  - Die Meldung bestätigt nur, dass Home Assistant den Aufruf angenommen hat. Ob der Lautsprecher den Timer übernommen hat, lässt sich nicht prüfen.
  - Ein neuer Timer ersetzt einen laufenden, auch einen aus der Sonos-App.
- **Fehlerbilder:** „Das hat nicht geklappt.“ mit Zusatz im Fenster: Home Assistant hat den Aufruf abgelehnt, das Fenster bleibt offen.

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

## Kartenhöhe und Scrollen

- **Wozu:** Die Karte behält ihre Höhe, damit das Dashboard beim Wechsel der Reiter oder beim Öffnen der Raumliste nicht springt.
- **Aufruf:** automatisch. Inhalte, die mehr Platz brauchen, scrollen in der Karte: mit Mausrad, Wischen oder der Tastatur (Tab springt zur nächsten Kachel, Bild ab/auf blättert). Ein Scrollbalken ist nicht zu sehen; geht es oben oder unten weiter, blendet der Rand sanft aus.
- **Beispiele:**
  - Mit 30 Favoriten bleibt die Karte auf dem Reiter „Sonos Favoriten“ so hoch wie auf „Wiedergabe“. Die Liste scrollt, Kopfzeile und Reiter bleiben stehen.
  - Breite Karte, viele Räume: Die Raumliste scrollt, „Alle Räume pausieren“ bleibt darunter sichtbar.
  - Schmale Karte: Die aufgeklappte Raumliste deckt die Wiedergabe ab, statt die Karte zu verlängern.
- **Einstellungen:**
  - `height`: `auto` (Standard) richtet die Höhe nach der Wiedergabe-Ansicht. Eine Zahl, etwa `height: 520`, setzt eine feste Höhe in Pixeln (240 bis 2000). Das Cover passt sich an. Ab etwa 430 px ist die Bedienung ohne Scrollen sichtbar, darunter scrollt sie.
  - `max_height`: nur mit `height: auto`. Die Karte ist so hoch wie die Wiedergabe, aber höchstens so viele Pixel. Auch hier passt sich das Cover an.
  - Im Sections-Layout bestimmt die Zeilenzahl die Höhe. Mit fester `height` schlägt die Karte passende Zeilen vor (56 px je Zeile plus 8 px Abstand). Zieht man die Karte im Editor größer oder kleiner, gilt die Zeilenhöhe. Kleinste Größen siehe [Ansichten](#ansichten-voll-mittel-mini).
  - Theme-Variable `zonata-scroll-fade`: Breite der Randausblendung, Standard `48px`.
- **Aufbau:** Die Wiedergabe bleibt auch auf dem Reiter „Sonos Favoriten“ unsichtbar stehen und gibt so die Höhe vor; die Favoriten liegen als scrollende Ebene darüber (`src/views/player.ts`). Die Ausblendung steuert `src/views/scroll-fade.ts`, die Maße stehen in `src/styles.ts`. Siehe [ADR 0003](adr/0003-kartenhoehe.md).
- **Rechte und Grenzen:** nur Darstellung. Fenster wie „Gruppieren“ oder „Klang & EQ“ liegen über der Seite, sind höchstens 88 % des Bildschirms hoch und scrollen innen. Auf dem Handy zeigt `layout: auto` die mittlere Ansicht, siehe [Ansichten](#ansichten-voll-mittel-mini).
- **Fehlerbilder:**
  - Die Wiedergabe scrollt trotzdem: `layout: full` ist fest gewählt und die Karte niedriger als etwa 430 px. Höhe vergrößern oder `layout: auto` nutzen, das wählt dann eine kleinere Ansicht.

## Ansichten: voll, mittel, mini

- **Wozu:** Auf dem Handy nimmt die Karte wenig Platz ein. Die volle Ansicht mit großem Cover, Reitern und allen Favoriten gibt es per Aufklappen.
- **Aufruf:**
  - `layout: auto` (Standard): unter 600 px Kartenbreite die mittlere Ansicht, sonst die volle. Die Schwelle stellt `layout_breakpoint` ein. Zurück zur vollen Ansicht geht es erst 20 px über der Schwelle, damit die Karte an der Grenze nicht hin und her springt.
  - Passt die Ansicht nicht in Breite oder Höhe, zeigt `auto` die nächstkleinere: voll → mittel → mini. Wird die Karte mehr als 20 px größer, kommt die größere zurück.
  - `layout: full`, `medium` oder `mini` legt die Ansicht unabhängig von der Breite fest.
  - Volle Ansicht öffnen: Pfeil-Symbol rechts in der Kopfzeile oder Tipp auf das Cover. Sie öffnet sich als Fenster über der Seite.
  - Fenster schließen: X rechts in der Kopfzeile, Escape, Tipp neben das Fenster oder nach unten wischen. Ist darin die Raumliste aufgeklappt, schließt Escape zuerst die Liste.
- **Beispiele:**
  - Mittlere Ansicht am Handy, etwa 380 px hoch: Kopfzeile mit Raum oder Gruppe, „2 aktiv“ und den Symbolen Räume, Klang & EQ, Timer, Aufklappen; links ein kleines Cover, rechts Titel, Interpret, Album; Fortschritt mit Zeiten; Zufall, Zurück, Play, Weiter, Wiederholen; Lautstärke mit Stumm (bei Gruppen der Gruppenregler); vier kleine Favoriten.
  - Mini-Ansicht, etwa 195 px hoch: dieselbe Kopfzeile; kleines Cover, Titel, Interpret und großer Play-Knopf; dünner Fortschrittsbalken; Zurück, Weiter und Lautstärke in einer Zeile.
  - Tipp auf das Räume-Symbol: Fenster „Räume & Gruppen“ mit allen Räumen, darunter „Gruppieren“ und „Alle Räume pausieren“. Ein Tipp auf einen Raum wählt ihn und schließt das Fenster.
  - Im Fenster der vollen Ansicht öffnen „Klang & EQ“, „Einschlaftimer“ und „Gruppieren“ ihr eigenes Fenster darüber; nach „Fertig“ ist die volle Ansicht wieder da.
- **Volle Ansicht:** Ab 760 px Breite mit Raumliste links, etwa 560 px hoch. Darunter klappt die Liste über die Wiedergabe.
- **Kopfzeile der vollen Ansicht:** Klang & EQ, Einschlaftimer und Gruppieren stehen nur als Symbol neben dem Namen und brechen nicht um, auch nicht bei fester Höhe. Der Name erscheint als Tooltip und wird vom Bildschirmleser vorgelesen. Unter 340 px Breite stehen sie im Menü „⋯“, unter 300 px heißt der Reiter kurz „Favoriten“. Ein zu langer Raumname läuft durch (siehe [Lauftext](#lauftext)).
- **Schnellzugriff:**
  - `show_quick_access`: ohne Angabe nur in der mittleren Ansicht, `true` auch in der vollen, `false` nirgends.
  - Die Darstellung wählt `quick_access_style`:
  - `grid` (Standard): eine Reihe mit so vielen Kacheln, wie in die Breite passen, mit gleichen Abständen. Am Handy sind das in der mittleren Ansicht fünf, in der vollen drei größere. Die schmale volle und die mittlere Ansicht zeigen nur das Bild, breite Karten auch den Namen. Mit `quick_access_count` gilt die feste Zahl; was nicht in eine Reihe passt, rückt in die nächste.
  - `row`: eine Reihe zum seitlichen Wischen mit bis zu 24 Kacheln. Geht es weiter, blendet der Rand aus.
  - `off`: kein Schnellzugriff; die Favoriten bleiben über den Reiter „Sonos Favoriten“ erreichbar.
  - Kleine Kacheln zeigen den Namen als Tooltip und für Bildschirmleser; der laufende Favorit trägt ein Play-Zeichen. Jede Kachel ist mindestens 44 px groß.
- **Mittlere Ansicht bei wenig Höhe:** Reicht eine feste oder im Sections-Layout gewählte Höhe nicht, entfällt zuerst die Favoritenreihe. Ab etwa 310 px abwärts werden Cover und Knöpfe kleiner. Titel, Fortschritt, Knöpfe und Lautstärke bleiben bis zur kleinsten Höhe von 240 px ohne Scrollen sichtbar. Alle Kacheln samt Bedienung passen ab etwa 390 px.
- **Größen im Abschnitte-Layout** (Spalten × Zeilen, im Reiter „Layout“ des Karteneditors):
  - Kleinste Größen: `auto` und `mini` 3 × 2, `medium` 6 × 4, `full` 8 × 7.
  - Kopfzeile: Der Name hat Vorrang. Wird es eng, bleibt von „2 aktiv“ nur die Zahl, dann entfällt sie. Unter 340 px Kartenbreite rücken die Symbole in das Menü „⋯“, unter 300 px auch „Volle Ansicht öffnen“.
  - Knöpfe rücken zusammen, bleiben aber mindestens 44 px groß. Unter 238 px entfallen Zufall und Wiederholen; sie stehen weiter in der vollen Ansicht. Unter 300 px entfällt die Prozentzahl neben dem Lautstärkeregler, unter 238 px zeigt die Favoritenreihe drei Kacheln, unter 170 px zwei.
  - Mini in zwei Zeilen: ohne Kopfzeile, der Name steht über dem Titel. Unter 300 px Breite entfällt bei zwei und drei Zeilen die Lautstärke. Bei drei Spalten bleiben Name, Cover, Titel und Play. Tipp auf das Cover oder „⋯“ führt zu allem Weiteren.
  - Ist die Karte höher als ihr Inhalt, wächst das Cover und der Rest verteilt sich gleichmäßig.
- **Einstellungen:** `layout`, `layout_breakpoint`, `quick_access_style`, siehe [Konfiguration](#konfiguration). `height` und `max_height` gelten für jede Ansicht.
- **Aufbau:** `src/views/compact.ts` zeichnet die mittlere und die Mini-Ansicht, die volle Ansicht im Fenster ist dieselbe wie in der Karte. Die Kartenbreite misst ein unsichtbares Element ohne Höhe. `src/views/fit.ts` passt den Inhalt an die Fläche an, `src/views/menu.ts` zeichnet das Menü „⋯“. Siehe [ADR 0004](adr/0004-ansichten.md) und [ADR 0007](adr/0007-groessen-im-raster.md).
- **Rechte und Grenzen:** Bedienung wie in der vollen Ansicht, schreibend wie dort. In der Mini-Ansicht springt man nicht im Titel (der Balken zeigt nur den Stand); das geht in der vollen Ansicht. Solange das Fenster offen ist, sperrt die Karte das Scrollen der Seite dahinter und gibt es beim Schließen wieder frei. Das Fenster ist höchstens so groß wie die sichtbare Fläche, auf dem iPhone ohne die Bereiche von Notch und Home-Leiste.
- **Fehlerbilder:**
  - Es erscheint die Mini-Ansicht, obwohl die mittlere gewünscht ist: Die Karte ist kleiner als 6 Spalten oder 4 Zeilen. Größer ziehen oder `layout: medium` setzen.
  - Am PC erscheint die mittlere Ansicht, obwohl die volle gewünscht ist: Die Karte ist schmaler als 600 px, etwa in einer Spalte des Sections-Layouts. `layout: full` setzen oder `layout_breakpoint` verkleinern.
  - Die Favoritenreihe fehlt in der mittleren Ansicht: Die Karte ist niedriger als etwa 390 px, oder der gewählte Raum ist kein Sonos-Player.
  - Der Raumname endet in der Kopfzeile mit „…“: Der Lauftext ist aus (siehe [Lauftext](#lauftext)). Den vollen Namen zeigen der Tooltip, das Räume-Fenster und die volle Ansicht.

## Begleitkarten

- **Wozu:** Raumwahl und Favoriten als eigene kleine Karten, frei im Dashboard angeordnet, etwa eine flache Raumleiste oben, darunter die Wiedergabe und die Favoriten.
- **Aufruf:** „Karte hinzufügen“ und dann „Zonata for Sonos – Rooms“ oder „Zonata for Sonos – Favorites“. Als YAML: `custom:zonata-rooms-card` und `custom:zonata-favorites-card`. Eine weitere Ressource ist nicht nötig.
- **Verbindung:** Karten mit demselben `link` teilen den gewählten Raum.
  - Die Auswahl gilt nur auf diesem Gerät. Handy und iPad beeinflussen sich nicht.
  - Nach dem Neuladen ist der zuletzt gewählte Raum wieder da.
  - Zwei Hauptkarten mit verschiedenem `link` bleiben getrennt. Ohne `link` verhält sich jede Karte für sich.
  - Trägt eine Hauptkarte auf der Seite schon einen `link`, schlägt die Kartenauswahl ihn vor.
- **Raum-Karte** (`style`):
  - `chips` (Standard): flache Leiste zum Wischen mit Cover und Name. Spielende Räume tragen Balken, der gewählte einen Rahmen. Am Ende steht das Symbol „Räume gruppieren“ (Hauptraum ist der gewählte Raum).
  - `list`: zugeklappt eine Zeile mit dem gewählten Raum oder der Gruppe (kleines Cover, Name, Zustand, „x aktiv“) und einem Pfeil. Ein Tipp auf die Zeile öffnet die Liste mit Cover, Name, Titel und Zustand, darunter „Gruppieren“ und mit `show_pause_all: true` „Alle Räume pausieren“. Die Liste legt sich über die Karten darunter (fehlt unten der Platz, darüber); die Karte bleibt eine Zeile hoch. Die Kopfzeile von Home Assistant und die sicheren Ränder des Handys (Notch, Home-Leiste) verdeckt sie nie: Reicht der Platz nicht, wird sie kürzer und scrollt innen. Das gilt ebenso für die Popover der Lautstärke und des Menüs. Die Wahl eines Raums, Escape oder ein Tipp daneben klappen zu. `collapsed: false` zeigt die Liste immer offen, mit Überschrift und „x aktiv“.
- **Gruppieren in der Raum-Karte:** Verbunden ist es standardmäßig an, ohne `link` aus; `show_group` stellt es fest ein.
  - Symbol am Ende der Leiste oder Knopf „Gruppieren“: Fenster „Räume gruppieren“, Hauptraum ist der gewählte Raum.
  - Langes Drücken auf einen Raum in der Leiste (eine halbe Sekunde, Finger oder Maus), Rechtsklick, Kontextmenü-Taste oder Umschalt+F10: dasselbe Fenster mit diesem Raum als Hauptraum. Der gewählte Raum bleibt. Bildschirmleser nennen das als Beschreibung des Raums.
  - Wer beim Drücken wischt, bricht ab. Räume, die nicht gruppieren können (kein Sonos, nicht erreichbar), reagieren nicht auf langes Drücken.
- **Favoriten-Karte** (`style`): `grid` (Standard) als Raster, `row` als wischbare Reihe. Die Zahl der Kacheln richtet sich nach Breite und Höhe, ohne feste Zeilenzahl sind es höchstens zwei Reihen. Ein Tipp spielt den Favoriten im gewählten Raum, der laufende trägt ein Play-Zeichen.
- **Beispiel:**

  ```yaml
  - type: custom:zonata-rooms-card
    link: handy
  - type: custom:zonata-card
    link: handy
    layout: medium
  - type: custom:zonata-favorites-card
    link: handy
  ```

  Ein Tipp auf „Büro“ in der Leiste zeigt in der Hauptkarte das Büro, ein Tipp auf einen Favoriten spielt dort.
- **Hauptkarte daneben:** Raumliste und Räume-Symbol entfallen, solange eine Raum-Karte verbunden ist, Reiter und Schnellzugriff neben einer Favoriten-Karte. „Gruppieren“ entfällt, wenn die Raum-Karte es anbietet, sonst bleibt es als eigenes Symbol. `show_rooms: true`, `show_favorites: true` und `show_group: true` zeigen trotzdem alles.
- **Einstellungen:** im Editor oder als YAML.

  | Schlüssel | Karte | Standard | Bedeutung |
  | --- | --- | --- | --- |
  | `link` | beide | – | Name der Verbindung, bis 50 Zeichen |
  | `style` | beide | `chips`, `grid` | Darstellung |
  | `entities` | Räume | wie Hauptkarte | Räume in Reihenfolge |
  | `names`, `show_model` | Räume | wie Hauptkarte | Anzeigenamen, Modell in der Liste |
  | `show_group` | Räume | verbunden `true`, sonst `false` | Gruppieren: Symbol der Leiste, langes Drücken, Knopf unter der Liste |
  | `show_pause_all` | Räume, `list` | `false` | Knopf „Alle Räume pausieren“ |
  | `collapsed` | Räume, `list` | `true` | zugeklappt auf eine Zeile; `false`: immer offen |
  | `title` | Räume `list`, Favoriten | „Räume & Gruppen“, keine | Überschrift |
  | `quick_access_favorites` | Favoriten | wie Hauptkarte | Auswahl und Reihenfolge |
  | `quick_access_count` | Favoriten | so viele, wie passen | feste höchste Zahl, 1 bis 24 |
  | `show_favorite_images` | Favoriten | wie Hauptkarte | `false` lädt keine Bilder |
  | `show_names` | Favoriten | wie Hauptkarte, sonst `false` | Namen unter den Kacheln |
  | `marquee`, `colors` | beide | wie Hauptkarte | Lauftext, eigene Farben |

  Kleinste Größe im Abschnitte-Layout (Spalten × Zeilen): Leiste und Favoriten 3 × 1, zugeklappte Liste 6 × 1. Offene Liste (`collapsed: false`) 6 × 2, je Knopf darunter eine Zeile mehr (verbunden gruppiert sie standardmäßig, also 6 × 3).
- **Aufbau:** `src/companions.ts` (beide Karten), `src/base-card.ts` (Gemeinsames mit der Hauptkarte), `src/controllers/link.ts` (Verbindung). Entscheidung in [ADR 0008](adr/0008-begleitkarten.md).
- **Rechte und Grenzen:** Die Raumwahl ändert nichts in Home Assistant, sie steht im Speicher des Browsers. Verbunden sind Karten in derselben Dashboard-Ansicht.
- **Fehlerbilder:**
  - „Nicht verbunden“: Keine andere Karte in dieser Ansicht hat denselben `link`. Groß- und Kleinschreibung zählt. Die Karte arbeitet trotzdem, wählt den Raum aber nur für sich.
  - „Dieser Raum ist kein Sonos-Lautsprecher“: Favoriten gibt es nur für Sonos. Wähle einen anderen Raum.
  - Nach dem Neuladen ist wieder der erste spielende Raum gewählt: Der Browser löscht oder sperrt den Speicher, etwa im privaten Modus.

## Lauftext

- **Wozu:** Lange Raum-, Gruppen- und Titelnamen ganz lesen, auch auf schmalen Karten.
- **Aufruf:** automatisch, sobald ein Text nicht in seine Zeile passt. Er steht kurz still, läuft langsam einmal durch und beginnt von vorn. Passt der Text, steht er still. Liegt die Maus darauf, hält er an.
- **Beispiele:** „Großes Wohnzimmer + Küche mit Essplatz“ läuft in der Kopfzeile einer Karte mit sechs Spalten; „Bad“ steht.
- **Wo:** Raumname in der Kopfzeile, in der Raumliste und im Fenster „Räume & Gruppen“; Titel, Interpret und Album in der Wiedergabe. In der vollen Ansicht nutzt der Titel zuerst zwei Zeilen und läuft erst, wenn auch die nicht reichen. Die kleinen Zeilen der Raumliste (Titel, Zustand) enden weiter mit „…“.
- **Einstellungen:** `marquee` (Standard `true`), im Editor unter „Darstellung“. Wünscht das Betriebssystem weniger Bewegung (iPhone: Bedienungshilfen → Bewegung → Bewegung reduzieren), läuft nichts.
- **Aufbau:** `src/views/marquee.ts` misst nach jedem Zeichnen, die Bewegung ist eine CSS-Animation in `src/styles.ts`.
- **Rechte und Grenzen:** nur Darstellung. Der volle Name steht immer als Tooltip und für Bildschirmleser bereit. Ohne Lauftext enden Namen mit „…“, in der Raumliste brechen sie um.
- **Fehlerbilder:** Der Text läuft nicht, obwohl er zu lang ist: `marquee: false` ist gesetzt, oder das Gerät ist auf weniger Bewegung gestellt.

## Grafischer Editor

- **Wozu:** Die Karte hinzufügen und einstellen, ohne YAML zu schreiben.
- **Aufruf:** Dashboard bearbeiten → Karte hinzufügen → „Zonata for Sonos“. Bei einer vorhandenen Karte: Dashboard bearbeiten → Bearbeiten.
- **Neue Karte:** Alle Sonos-Lautsprecher sind schon eingetragen. Ohne Sonos schlägt die Karte bis zu sechs andere erreichbare Player vor, damit die Vorschau etwas zeigt.
- **Gruppen:**
  - Räume: Lautsprecher mit Reihenfolge und Anzeigenamen (siehe unten), Überschrift.
  - Bereiche ein- und ausblenden: Raumliste, Reiter „Sonos Favoriten“, die Knöpfe Gruppieren, Klang & EQ und Einschlaftimer.
  - Favoriten: Bilder, Schnellzugriff (wo, Darstellung, Anzahl) und die Auswahl der Favoriten.
  - Klang: welche Regler und Schalter das Klang-Fenster zeigt.
  - Einschlaftimer: wählbare Zeiten.
  - Darstellung: Ansicht, Schwelle, Höhe, Lautsprechermodell, Lauftext.
  - Farben: Akzent, Hintergrund, Flächen, Rahmen, Text und Nebentext, jeweils nur wenn „Eigene Farbe“ an ist.
- **Lautsprecher in Reihenfolge:** eine Zeile je Lautsprecher mit drei Symbolen.
  - Stift: Ein Textfeld für den Anzeigenamen erscheint in der Zeile. Enter oder ein Klick daneben übernimmt, Escape bricht ab. Ein leeres Feld stellt den Namen aus Home Assistant wieder her. Ist ein Anzeigename gesetzt, steht der HA-Name klein dahinter.
  - X: entfernt den Lautsprecher aus der Karte. Sein Anzeigename bleibt gespeichert und gilt wieder, wenn er zurückkommt.
  - Ziehgriff: mit Maus oder Finger ziehen, oder mit den Pfeiltasten nach oben und unten verschieben. Der Anzeigename bleibt am Lautsprecher.
  - Das Feld unter der Liste fügt einen Lautsprecher hinzu. Einen Lautsprecher austauschen heißt: entfernen und den anderen hinzufügen.
  - Eine leere Liste bedeutet: alle Sonos-Lautsprecher.
- **Beispiele:**
  - Stift bei „Küche“, „Kochen“ eintippen, Enter: Die Karte nennt den Raum „Kochen“, im Editor steht „Kochen“ und klein „Küche“.
  - Haken bei „Laufrunde“ und „Beispielradio“, dann „Beispielradio“ mit dem Pfeil nach oben: Der Schnellzugriff zeigt genau diese zwei, das Radio zuerst.
  - „Eigene Farbe: Akzent“ einschalten: Das Farbfeld beginnt mit der Farbe des Themes. Ausschalten stellt das Theme wieder her.
- **Einstellungen:** Alle Schlüssel stehen unter [Konfiguration](#konfiguration).
- **Aufbau:** `src/editor/`: `editor.ts` zeichnet, `schema.ts` beschreibt die Felder für `ha-form`, `model.ts` übersetzt zwischen Formular und Konfiguration, `rooms-list.ts` zeichnet die Lautsprecherliste, `reorder.ts` das Verschieben, `favorites-list.ts` die Favoritenauswahl. Siehe [ADR 0006](adr/0006-editor.md).
- **Rechte und Grenzen:** ändert nur die Konfiguration dieser Karte. Geändert wird nur das bediente Feld, alles andere bleibt, auch unbekannte Schlüssel. Steht ein geändertes Feld wieder auf dem Standard, entfällt sein Schlüssel. Kommentare im YAML bewahrt Home Assistant nicht. Favoriten speichert die Karte über ihre Kennung: Umbenennen in Sonos schadet nicht, nach Löschen und neu Anlegen muss man neu wählen.
- **Fehlerbilder:**
  - Home Assistant zeigt nur das YAML: Die Konfiguration enthält einen ungültigen Wert, die Meldung nennt ihn.
  - Eine Zahl wirkt nicht: Sie liegt außerhalb der erlaubten Grenzen und wird nicht übernommen.
  - „Favoriten lassen sich nur über einen erreichbaren Sonos-Lautsprecher laden“: Kein Sonos-Lautsprecher der Karte ist erreichbar. Die Auswahl bleibt erhalten.
  - „In Sonos nicht mehr vorhanden“: Der Favorit wurde gelöscht. Die Karte überspringt ihn, der Haken lässt sich entfernen.

## Konfiguration

```yaml
type: custom:zonata-card
title: Musik
entities:
  - media_player.wohnzimmer
  - media_player.kueche
layout: auto
quick_access_style: grid
```

| Schlüssel | Standard | Bedeutung |
|---|---|---|
| `entities` | alle gefundenen Sonos-Player | Räume in der gewünschten Reihenfolge; eine leere Liste gilt wie keine Angabe |
| `title` | „Räume & Gruppen“ | Überschrift der Raumliste |
| `names` | Namen aus Home Assistant | eigene Anzeigenamen, je Player eine Zeile, etwa `media_player.kueche: Kochen` |
| `link` | – | Name der Verbindung mit [Begleitkarten](#begleitkarten), etwa `handy` |
| `show_rooms` | `true`, mit verbundener Raum-Karte aus | `false` blendet Raumliste und Räume-Symbol aus, `true` zeigt sie auch neben einer Raum-Karte. `show_room_select` ist ein zweiter Name dafür |
| `show_favorites` | `true`, mit verbundener Favoriten-Karte aus | `false` blendet den Reiter „Sonos Favoriten“ und den Schnellzugriff aus, `true` zeigt beides auch neben einer Favoriten-Karte |
| `show_group` | `true`, mit verbundener Raum-Karte, die gruppiert, aus | `false` blendet „Gruppieren“ aus, `true` zeigt es auch neben einer Raum-Karte |
| `show_sound`, `show_sleep_timer` | `true` | `false` blendet den jeweiligen Knopf aus |
| `sound_controls` | alle | Liste aus `bass`, `treble`, `loudness`, `night_mode`, `dialog_level` |
| `show_model` | `true` | `false` blendet das Lautsprechermodell in Liste, Kopfzeile und Gruppenfenster aus |
| `show_favorite_images` | `true` | `false` lädt keine Favoritenbilder (siehe [Favoriten](#favoriten)) |
| `show_names` | `false` | `true` zeigt Namen unter kleinen Favoritenkacheln (Schnellzugriff, Favoriten-Karte) |
| `sleep_timer_minutes` | `[15, 30, 45, 60, 90]` | wählbare Zeiten des [Einschlaftimers](#einschlaftimer) in Minuten |
| `height` | `auto` | `auto` oder feste Höhe in Pixeln, 240 bis 2000 (siehe [Kartenhöhe](#kartenhöhe-und-scrollen)) |
| `max_height` | keine | höchste Höhe in Pixeln bei `height: auto` |
| `layout` | `auto` | `auto`, `full`, `medium` oder `mini` (siehe [Ansichten](#ansichten-voll-mittel-mini)) |
| `layout_breakpoint` | `600` | Kartenbreite in Pixeln (200 bis 2000), unter der `auto` die mittlere Ansicht zeigt |
| `show_quick_access` | nur mittlere Ansicht | `true` zeigt den Schnellzugriff auch in der vollen Ansicht, `false` nirgends |
| `quick_access_style` | `grid` | Schnellzugriff als Raster (`grid`), wischbare Reihe (`row`) oder aus (`off`) |
| `quick_access_count` | eine Reihe, so viele, wie in die Breite passen | feste höchste Zahl der Kacheln, 1 bis 24; was nicht in eine Reihe passt, rückt in die nächste |
| `quick_access_favorites` | die ersten | Kennungen der Favoriten in gewünschter Reihenfolge, am einfachsten im Editor wählen |
| `marquee` | `true` | `false`: zu lange Namen und Titel enden mit „…“, statt durchzulaufen (siehe [Lauftext](#lauftext)) |
| `colors` | aus dem Theme | eigene Farben als `#rrggbb`: `accent`, `surface`, `raised`, `border`, `text`, `text_muted` |

Die Farben kommen aus dem HA-Theme, `colors` geht vor. Eigene Werte setzt man im Theme über diese Variablen:

| Variable | Standard (Theme, dann Vorlage) | Wirkung |
|---|---|---|
| `zonata-surface` | `ha-card-background`, `card-background-color`, `#16161a` | Hintergrund |
| `zonata-raised` | `secondary-background-color`, `#1f1f24` | gewählter Raum, Marken |
| `zonata-border` | `divider-color`, `#2e2e36` | Rahmen und Trennlinien |
| `zonata-text` | `primary-text-color`, `#ffffff` | Text |
| `zonata-text-muted` | `secondary-text-color`, `#9494a0`, zu 35 % mit der Textfarbe gemischt | Nebentext; die Mischung hält den Kontrast über 4,5 : 1, ein eigener Wert gilt unverändert |
| `zonata-accent` | `primary-color`, `#e2c07d` | Laufanzeige, Regler, Auswahl, Fokus. Im Hell-Modus zu 25 % mit der Textfarbe gemischt, damit der Kontrast mindestens 3 : 1 beträgt; ein eigener Wert gilt unverändert |
| `zonata-glow-opacity` | `0.42` | Stärke des Scheins, `0` schaltet ihn aus |
| `zonata-radius` | `16px` | Eckenradius, das Cover nutzt den doppelten Wert |
| `zonata-scroll-fade` | `48px` | Breite der Randausblendung beim Scrollen |

Die Oberfläche ist bei deutscher HA-Sprache deutsch, sonst englisch.

## Version und Aktualisierung

- **Wozu:** Erkennen, welche Fassung der Karte der Browser geladen hat.
- **Aufruf:** Entwicklerwerkzeuge des Browsers (F12), Reiter „Konsole“: Beim Laden steht dort einmal `Zonata 1.0.0 abc1234` (Version und kurzer Git-Hash des Stands, aus dem die Datei gebaut wurde). Die ersten Zeilen von `zonata-card.js` nennen Version und Lizenzen.
- **Beispiel:** Nach einem Update steht noch die alte Version da: Der Browser hat die Datei zwischengespeichert. Strg+F5, in der HA-App „Frontend-Cache zurücksetzen“. Bei manueller Installation die Ressource auf `?v=` + nächste Zahl ändern.
- **Aufbau:** `vite.config.ts` setzt Version (aus `package.json`) und Git-Hash beim Bauen ein. Änderungen stehen in `CHANGELOG.md`, Lizenzen der gebündelten Pakete in `THIRD-PARTY-NOTICES.md`.
- **Rechte und Grenzen:** nur lesend, eine Zeile in der Konsole, keine Zustände oder Einstellungen.

## Prüfungen auf GitHub und Release

- **Wozu:** Jeder Stand auf GitHub wird automatisch geprüft. Ein Release bekommt die fertige Datei `zonata-card.js`, die Marketplace und HACS installieren.
- **Aufruf:**
  - Push auf `main`, jeder Pull Request oder „Run workflow“ im Reiter „Actions“: Workflow „CI“.
  - Release auf GitHub veröffentlichen (Tag `v` + Version aus `package.json`, etwa `v1.0.0`): Workflow „Release“.
  - Nach einem erfolgreichen „Release“, montags früh und mit „Run workflow“: Workflow „HACS validation“.
  - Wöchentlich: Dependabot schlägt Updates für npm-Pakete und Actions als Pull Request vor, ohne Hauptversionen (`.github/dependabot.yml`); Sicherheitsupdates kommen immer. Dependabot-PRs werden nie gemergt, sondern als eigener Commit von LufakoHA übernommen und danach geschlossen.
- **Reihenfolge bei einer neuen Version:** Version in `package.json` und `CHANGELOG.md` erhöhen, committen, pushen. Erst wenn „CI“ auf `main` grün ist, das Release anlegen. Danach müssen „Release“ und „HACS validation“ grün sein.
- **Beispiele:**
  - Push mit einem Formatierungsfehler: „CI“ wird rot, im Schritt `npm run lint` steht die Datei.
  - Release `v1.0.0` veröffentlicht: Nach etwa zwei Minuten hängt `zonata-card.js` am Release, danach läuft „HACS validation“. Heißt der Tag anders als die Version in `package.json`, bricht „Release“ ab, hängt nichts an, und „HACS validation“ läuft nicht.
- **Einstellungen:** `.github/workflows/ci.yml`, `release.yml` und `hacs.yml`, `.github/dependabot.yml`, `hacs.json` (Name, Dateiname, älteste HA-Version 2024.11.0).
- **Aufbau:** „CI“ führt Linter samt Formatierung, Tests, Typprüfung mit Bundle-Prüfung und `check:history -- HEAD` aus (nur der geprüfte Stand mit seinem Verlauf; lokal vor jedem Push alle Zweige). „Release“ baut und lädt die Datei mit `gh release upload` hoch. „HACS validation“ (`hacs/action`, Kategorie `plugin` = Dashboard) prüft das Repository so, wie HACS und der Marketplace es lesen; sie sucht `zonata-card.js` im neuesten Release und läuft deshalb erst danach. Alle Actions sind per Commit-Hash festgelegt. `tests/release.test.ts` prüft lokal, dass Dateiname, Kategorie, Mindestversion in README und `hacs.json` sowie die Rechte der Workflows zusammenpassen.
- **Rechte und Grenzen:** Lesend, nur der Release-Job darf Releases dieses Repos beschreiben. Keine Secrets nötig, es gilt das automatische `GITHUB_TOKEN`. Gitleaks und die Wortliste `.private-words` laufen nur lokal (Commit-Hook, `npm run check:secrets`), auf GitHub prüft `check:history` ohne Wortliste.
- **Fehlerbilder:**
  - „HACS validation“ rot mit „topics“, „description“ oder „issues“: Im Repo fehlen Beschreibung, Themen oder die Issues (Einstellungen der Startseite des Repos).
  - „HACS validation“ rot, weil `zonata-card.js` fehlt: Es gibt noch kein Release, oder „Release“ ist gescheitert.
  - Release ohne Datei: Workflow „Release“ im Reiter „Actions“ ansehen; häufigster Grund ist ein Tag, der nicht zur Version passt.

## Vorschau

- **Wozu:** Die Karte ohne Home Assistant und ohne Lautsprecher ansehen.
- **Aufruf:** im Projektordner `npm run dev`, dann `http://127.0.0.1:5190/` im Browser öffnen. Beenden mit Strg+C.
- **Beispiele:** `http://127.0.0.1:5190/?width=390&theme=light&lang=en` zeigt die helle Handy-Ansicht (mittel) auf Englisch, `…&layout=full` die volle Ansicht in Handy-Breite.
- **Einstellungen:** Auswahlfelder für Breite, Farben, Sprache, Dienste, Modell (`show_model`), Favoriten (normal, viele mit 30 Einträgen, Bildformate mit Bildern im Quer- und Hochformat und einem sehr großen Bild, keine, Ladefehler; lädt die Seite neu), Favoritenbilder (`show_favorite_images`), Begleitkarten (`companions`: Räume als Leiste oder Liste, dazu `fav_style`, `rooms_rows`, `fav_rows`), Editor (Haupt-, Raum- oder Favoriten-Karte), Höhe (automatisch, fest 480 px, höchstens 560 px), Ansicht (`layout`: automatisch, voll, mittel, mini), Spalten, Zeilen und Abschnitt (stellen das Abschnitte-Layout nach), Raumnamen (kurz oder lang), Lauftext (`marquee`), Schnellzugriff (`quick_access_style`: Raster, Reihe, aus), Schnellzugriff zeigen (`show_quick_access`), Lage (besondere Zustände: kein Lautsprecher erreichbar, es läuft nichts, spielt ohne Titel, „Bad“ ist kein Sonos, ohne Klangeinstellungen, Gruppe zerfällt nach 8 Sekunden; lädt die Seite neu) und Editor (`editor=on`, zeigt den grafischen Editor mit einfachen Ersatzfeldern und die Konfiguration als Text). Die Auswahl steht in der Adresse und übersteht ein Neuladen. Namen in der Adresse: `width`, `theme` (`none`, `dark`, `light`, `nachtglas`), `lang`, `services`, `model`, `favorites`, `favorite_images`, `height` (`auto`, `fixed`, `max` oder eine Zahl), `layout`, `columns` (3 bis 12), `rows` (2 bis 12), `section` (`320`, `374`, `500`, `1016`), `names` (`short`, `long`), `marquee` (`on`, `off`), `quick`, `show_quick` (`default`, `on`, `off`), `scenario` (`normal`, `offline`, `idle`, `untitled`, `foreign`, `no_eq`, `dissolve`), `ha_header` (`on`: feste Kopfzeile von 56 px wie in Home Assistant). `width` nimmt auch jede Zahl, etwa `width=720`. Steht ein Name doppelt in der Adresse, gilt der letzte. „Dienste“ stellt langsame Antworten, einen Lautsprecher ohne Reaktion und Fehler nach. Neu laden setzt alles zurück.
- **Aufbau:** `dev/`, mit nachgestellten Daten aus `dev/mock-hass.ts`, besonderen Lagen aus `dev/scenarios.ts` und nachgestellten Diensten aus `dev/simulator.ts`.
- **Rechte und Grenzen:** nur am eigenen Rechner erreichbar, keine Verbindung zu Home Assistant, kein Teil des Bundles.
- **Fehlerbilder:** „Port 5190 is already in use“: Es läuft schon eine Vorschau.

## Test-Instanz

- **Wozu:** Die Karte in der eigenen Home-Assistant-Test-Instanz ausprobieren (Editor, Themes, Sections), ohne von Hand zu kopieren. Der echte Home Assistant bleibt unberührt.
- **Aufruf:** im Projektordner `npm run deploy:test` (in PowerShell bei gesperrter Skriptausführung `npm.cmd run deploy:test`). Ist Zonata auf der Test-Instanz über den Marketplace installiert: `npm.cmd run deploy:test -- --switch` stellt nach Rückfrage auf die manuelle Ressource um.
- **Ablauf:**
  1. `.env` lesen und prüfen (`HA_TEST_URL`, `HA_TEST_TOKEN`).
  2. Per WebSocket an der Test-Instanz anmelden. Ist dort die Sonos-Integration eingerichtet, ist es nicht die Test-Instanz: Abbruch ohne Änderung.
  3. Prüfen, ob die Samba-Freigabe `\\<Host aus HA_TEST_URL>\config` erreichbar ist.
  4. Ressourcen lesen. Gibt es einen Zonata-Eintrag außer `/local/zonata-card.js` (Marketplace oder HACS, etwa `/local/community/zonata/zonata-card.js` oder `/hacsfiles/zonata/zonata-card.js`), bricht das Skript ab und ändert nichts, denn daneben lüde die Karte doppelt. Mit `-- --switch` zeigt es den Eintrag und fragt in der Konsole nach; nur nach „ja“ geht es weiter. Ohne Konsole (nicht interaktiv) stellt es nie um.
  5. Bauen wie mit `npm run build` (Typen, Bundle-Prüfung).
  6. `dist/zonata-card.js` nach `config/www/` kopieren; fehlt `www`, wird es angelegt.
  7. Nur nach „ja“ bei `--switch`: den Marketplace-Eintrag unter den Ressourcen löschen.
  8. Die Dashboard-Ressource `/local/zonata-card.js?v=…` um eins hochzählen oder mit `?v=1` anlegen.
  9. Zum Schluss an den Rückweg erinnern: Einstellungen > Marketplace > Zonata > Redownload, danach die Ressource `/local/zonata-card.js` und die Datei `config/www/zonata-card.js` entfernen.
- **Beispiele:** Ausgabe bei Erfolg: „Anmelden an der Test-Instanz …“, „Bauen …“, „zonata-card.js nach config/www kopiert.“, „Ressource aktualisiert: /local/zonata-card.js?v=5“, „Fertig. Im Browser die Seite neu laden (Strg+F5).“ und der Rückweg zum Marketplace. Neben dem Marketplace: „Abbruch: Zonata ist auf der Test-Instanz über den Marketplace installiert (/local/community/zonata/…). … Es wurde nichts verändert. Zum Umstellen …: npm.cmd run deploy:test -- --switch“.
- **Einstellungen:** `.env` im Projektordner (Vorlage `.env.example`): `HA_TEST_URL` (nur Protokoll, Host und Port, etwa `http://ha-test.example`; neue Installationen nutzen seit 2026.8 Port 80, ältere `:8123`) und `HA_TEST_TOKEN` (langlebiges Token eines Administratorkontos der Test-Instanz). Voraussetzungen: Samba-Add-on auf der Test-Instanz, Freigabe einmal im Explorer geöffnet und angemeldet (Windows merkt sich die Anmeldung), Dashboards im UI-Modus (Standard). Zeitgrenze je Schritt 60 Sekunden, weil die Test-Instanz langsam ist.
- **Aufbau:** `scripts/deploy-test.mjs` (Aufruf), `scripts/deploy-lib.mjs` (Ablauf), Tests mit nachgestelltem WebSocket und Dateisystem in `tests/deploy.test.ts`. Kein zusätzliches Paket: Node bringt WebSocket mit.
- **Rechte und Grenzen:** schreibend, nur auf der Test-Instanz: eine Datei in `config/www/` und die Ressource der Karte; einen Marketplace-Eintrag löscht es nur mit `--switch` und nach „ja“ in der Konsole. Spricht nur die Adresse aus `.env` an. Adresse und Token erscheinen in keiner Ausgabe; der Token steht nur in der Anmeldenachricht, nie in einer Adresse. Das Samba-Passwort kennt das Skript nicht, es nutzt die Anmeldung von Windows.
- **Fehlerbilder:**
  - „.env fehlt …“: `.env.example` nach `.env` kopieren und ausfüllen.
  - „Abbruch: Zonata ist … über den Marketplace installiert“: Entweder beim Marketplace bleiben (nichts tun) oder mit `npm.cmd run deploy:test -- --switch` umstellen.
  - „Umstellen geht nur mit Rückfrage in einer Konsole“: Der Befehl lief ohne Konsole, etwa aus einem anderen Programm. In PowerShell direkt starten.
  - „Die Samba-Freigabe „config“ der Test-Instanz ist nicht erreichbar …“: Samba-Add-on starten und `\\<Host>\config` einmal im Explorer öffnen.
  - „Anmeldung abgelehnt …“: Token ungültig oder abgelaufen; neues Token anlegen.
  - „Keine Verbindung zur Test-Instanz …“ oder „antwortet nicht“: VM aus, Adresse oder Port in `.env` falsch (neue Installationen können auf Port 80 laufen) oder Instanz überlastet.
  - „Home Assistant meldet: …“ beim Anlegen der Ressource: Dashboards im YAML-Modus oder Konto ohne Administratorrechte.
  - „Hinweis: Der Ordner www war neu …“: Home Assistant einmal neu starten, sonst liefert `/local/` die Datei nicht aus.

## Schnellreferenz

| Aufruf | Wirkung |
|---|---|
| Tipp auf einen Raum | Raum auswählen |
| Tipp auf „Räume & Gruppen“ (schmale Karte) | Liste auf- und zuklappen |
| Escape in der aufgeklappten Raumliste | Liste schließen |
| Räume-Symbol (mittlere und Mini-Ansicht) | Fenster „Räume & Gruppen“ mit Gruppieren und „Alle Räume pausieren“ |
| Pfeil-Symbol oder Tipp auf das Cover (mittlere und Mini-Ansicht) | volle Ansicht als Fenster öffnen |
| X, Escape, Tipp daneben, nach unten wischen | volle Ansicht schließen |
| „⋯“ in der Kopfzeile (schmale Karte) | Menü mit Räume, Klang & EQ, Timer, Gruppieren und voller Ansicht |
| Chip oder Zeile in der Raum-Karte | Raum in allen verbundenen Karten wählen |
| Zeile der zugeklappten Raum-Liste | Liste auf- und zuklappen (Escape klappt zu) |
| Gruppieren-Symbol am Ende der Raum-Leiste | „Räume gruppieren“ mit dem gewählten Raum als Hauptraum |
| Langes Drücken, Rechtsklick, Kontextmenü-Taste oder Umschalt+F10 auf einem Chip | „Räume gruppieren“ mit diesem Raum als Hauptraum |
| Kachel in der Favoriten-Karte | Favorit im gewählten Raum spielen |
| Wischen in der Favoritenreihe (`quick_access_style: row`) | weitere Favoriten zeigen |
| Mausrad, Wischen, Bild ab/auf in Liste oder Favoriten | in der Karte scrollen |
| Play/Pause, Zurück, Weiter, Zufall, Wiederholen | steuert Raum oder Gruppe |
| Balken ziehen | im Titel springen |
| Regler „Lautstärke“ oder „Gruppenlautstärke“ | Lautstärke stellen |
| Pfeil neben „Gruppenlautstärke“ | Regler der einzelnen Räume zeigen und schließen |
| Lautsprecher-Symbol | stumm schalten, wieder einschalten |
| „Gruppieren“ | Fenster zum Verbinden und Trennen öffnen |
| Reiter „Wiedergabe“ / „Sonos Favoriten“ | Ansicht wechseln (auch Pfeiltasten) |
| Kachel eines Favoriten | Favorit im gewählten Raum oder in der Gruppe abspielen |
| „Alle anzeigen“ | Reiter „Sonos Favoriten“ öffnen |
| „Erneut laden“ | Favoriten neu laden |
| „Klang & EQ“ | Fenster mit Bass, Höhen und Schaltern öffnen |
| Regler „Bass“, „Höhen“ | Klang einstellen |
| Schalter „Loudness“, „Nachtmodus“, „Sprachverbesserung“ | ein- und ausschalten |
| „Einschlaftimer“, dann eine Zeit | Timer setzen |
| „Einschlaftimer“, dann „Timer löschen“ | Timer löschen |
| Escape, „Fertig“ oder Klick neben das Fenster | Fenster schließen |
| „Alle Räume pausieren“ | pausiert jeden spielenden Raum der Karte |
| `npm run dev` | Vorschau starten |
| `npm run check` | alle Prüfungen außer Gitleaks |
| `npm run check:secrets` | Gitleaks über alle Commits |
| `npm run check:history` | private Angaben in jeder Fassung jeder Datei aller Commits und Zweige, dazu Nachrichten, Autor- und Committer-Adressen; dazu Dateien, die nur lokal bleiben (`.env`, `.private-words`, `CLAUDE.md`, `docs/KONZEPT.md`, `referenz/`, `screenshots/`); `-- main` prüft nur den Verlauf von `main`; Pflicht vor jedem Push |
| `npm run images` | Bilder der README aus der Vorschau nach `docs/images/` (Englisch, ohne Bedienleiste); danach `npm run check:privacy` und die Bilder ansehen |
| `npm run deploy:test` | Karte bauen und in die Test-Instanz ausrollen; bricht neben einer Marketplace-Installation ab |
| `npm run deploy:test -- --switch` | wie oben, stellt nach Rückfrage („ja“) vom Marketplace auf die manuelle Ressource um |
| `npm run screenshots` | Bilder nach `screenshots/`, mit `-- b-` nur die eines Pakets; misst dabei Textkontrast und abgeschnittene Texte. Mit `-- webkit` in der Technik von Safari, nach `screenshots/webkit/` |
| `npm run check:layout` | prüft in Chrome Kartenhöhe, Ansichten, Fenster, Einzelregler, Schnellzugriff und alle Größen im Abschnitte-Layout; `-- sections` prüft nur diese Größen, `-- tiles` nur Kachelbilder in allen Formaten, `-- header` nur Popover unter der Kopfzeile, `-- webkit` prüft alles in der Technik von Safari |
| `npx playwright-core install webkit` | lädt WebKit, die Technik von Safari, einmalig für die beiden Prüfungen mit `-- webkit` |
