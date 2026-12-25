# ha-eg-card

Grundriss fürs Wall Panel: das Haus als aufgeschnittenes 3-D-Puppenhaus, Erdgeschoss und Obergeschoss nebeneinander, und alle Lichter, Rollos, Türen, Fenster, Bewegungsmelder und Hausgeräte als Nadeln an ihrem echten Platz. So sieht man sofort, wo was an ist, und kann es dort auch schalten.

![Vorschau hell](docs/vorschau.png)

![Vorschau dunkel](docs/vorschau-dunkel.png)

![Vorschau am Tag](docs/vorschau-tag.png)

Die Bilder zeigen ein ausgedachtes Musterhaus mit Beispielzuständen.

## Was die Karte zeigt

- **Kopf** wie bei den anderen Wall-Panel-Karten: Zustand des Hauses („Terrassentür offen“, „Bewegung“, „Alles zu“), darunter was gerade an ist, rechts eine Übersicht (Lichter an, offen, Bewegung, Rollos unten, Geräte laufen).
- **Grundriss** je Geschoss, Wände auf Brüstungshöhe aufgeschnitten, Fenster als Glas, Treppe, Möbel und Raumnamen.
- **Energiezeile** (mit `energy`): Solar, Speicher (Ladestand, lädt oder entlädt), Hausverbrauch und Netz (Bezug oder Einspeisung).
- **Sonne** (mit `sun`): Ein Sonnensymbol wandert am Bildrand um das Haus, dorthin, wo die Sonne gerade steht. Fenster mit direkter Sonne leuchten. Bei bewölktem Himmel ist das Symbol blass und kein Fenster leuchtet.
- **Nachtansicht** (mit `sun`): Nach der Dämmerung werden die Pläne dunkel, und Räume mit Licht leuchten kräftiger, auch im hellen Thema.
- **Nadeln** mit Farben, die auf allen Karten dasselbe bedeuten:

| Was | Aussehen |
|---|---|
| Licht an | gelb gefüllt, der Raum bekommt einen warmen Schein |
| Bewegung | orange, pulsiert, Sichtkegel der Kamera auf dem Boden |
| Tür / Fenster | grün = zu, rot = offen |
| Rollo | Balken neben der Nadel zeigt, wie weit es unten ist |
| Hausgerät läuft | Ring zeigt den Fortschritt, daneben „fertig 22:40“ |
| Klingel | violett, solange das Klingeln frisch ist |
| aus / ruhig | grau |
| keine Verbindung | gestrichelt, „nicht erreichbar“ oder „fehlt“ |

## Bedienung

- **Antippen** einer Lichtnadel schaltet das Licht um.
- **Antippen** eines Rollos öffnet das Rollo-Menü: Auf, Stopp, Zu, Schieber für die Stellung in 1-%-Schritten, Knöpfe −1 und +1 zum Feinstellen, 25/50/75 % offen, der Zeitplan und Knöpfe für Rollo-Gruppen („Alle Rollos EG“). Das Menü schließt sich nach 20 Sekunden ohne Eingabe von selbst.
- **Antippen** einer Nadel mit `navigation_path` wechselt in diese Ansicht (z. B. zur Systeminfo-Karte).
- **Halten** (½ Sekunde) öffnet bei jeder Nadel das Detailfenster von Home Assistant.
- Schalter und Hausgeräte schalten beim Antippen bewusst **nicht** um, sondern öffnen das Detailfenster. Mit `tap: toggle` lässt sich das ändern.

![Rollo-Menü](docs/vorschau-rollo-menue.png)

### Alles steuern

Der Knopf **Alles steuern** im Kopf öffnet eine Liste aller Nadeln, sortiert nach Licht, Rollos, Geräten und Türen/Fenster/Bewegung, wahlweise für alle Geschosse oder eines. So muss man nichts im Plan suchen. Oben stehen die Schnellknöpfe „Alle Lichter aus“ und die Rollo-Gruppen. Antippen einer Zeile wirkt wie Antippen der Nadel, Halten öffnet die Details. Mit `control: false` verschwindet der Knopf.

![Alles steuern](docs/vorschau-steuern.png)

## Einbau

1. In HACS als benutzerdefiniertes Repository hinzufügen (Typ „Dashboard“) und `ha-eg-card` installieren.
2. Eine Ansicht vom Typ `panel` anlegen und die Karte hineinsetzen. Eine vollständige Vorlage steht in [examples/wandpanel.yaml](examples/wandpanel.yaml).

