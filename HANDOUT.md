# HANDOUT – quitebeyond's Spatial Audio Web Player

## Projekt in einem Satz
Browser-App (eine Datei `index.html`), die Audiospuren auf frei positionierbare virtuelle Lautsprecher in 3D legt und binaural über Kopfhörer abspielt – mit Browser-HRTF oder einer geladenen SOFA-Datei (z. B. ASH-Toolset-Export); dazu ein Kalibrier-Modus für die Atmos-Kette ash-atmos.

## Was die Kalibrierung ist (Kurzform für README)
Die SOFA wird nicht verändert. Man platziert jeden Kanal nach Gehör, bis er dort klingt, wo er stehen soll; die exportierte JSON sagt ash-atmos, aus welcher SOFA-Richtung jeder Kanal beim Rendern kommen soll. Sie gleicht aus, dass eigene Ohren und gemessener Kopf nicht übereinstimmen.

## Architektur kurz
Repo `ad2003/quitebeyonds-binaural-webplayer`, Branch `main`, Live-Demo über GitHub Pages (`index.html`). Alles in `index.html` (~13.700 Zeilen, Vanilla JS, kein Build). Abhängigkeiten per CDN: Three.js r128 (cdnjs), Resonance Audio, h5wasm (jsDelivr, lädt SOFA/HDF5), Google Fonts.

