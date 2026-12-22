# FISH.IO – Evolution of the Ocean

2D-Unterwasser-Survival im Browser: als winziger Fisch starten, Kleinere fressen, Größeren ausweichen und sich in sieben Stufen zum Apex Predator entwickeln.

## Spielen

- **Ohne Installation:** `dist/fish-io.html` herunterladen und doppelklicken.
- **Aus dem Quellcode:** `npm start`, dann http://localhost:5173 öffnen (Node 20 oder neuer, keine Abhängigkeiten).

Benötigt einen Browser mit WebGL2. Der Fortschritt liegt im `localStorage` des Browsers.

| | Desktop | Handy |
|---|---|---|
| Schwimmen | Maus oder WASD/Pfeile | irgendwo wischen (Joystick) |
| Dash | Linksklick oder Leertaste antippen | großen Knopf antippen |
| Speed Boost | Linksklick, Leertaste oder Shift halten | großen Knopf halten |
| Magnet, Schild, Unsichtbarkeit, Gift | 1–4 oder Q E R F | Knöpfe |
| Pause | P oder Esc | Pause-Knopf |

Zahlen über den Fischen: Grün ist Beute, Rot frisst dich, Gelb ist ungefähr gleich groß.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/sim` | Spielregeln, KI, Spawns, Bosse. Kein DOM, fester 60-Hz-Takt, bei gleichem Seed reproduzierbar |
| `src/data` | Fischarten, Gebiete, Bosse, Modi, Shop, Missionen (hier wird ausbalanciert und erweitert) |
| `src/render` | WebGL2-Renderer. Alle Grafiken werden beim Start im Code gemalt und im Shader beleuchtet und animiert |
| `src/audio` | Ton ohne Audiodateien: `bank.js` berechnet beim Laden alle Klänge, `music.js` enthält die Stücke (Menü, fünf Gebiete, Boss, Niederlage), `sfx.js` die Effekte |
| `src/core` | Mathematik, Spielstand, Missionsfortschritt |
| `src/ui` | Menüs, HUD, Eingabe, Vibration (`haptics.js`), Auftritte wie Niederlage, Boss und Belohnung (`moments.js`) |
| `src/main.js` | Verbindet alles |

**Multiplayer später:** `World` kennt beliebig viele Spieler (`addPlayer`, `setInput(id, …)`, `step`) und meldet Änderungen über `events`. Sie läuft unverändert in Node, könnte also auf einem Server rechnen. Netzwerkcode gibt es noch nicht; die Rivalen in der Rangliste sind KI-Gegner.

## Schwierigkeit

Die ganze Kurve steht in `src/data/difficulty.js`, eine Zeile je Evolutionsstufe: Anteil und Größe der Räuber, wie viele gleichzeitig jagen dürfen, Sichtweite, Ausdauer, Schaden, Ruhepausen. `node tools/balance.mjs 24 6` lässt einen unbeholfenen Bot 24 Runden spielen und zeigt, wann er stirbt und wächst.

Handys spielen bevorzugt im Querformat, Hochformat bleibt möglich.

## Ton und Vibration

Beides lässt sich in den Einstellungen getrennt abschalten. „Weniger Effekte“ beruhigt Menüs, Partikel und Bildschirmwackeln; die Systemeinstellung für reduzierte Bewegung wird ebenfalls beachtet. Vibration braucht einen Browser mit `navigator.vibrate` (Android). Safari auf dem iPhone bietet das Webseiten nicht an, dort ist der Schalter entsprechend beschriftet.

## Entwickeln

- `npm test`: Simulation, Bosse, Modi, Challenges, Spielstand, Tagesbelohnung, Täter-Erfassung, Vibration, Musik
- `node tests/e2e.cjs desktop` (auch `phone`, `landscape`): bedient das echte Spiel im Browser. Ein zweites und drittes Argument wählen Bildordner und Teil (`shop`, `runde`, `modi`). Braucht Playwright und ein laufendes `npm start`
- `npm run build`: erzeugt `dist/fish-io.html`

Schriften: Kanit und Nunito, beide SIL Open Font License (`assets/OFL-*.txt`).