```yaml
type: custom:ha-eg-card
theme: auto
floors:
  - name: EG
    size: [9, 11]
    walls:
      - {from: [0.3, 6], to: [8.7, 6.15], gaps: [[3.5, 4.4]]}
    rooms:
      - {name: Wohnen, pos: [4.5, 3]}
    markers:
      - {entity: light.wohnzimmer, name: Licht Wohnen, pos: [4.2, 3.6], glow: [0.3, 0.3, 8.7, 6]}
```

## Maße

Alles in Metern, vom Hausplan abgelesen. **x** läuft von links nach rechts, **y** von hinten (Garten) nach vorn (Straße), **z** nach oben. Die Straße liegt damit unten im Bild. Punkte immer als `pos: [x, y]` schreiben, nicht als `y:` (YAML macht aus dem Schlüssel `y` ein `true`).

## Einstellungen

| Schlüssel | Bedeutung | Standard |
|---|---|---|
| `theme` | `light`, `dark` oder `auto` (folgt Home Assistant) | `light` |
| `title` | Name des Hauses in der Übersicht | `Haus` |
| `height` | Höhe der Karte | ganze Ansicht |
| `layout` | `tabs` zeigt die Geschosse einzeln mit Reitern (bei mehr als zwei Geschossen automatisch) | nebeneinander |
| `view.rotate` | Drehung des Grundrisses in Grad; negativ zeigt die linke Hausseite, positiv die rechte | `-15` |
| `view.tilt` | Neigung in Grad | `42` |
| `view.wall_height` | Schnitthöhe der Wände | `0.8` |
| `view.pin_height` | Höhe der Nadelköpfe, wenn `z` fehlt | `1.2` |
| `view.text` | Faktor für Schrift und Nadeln | `1` |
| `energy` | Energiezeile: Entitäten `solar`, `soc` (Ladestand), `battery` (Speicherleistung: plus lädt, minus entlädt), `house`, `grid_import`, `grid_export`. `invert_battery: true` dreht das Vorzeichen, `navigation_path` ist das Ziel beim Antippen. Was fehlt, erscheint nicht | – |
| `sun` | Sonne im Plan: `entity` (Standard `sun.sun`), `front_azimuth` (Himmelsrichtung der Straßenseite in Grad: 90 Ost, 180 Süd, 270 West; Standard `180`), `weather` (Wetter-Entität, damit bei Wolken kein Fenster leuchtet), `min_elevation` (ab dieser Sonnenhöhe zählt direkte Sonne, Standard `3`) | – |
| `season` | Jahreszeit der Bilder fest vorgeben: `spring`, `summer`, `autumn`, `winter` oder `snow` | nach Datum und Wetter |
| `snow` | Schnee: `hours` (so lange bleibt er nach dem letzten Schneefall liegen, höchstens bis 3 Grad), `entity` (eigene Entität entscheidet: `on` oder Wert über 0), `false` schaltet Schnee aus | Wetter aus `sun.weather`, 12 Stunden |
| `night` | Nachtansicht: `false` aus, `true` immer an | folgt `sun` |
| `control` | Knopf „Alles steuern“ im Kopf | `true` |
| `cover_groups` | Rollo-Gruppen im Rollo-Menü: Liste mit `entity`, `name` | – |
| `schedules` | Zeitpläne in „Alles steuern“: Liste mit `name`, `days` (nur Text), `automation`, `time`, siehe [Zeitpläne](#zeitpläne) | – |
| `actions` | Knöpfe im Kopf: Liste mit `name`, `icon`, `service`, `entity`, `data` | – |
| `hold_ms` | Haltezeit für das Detailfenster | `500` |
| `menu_close_s` | Rollo-Menü schließt nach so vielen Sekunden | `20` |
| `recent_s` | so lange gilt Bewegung oder Klingeln als frisch | `300` |
| `floors` | Liste der Geschosse, siehe unten | – |

### Geschoss

| Schlüssel | Bedeutung |
|---|---|
| `name`, `title` | Kurzname (Reiter) und Überschrift |
| `size` | Außenmaß `[Breite, Tiefe]` |
| `wall` | Dicke der Außenwand (Standard `0.3`) |
| `openings` | Öffnungen in der Außenwand: `side` (`front`, `back`, `left`, `right`), `from`, `to` (entlang der Wand), `type` (`window`, `door`, `glass` für raumhohe Verglasung), bei Fenstern `sill` (Brüstung, Standard `0.85`) |
| `walls` | Innenwände als Rechteck `from: [x, y]`, `to: [x, y]`, dazu `gaps` (Türöffnungen entlang der Wand) und `height` |
| `furniture` | Schränke, Kücheninsel, Bett …: `from`/`to` oder `poly`, dazu `height` |
| `marks` | flache Flächen obenauf (Kochfeld, Spüle): `from`/`to` oder `poly`, `z`, `fill` |
| `stairs` | Treppe, entweder Stufe für Stufe (`poly`, `z0`, `z1`) oder gerade in einer Zeile: `from`, `to`, `steps`, `rise`, `up` (Richtung nach oben) und `start` (im OG z. B. `-2.66`, dann liegt sie im Treppenauge) |
| `holes` | Aussparungen im Boden (Treppenauge) als Liste von Punkten |
| `rooms` | Raumnamen: `name`, `pos`, `small` |
| `labels` | weitere Beschriftungen: `text`, `pos` |
| `ground` | Außenbereich, leicht angedeutet: Flächen mit `from`/`to` oder `poly` und `kind` (`lawn` Rasen, `bed` Beet, `paving` Pflaster, `terrace` Terrasse, `street` Straße). Mit `height` wird daraus ein flacher Block (Garage, Gartenhaus), mit `open` (`front`, `back`, `left`, `right`) eine Garage ohne Dach, die an dieser Seite offen ist. Zählt nicht zur Bildgröße, der Plan bleibt so groß wie ohne. |
| `level` | Höhe des Fußbodens über dem Boden des Bildes in Metern, z. B. `2.9` fürs Obergeschoss, damit das Grundstück auf allen Bildern an derselben Stelle liegt |
| `picture` | Bild statt des gezeichneten Hauses, siehe [Eigene Bilder](#eigene-bilder) |
| `markers` | Nadeln, siehe unten |

### Nadel

| Schlüssel | Bedeutung |
|---|---|
| `entity` | Entität; ohne Entität ist die Nadel nur ein Hinweis (z. B. Wall Panel) |
| `name`, `short` | Beschriftung und Kurzname für den Kopf |
| `pos`, `z` | Lage am Boden und Höhe des Nadelkopfs |
| `anchor` | Seite der Beschriftung fest auf `left` oder `right`. Ohne Angabe ordnet die Karte selbst: Namen stehen nach außen, und wo sie etwas verdecken würden, wechseln sie die Seite oder rücken etwas hoch oder runter |
| `type` | wird erkannt; setzen, wenn es nicht passt: `light`, `switch`, `cover`, `motion`, `opening`, `bell`, `appliance`, `info` (z. B. `type: light` für einen Lichtschalter, der als `switch.` angelegt ist). `type: motion` geht auch mit `image.` oder `event.`, wenn deren Zustand der Zeitpunkt der letzten Bewegung ist |
| `icon` | `bulb`, `blinds`, `camera`, `walk`, `door`, `window`, `washer`, `dishwasher`, `stove`, `oven`, `server`, `battery`, `tablet`, `bell`, `plug`, `switch`, `dot` oder ein passender `mdi:`-Name |
| `glow` | Raum, der bei Licht an leuchtet: `[x0, y0, x1, y1]` |
| `light_picture` | Lichtebene dieser Lampe zum Bild, siehe [Eigene Bilder](#eigene-bilder) |
| `cone` | Sichtkegel bei Bewegung: `direction` (Grad im Plan: 0 = nach rechts, 90 = nach vorn, -90 = nach hinten), `spread`, `length`, `always` |
| `value` | Entität, deren Wert unter dem Namen steht (Leistung, Ladestand) |
| `power` | nur ohne `entity`: Speicherleistung, zeigt „lädt“ oder „entlädt“ neben `value`, der Ring zeigt den Ladestand; `invert_power: true` dreht das Vorzeichen |
| `status` | Entität, deren Zustand die Farbe bestimmt (`ok`, `warn`, `Fehler` …) |
| `operation`, `progress`, `finish` | Hausgeräte: Betriebszustand, Fortschritt in %, Endzeit |
| `schedule` | Rollo: Entität mit dem Zeitplan, steht im Rollo-Menü |
| `groups` | Rollo: eigene Gruppen statt `cover_groups` |
| `tap` | `toggle`, `menu`, `navigate`, `more-info` oder `none` |
| `navigation_path` | Ziel beim Antippen |
| `summary` | `false` nimmt die Nadel aus der Übersicht im Kopf |
| `label` | eigene, kürzere Beschriftung im Plan (die Liste „Alles steuern“ nutzt `name`), `false` blendet sie aus |

## Zeitpläne

In „Alles steuern“ lassen sich Uhrzeiten von Automationen verstellen und die Automationen ein- und ausschalten, z. B. für die Rollos. Die Automation läuft weiter in Home Assistant, die Karte stellt nur ihre Uhrzeit ein.

1. Je Uhrzeit einen Helfer „Datum und/oder Uhrzeit“ anlegen, Art „Uhrzeit“.
2. Die Automation startet zur Zeit des Helfers:

   ```yaml
   triggers:
     - trigger: time
       at: input_datetime.rollos_auf
   ```

3. In der Karte:

   ```yaml
   schedules:
     - {name: Rollos auf, days: Mo–Fr, automation: automation.rollos_auf, time: input_datetime.rollos_auf}
     - {name: Rollos zu, days: täglich, automation: automation.rollos_zu, time: input_datetime.rollos_zu}
   ```

Antippen der Uhrzeit öffnet ein Ziffernblatt, damit es auch am Wandpanel ohne Tastatur geht: `0645` oder kurz `645`, dann „Übernehmen“. − und + verstellen um 5 Minuten.

`days` ist nur die Beschriftung; an welchen Tagen etwas läuft, steht in der Automation. Ohne `time` erscheint nur der Schalter, ohne `automation` nur die Uhrzeit.

## Eigene Bilder

Statt des gezeichneten Hauses kann je Geschoss ein gerendertes Bild unter den Nadeln liegen, z. B. aus Blender. Es wechselt mit der Tageszeit und mit der Jahreszeit. Meldet die Wetter-Entität Schnee, erscheint das Schneebild.

```yaml
floors:
  - name: EG
    size: [9, 11]
    picture:
      box: [-7, -8, 14, 16]
      day: /local/haus/eg-tag.webp
      evening: /local/haus/eg-abend.webp
      night: /local/haus/eg-nacht.webp
      seasons:
        autumn: {day: /local/haus/eg-herbst-tag.webp}
        winter: {day: /local/haus/eg-winter-tag.webp}
        snow: {day: /local/haus/eg-schnee-tag.webp}
    markers:
      - {entity: light.wohnzimmer, name: Licht Wohnen, pos: [4.2, 3.6], light_picture: /local/haus/eg-licht-wohnen.webp}
```

- Die Bilder gehören nach `/config/www/…` in Home Assistant und sind dann unter `/local/…` erreichbar. Achtung: Was dort liegt, ist ohne Anmeldung abrufbar, wenn jemand die Adresse kennt.
- **box** ist die Lage des Bildes `[x, y, Breite, Höhe]` in Metern der Projektion, mit der Hausmitte bei 0/0. Die Kamera muss parallel (orthografisch) blicken und dieselbe Drehung und Neigung haben wie `view.rotate` und `view.tilt`. In Blender ist das eine Kamera mit der Drehung (`tilt`, 0, `rotate`), wenn y im Modell nach hinten zeigt. Der Fußboden jedes Geschosses liegt auf Höhe `level` (Vorgabe 0).
- Haben alle Geschosse ein Bild, zeigt die Karte genau den Bereich der Bilder.
- **day**, **evening** (Sonne nach Mittag unter 6 Grad), **night** (wie die Nachtansicht): Fehlt ein Bild, nimmt die Karte das nächstbeste.
- **seasons** kennt `spring` (ab März), `summer`, `autumn`, `winter` und `snow`.
- **light_picture** ist dasselbe Bild nur mit dem Licht dieser Lampe, alles andere schwarz. Die Karte blendet es dazu, wenn die Lampe an ist, passend zur Helligkeit. Das Nachtbild sollte deshalb ohne Lampen gerendert sein.
- **fade** (Standard `0.08`) ist die Breite des weichen Randes.
- Lädt ein Bild nicht, bleibt das gezeichnete Haus sichtbar, und die Karte versucht es alle 30 Sekunden noch einmal.

## Entwicklung

```sh
npm test                  # Logik prüfen
npm run build             # dist/ha-eg-card.js erzeugen
node test/preview.mjs     # Vorschaubilder nach docs/ (braucht Playwright)
node test/example.mjs     # examples/wandpanel.yaml aus dem Musterhaus schreiben
```

`src/logic.js` enthält alles ohne Browser (Projektion, Zeichnen, Zustände) und ist getestet, `src/card.js` die Karte selbst. Farben, Schrift und Abstände folgen dem gemeinsamen Design-System der Wall-Panel-Karten.