Wichtige Stellen (Zeilen Stand 10.12. nach #16):
- `ASH_CALIBRATION_TARGETS` / `ASH_STUDIO_CHANNELS` (~2281) – make_ir.py-Ziele + Kanal-Zuordnung, gemeinsam für Studio und Kalibrier-Dialog; `placeStudioCalibration` (~2344), `setSpeakerLayout` (~2899), `ITU_POSITIONS` (~3105, 7.1.4/7.1.6 aus den make_ir-Zielen)
- `onMouseDown` (~3730) – Ziehen im Studio (Greifpunkt-Fix in PR #18)
- `getSpeakerAnglesInHeadFrame` (~6162) – Winkel im Kopf-Frame (Player-Konvention: Azimut im Uhrzeigersinn, rechts positiv)
- Realtime-Ziehen mit SOFA: `_xfadeToPanner` / `_xfadeToKU100` (~6382/6449), `_updateDragPannerGain` (~6229) – Browser-Panner folgt beim Ziehen dem SOFA-Pegel der Richtung
- SOFA laden: `loadKU100SOFAFromFile` (~11192); Richtungssuche `_sofaNearest` (~11409, Einheitsvektoren + L/R-Prüfung, SOFA-Konvention links positiv); Pegel: `_measurePannerLevels` (~11418), `_scaleSofaEntries` (~11467, fester Gain pro SOFA, `normalize = false`); Limiter `_connectPlayerOutput` (~11497, −1 dBFS, Makeup kompensiert); Export `exportBinauralMix` (~11550, normalisiert nur > 0 dBFS)
- Testklänge: `transientBuffer` (~9876, Clap/Shaker/Keys, gemeinsam für Studio + Kalibrierung), `_playTestSignal` (~9559)
- Kalibrier-Dialog: Block „ASH-ATMOS CALIBRATION“ (~13316), Speicher `localStorage` `ashCalibration_v1`, Export `ash-kalibrierung.json`

## Konventionen
- Max spricht Deutsch; **UI komplett Englisch** (Open Source geplant, Umstellung in #19). Commits, Issues, PRs auf Englisch.
- JSON-Name `ash-kalibrierung.json`, `"format": "ash-atmos-kalibrierung"` und der localStorage-Key bleiben (ash-atmos.ps1 liest sie); Umbenennen nur zusammen mit ash-atmos.
- Lautsprecher in 7.1.4/7.1.6 stehen immer auf den make_ir.py-Zielen (Ziel: Studio zeigt, was die ASH-Kette rendert). Layouts heißen schlicht „7.1.4“/„7.1.6“.
- Vor Umsetzung Ansatz vorschlagen; Max entscheidet. Klangänderungen hört Max mit Kopfhörern (im Chat kein Hören möglich). Zum Testen bekommt Max eine HTML-Datei aus dem PR-Stand.
- Tests im Chat: Headless-Chromium (Playwright); CDNs sind dort gesperrt → Three.js/Resonance aus npm lokal ausliefern (Route-Handler). Synthetische SOFAs direkt als `ku100State.entries` setzen.
- Arbeit über Issues; Sol (Codex) setzt um, Max/Claude reviewen. Am Ende jeder Antwort mit Aufgabe für Sol eine kurze Notiz für Sol. PRs als Squash mergen.

## Stand (10.12.2026)
- Läuft: Mehrspur-Player, 3D-Szene, Layouts bis 7.1.6, Browser-HRTF/SOFA/Resonance, Realtime- und Render-Modus
- #3 Richtungssuche (gemeinsam Player + Kalibrierung) und #2 natürliche Pegel je Richtung: gemergt (PR #11), von Max mit ASH-SOFA angehört, kein Pegelsprung beim Ziehen
- Kalibrier-Dialog mit Testklängen Clap/Shaker/Keys/eigene Datei (PR #13); dieselben Klänge im Studio (PR #15)
- Studio 7.1.4/7.1.6 auf make_ir-Positionen, Kalibrierung anwenden/importieren/übernehmen (PR #16)
- Max' aktuelle Kalibrierung (ASH-SOFA): Ohrhöhe −10…−15°, Center −20°, FL/FR ±35°, alle Decken 60° statt 45° → Höhen werden für ihn gestaucht, die SOFA passt nicht ideal (Motiv für #9)

## Entscheidungen (Max)
- Kalibrierung lebt im Player (keine eigene App); ash-atmos liest die JSON
- Positionen aus der ASH-Kette, nicht aus der SOFA (SOFA enthält nur ein Messraster)
- Eigene HRTF aus Fotos: wenige Ohrfotos = nur Datenbank-Auswahl (#9 misst direkt, daher #9 zuerst). Echte eigene HRTF nur per Photogrammetrie (~100 Fotos) → Mesh2HRTF → SOFA: aufwendig, Ergebnis offen; erst angehen, wenn der beste ASH-Listener in #9 unbefriedigend ist (Fertig-Kriterium dann: eigene SOFA ortet im #9-Test besser)
- Nächstes Paket für „professionelle“ Kalibrierung: (1) passende HRTF wählen und (3) Kalibrierung blind prüfen – beides in #9. Danach Pegel pro Kanal; Kopfhörer-EQ und Head-Tracking erst später (Head-Tracking geht für fertig gerenderte Filme nicht)

## Verworfen
- Eigene Kalibrier-App neben dem Player
- `normalize = true` beibehalten (Richtungspegel gingen verloren) – ersetzt durch festen Gain + Pegelnachführung beim Ziehen
- Wartezeit vor dem Verschieben angeklickter Boxen – stattdessen Greifpunkt merken + 4-px-Schwelle (#17)
- Schalter „ash-atmos-Positionen“ – 7.1.4/7.1.6 nutzen die Ziele immer

## Offene Punkte
- PR #18 (#17): Greifpunkt + Klick-Schwelle beim Ziehen – Review offen, ggf. auf neues `main` rebasen
- #19 Nachträge zu #16: Export im Studio, kurze Knöpfe, **englische UI**, „Snap to SOFA“-Winkel, Kalibrierung bei Raumänderung erhalten
- #9 Ortungstest: besten Listener finden + Kalibrierung blind prüfen (Kommentar vom 10.12.)
- #6 offline ohne Google Fonts/CDNs · #4 bewegte Quellen interpolieren · #7 große SOFA schneller laden · #8 Module + Build zu einer Datei
- Später: Pegel pro Kanal in der Kalibrierung (JSON + ash-atmos)

## Nächste Aufgabe
PR #18 reviewen/mergen, #19 umsetzen lassen, dann #9.
Fertig, wenn (#9): ≥ 3 SOFAs in einer Sitzung mit ≥ 20 Versuchen je Listener, randomisiert und verschachtelt; Ranking nach mittlerem Winkelfehler mit Vorne/Hinten-Verwechslungen und Höhen-Bias; Prüfmodus vergleicht eine SOFA mit/ohne Kalibrierung pro Kanal; Ergebnis als JSON exportierbar.

## Historie
- vor 12/2026: Player gebaut, Live-Demo
- 2026-12-09: Kalibrier-Modus für ash-atmos (PR #1), Issues #2–#8
- 2026-12-10: HANDOUT angelegt; #3 + #2 (PR #11), Testklänge (PR #13, #15), 7.1.6 + Kalibrier-Sync (PR #16); Issues #17, #19; #9 um Kalibrier-Prüfung erweitert
