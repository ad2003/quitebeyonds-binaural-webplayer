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
- Ortungstest (PR #21) läuft im Entwurf, erste Läufe gemacht (siehe Ergebnisse)
- Max' aktuelle Kalibrierung (ASH-SOFA): Ohrhöhe −10…−15°, Center −20°, FL/FR ±35°, alle Decken 60° statt 45° → Höhen werden für ihn gestaucht, die SOFA passt nicht ideal (Motiv für #9)

## Entscheidungen (Max)
- Kalibrierung lebt im Player (keine eigene App); ash-atmos liest die JSON
- Positionen aus der ASH-Kette, nicht aus der SOFA (SOFA enthält nur ein Messraster)
- Bei `ash.sofa` (4128C) bleiben, bis ein Menschen-HRTF im Test besser ist; KU 100 raus
- Eigene HRTF aus Fotos: wenige Ohrfotos = nur Datenbank-Auswahl (#9 misst direkt, daher #9 zuerst). Echte eigene HRTF nur per Photogrammetrie (~100 Fotos) → Mesh2HRTF → SOFA: aufwendig, Ergebnis offen; erst angehen, wenn der beste ASH-Listener in #9 unbefriedigend ist (Fertig-Kriterium dann: eigene SOFA ortet im #9-Test besser)
- Nächstes Paket für „professionelle“ Kalibrierung: (1) passende HRTF wählen und (3) Kalibrierung blind prüfen – beides in #9. Danach Pegel pro Kanal; Kopfhörer-EQ und Head-Tracking erst später (Head-Tracking geht für fertig gerenderte Filme nicht)

## Verworfen
- Eigene Kalibrier-App neben dem Player
- `normalize = true` beibehalten (Richtungspegel gingen verloren) – ersetzt durch festen Gain + Pegelnachführung beim Ziehen
- Kuppel-Ansicht für die Antwort im Ortungstest (nicht intuitiv, verlangt präzise Höhe, die Max nicht präzise hört)
- Wartezeit vor dem Verschieben angeklickter Boxen – stattdessen Greifpunkt merken + 4-px-Schwelle (#17)
- Schalter „ash-atmos-Positionen“ – 7.1.4/7.1.6 nutzen die Ziele immer

## Ortungstest: Ergebnisse 10.12.2026 (Max, Compare listeners, 3 SOFAs à 20 Versuche)
- Alle drei Testdateien waren **Kunstköpfe**: `ash.sofa` = B&K 4128C, `ash_4128.sofa`, `ash_ku100.sofa`.
- Links/rechts (Ohrhöhe, ohne Vorne/hinten), Schnitt aus 3 Läufen: ash.sofa 17,3° · ash_4128 18,2° · KU 100 23,9° → 4128C und 4128 gleichauf, KU 100 fällt raus. Vorne/hinten-Verwechslungen bei allen gleich (16–17 von 60).
- **Höhe kommt praktisch nicht an:** Korrelation gespielt/gehört 0,03 (Clap), 0,13 (Shaker). Max: „nicht klar oben oder unten“. Passt zur Forschung (KEMAR-Kunstkopf r ≈ 0,04, eigener HRTF r ≈ 0,57).
- Bedienung war zu schwer: freie Ortung über 60 Versuche ermüdend, Kuppel-Höheneingabe nicht verständlich (Lauf 1 ganz ohne Höhe). → Umbau in PR #21 (siehe unten).

## Height check – compare (10.12.2026, `ash.sofa` = 4128C, Shaker, 2 Läufe à 24, noch ohne Pegel-Roving)
- Max: hört Höhenunterschiede beim Verschieben im Player klar, auch ohne Visuals. Der absolute Test war schwer, weil ohne Bezugspunkt.
- Ergebnis (beide Läufe, je 16 pro Richtung): **Seite 15/16** (p = 0,0003, sicher), **Vorne 11/16** (p = 0,11, unklar; Lauf 2 vorne immer „lower“ = geraten), **Hinten 4/16** (p = 0,04, **Höhe umgekehrt** gehört).
- Antwort-Bias Lauf 2: 18/24 „lower“ (p = 0,01) → bei Unsicherheit klingt der zweite Ton tiefer; evtl. Lautheit, daher Pegel-Roving ±3 dB nötig (bei Sol beauftragt).
- Folgerung: Höheninformation ist da, aber richtungsabhängig. Seiten-Decke (TSL/TSR) zuverlässig, vordere Decke (TFL/TFR) wackelig – Kalibrierung auf 60° wirkt dort eher über Klangfarbe, hintere Decke (TRL/TRR, nur 7.1.6) arbeitet gegen Max → Kandidat für Menschen-HRTF, gezielt hinten testen.
- Kalibrierung bleibt der richtige Weg für vorne/Seite; Suche nach anderer HRTF v. a. für hinten (und vorne) relevant.
- Mehrere Läufe hintereinander ermüden (Ausweichmuster) → max. 1–2 kurze Läufe pro Sitzung.

## Kopfhörer & ASH-Korrektur (10.12.2026)
- Kopfhörer: **Beyerdynamic DT 990 Pro (250 Ω)** (offener Over-Ear). Achtung: in ASH war vermutlich **DT 900** als Korrekturmodell gewählt → falsches Modell, zuerst prüfen. ASH: Headphone Target Curve = ASH Target, Compensate Headphone Roll-off an (nur Bass, +4 dB @ 20 Hz).
- Mit ASH-Kopfhörerkorrektur (gewählt: DT 900, Samples A–N/Average, Target „ASH Target“) klangen Höhen/Grillen deutlich abgeschnitten → zwischenzeitlich ohne Korrektur; **überholt** durch das neue Setup unten (DT 990 Pro/Rtings + 5128 DF).
- Folge: Die Kalibrierung (`ash-kalibrierung.json`) wurde **mit** Korrektur erstellt → ohne Korrektur neu kalibrieren oder prüfen (Decke/Ohrhöhe). Kalibrierung und Filmwiedergabe (ash-atmos, bisher „Korrektur an“) müssen dieselbe Einstellung nutzen.
- Offen/optional: Height check – compare mit vs. ohne Korrektur (seitlich/vorne), um zu sehen, ob die Korrektur die Ortung beeinflusst; bei Gleichstand gilt der Geschmack.
- Noch prüfen (Screenshot Binaural Simulation → EQ Parameters): Driver-to-Ear Interaction und Loudness Compensation müssen auf **Over/On-Ear** stehen (nicht In-Ear aus der KZ-Zeit); danach BRIR/SOFA neu erzeugen.
- Letzte Kalibrierung (mit Korrektur, 12:31): Grundebene einheitlich −20° (gleichmäßiger Versatz), alle Decken 60°; Vergleich zur 11-Uhr-Kalibrierung: Streuung 5–10° zwischen Sitzungen → Mittelwert aus zwei Sitzungen belastbarer. Decke vorne/seitlich (70°/110°) liegt im gut gehörten Bereich; TRL/TRR (150°) im Bereich mit umgekehrter Höhe → gezielt prüfen.

## Neues ASH-Setup zum Testen (10.12.2026, spät)
- Kopfhörer-Korrektur: Datenbank „Compilation“ → **Beyerdynamic DT 990 Pro → Quelle Rtings**, Headphone Target Curve **5128 DF** (Rtings misst auf B&K 5128 → passendes Paar), Smooth High Frequencies aus. Grund: „ASH Target“ senkte den Hochton zu stark (Regen weg); „Diffuse Field“ ließ die Höhen stehen. Binaural-Simulation geprüft und korrekt: Driver-to-Ear Over/On-Ear, Loudness Comp ASH Over/On-Ear, Room Target StormAudio LCR Cinema – Flat Highs. Direction Misalignment Correction: None lassen.
- Listener: **B&K HATS 1 (SS2)** (Meta Sound Sphere 2, 2024; derselbe B&K-Kopf 4× gemessen, HATS 1–4 = Wiederholungen; Raster 6° Azimut × 3° Elevation, +90…−69°). Ersetzt zum Test den bisherigen **B&K 4128C (MMHR-HRIR)** – Verdacht: dort mit Hinter-dem-Ohr-Hörgerät gemessen → könnte die umgekehrte Höhe hinten erklären.
- B&K-Einträge in ASH (aus `hrir_metadata.csv`): MMHR 4128C (Hörgerät), OlHeaD 4128C (Hörgeräte-DB, nur 91 Richtungen), B&K-4128 (DTU, nur 64 Richtungen – stand im Preset-Namen, prüfen welcher aktiv ist), SS2 HATS 1–4 (sauber). Menschen-HRTFs: >1000 aus 13 Datensätzen (u. a. HUTUBS 96, SS2 78, SADIE 18, Listen 50).
- **Ergebnis erste Kalibrierung mit neuem Setup (SS2 HATS 1 + DT 990 Pro/Rtings + 5128 DF):** Max hat zurückgesetzt und die **ITU-Standardpositionen klangen okay** – keine Spreizung (vorher Ohrhöhe −20°, Decke 60° = Rand der SOFA) nötig. Für ash-atmos: ohne Kalibrier-JSON bzw. neu exportieren (`sofa` = neue Datei). Noch bestätigen: A/B ITU vs. alte Werte an TFL und TRL; zweite Sitzung an anderem Tag.
- E-APO-Preamp: Auto-Adjust (Mid-Frequency) setzte −9,9 dB → zu leise; **manuell −5 dB** (klingt gut, bei lauten Szenen auf Clipping achten; nicht erneut Auto-Adjust auslösen). E-APO-Echtzeit nutzt FL/FR ±35°, Export ±30° (für SOFA/ash-atmos egal).
- Erster Height check – compare mit **SS2 HATS 1** (Clap, 24, ohne Roving): Seite 7/8, **Hinten 5/8** (nicht mehr umgekehrt; MMHR: 4/16), Vorne 3/8 mit **7/8 Antworten „lower“** (MMHR Lauf 2: 8/8) → vorne vermutlich Lautheits-/Reihenfolge-Hinweis statt Höhe; Roving nötig. Seite über alle Läufe 22/24.
- Nächster Hörtest: Height check – compare **nur hinten** (nach Sols Roving + Filter): SS2 HATS 1 gegen MMHR 4128C, sonst identische Exporte. Danach mit dem Gewinner neu kalibrieren; ash-atmos auf dieselbe Korrektur/Listener umstellen.

## Testplan HRTF-Auswahl (nach Umbau #21, kurze Sitzungen, eine Frage pro Sitzung)
1. **Kopfhörer-Korrektur:** `ash.sofa` (4128C) im Height check, einmal mit der jetzigen ASH-Einstellung „Headphone Compensation“, einmal mit „None“ (sonst nichts ändern). Optional zusätzlich Equalizer-APO-Korrektur an/aus. Klärt, ob die Korrektur die Höhenhinweise (4–16 kHz) verwischt.
2. **Menschen-HRTFs:** In ASH Listener-Typ „Human Listener“, 4–6 verschiedene Listener mit sonst identischen Einstellungen exportieren; jeden einmal durch den Height check (~1,5 min), auf 2 Tage verteilt. Studie: für > 95 % der Personen gibt es in einer kleinen repräsentativen Auswahl mindestens einen gut passenden HRTF.
3. **Finale:** die 2 besten Menschen gegen `ash.sofa` in „Compare listeners“ (mit Pausen).
4. Erst wenn auch Menschen-HRTFs keine Höhe liefern (Height check nicht über Zufall): eigene HRTF (Photogrammetrie → Mesh2HRTF). Maßstab: Höhen-Korrelation deutlich über 0 bzw. Height check signifikant über 33 %.
- Statistik Height check: 3 Antworten, Raten = 33 %; 24 Versuche → ab 13 richtig (54 %) mit p < 0,05 über Zufall; 48 Versuche → ab 22 (46 %). Unterschiede zwischen zwei Bedingungen mit 24 Versuchen nur bei großen Effekten sichtbar, bei knappem Ergebnis wiederholen.
- Vorne/hinten ist ohne Head-Tracking nicht ganz lösbar (fertig gerenderter Film); nicht Ziel dieses Plans.

## Offene Punkte
- PR #18 (Greifpunkt) und PR #20 (#19: Studio-Export, englische UI, Snap/Raum-Fixes): reviewt, bereit zum Mergen (Max hat noch nicht freigegeben)
- PR #21 (#9 Ortungstest) – Stand e72f0c5: Height check compare/absolute, Richtungskreis + 5 Höhenstufen, Pausen, Referenz (R). Bei Sol offen: **Pegel-Roving ±3 dB** je Stimulus (Gain im JSON) und **Azimut-Filter** im Compare-Modus (All/Front/Side/Rear, 16 Versuche bei einer Gruppe). Ältere Beschreibung des Umbaus: Kuppel raus; Antwort = Richtung per Klick auf Kreis + Höhe in 5 Stufen (Tasten 1–5: deutlich oben … deutlich unten); neuer Modus „Height check“ (24 Versuche, ↑/→/↓, % richtig gegen 33 % Zufall, Binomialtest); Höhe als Kategorie auswerten (Trefferquote, Spearman), Grad nur als Näherung; Pause alle 20 Versuche; Übungsversuche mit Rückmeldung; Signal Shaker/Clap in Schleife. Danach Review + Testdatei für Max, dann mergen.
- #6 offline ohne Google Fonts/CDNs · #4 bewegte Quellen interpolieren · #7 große SOFA schneller laden · #8 Module + Build zu einer Datei
- Später: Pegel pro Kanal in der Kalibrierung (JSON + ash-atmos)

## Nächste Aufgabe
Sol: Pegel-Roving + Azimut-Filter in PR #21 → Review + Testdatei. Dann Max: Height check – compare **nur hinten** (16 Versuche) mit `ash.sofa`, um die Umkehr zu bestätigen; danach dasselbe mit 2–3 Menschen-HRTFs aus ASH („Human Listener“, Datensätze noch erfragen). #18, #20, #21 mergen, sobald Max freigibt.
Fertig, wenn: Umkehr hinten mit Roving bestätigt oder widerlegt; mindestens ein Menschen-HRTF hinten gegen 4128C getestet.

## Historie
- vor 12/2026: Player gebaut, Live-Demo
- 2026-12-09: Kalibrier-Modus für ash-atmos (PR #1), Issues #2–#8
- 2026-12-10: HANDOUT angelegt; #3 + #2 (PR #11), Testklänge (PR #13, #15), 7.1.6 + Kalibrier-Sync (PR #16); Issues #17, #19; #9 um Kalibrier-Prüfung erweitert
- 2026-12-10 (später): PRs #18, #20, #21 (Ortungstest); drei Testläufe, Höhe kommt mit Kunstköpfen nicht an; Testplan HRTF-Auswahl
- 2026-12-10 (abends): Height check compare, 2 Läufe: Seite sicher, vorne unklar, hinten Höhe umgekehrt; Roving + Azimut-Filter bei Sol
- 2026-12-10 (spät): DT 990 Pro (in ASH evtl. falsch DT 900 gewählt) ohne ASH-Kopfhörerkorrektur bevorzugt → Kalibrierung neu/prüfen
- 2026-12-10 (spät): Ursache dumpfe Höhen = Target „ASH Target“; neues Setup DT 990 Pro (Rtings) + 5128 DF, Listener SS2 HATS 1 zum Test gegen MMHR 4128C
- 2026-12-10 (spät): Mit SS2 HATS 1 + neuer Korrektur passen die ITU-Standardpositionen ohne Kalibrierung
- 2026-12-10 (spät): Height check mit SS2 HATS 1: hinten nicht mehr umgekehrt (5/8), vorne „lower“-Bias bleibt
