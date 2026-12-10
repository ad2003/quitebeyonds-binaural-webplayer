# HANDOUT – quitebeyond's Spatial Audio Web Player

## Projekt in einem Satz
Browser-App (eine Datei `index.html`), die Audiospuren auf frei positionierbare virtuelle Lautsprecher in 3D legt und binaural über Kopfhörer abspielt – mit Browser-HRTF oder einer geladenen SOFA-Datei (z. B. ASH-Toolset-Export); dazu ein Kalibrier-Modus für die Atmos-Kette ash-atmos.

## Architektur kurz
Repo `ad2003/quitebeyonds-binaural-webplayer`, Branch `main`, Live-Demo über GitHub Pages (`index.html`). Alles in `index.html` (~13.200 Zeilen, Vanilla JS, kein Build). Abhängigkeiten per CDN: Three.js r128 (cdnjs), Resonance Audio, h5wasm (jsDelivr, lädt SOFA/HDF5), Google Fonts.

Wichtige Stellen (Zeilen Stand 10.12.):
- `setSpeakerLayout` (~2722), `ITU_POSITIONS` (~2923) – Layouts, Studio-Modus bis 7.1.4
- `getSpeakerAnglesInHeadFrame` (~5996) – Lautsprecherwinkel relativ zum Kopf
- SOFA-Wiedergabe: `_startOneChannelKU100only` (~6087), `_ku100CrossfadeRestart` (~6171), `_startOneChannelKU100` (~11164); Konvention „KU100“ = jede geladene SOFA
- Realtime-Ziehen: `_ku100ToDragMode` / `_ku100SwitchToPanner` (~6369) – beim Ziehen Wechsel auf Browser-HRTF (PannerNode), beim Loslassen zurück auf SOFA. Render-Modus (Preview aus): Ton stoppt beim Ziehen.
- SOFA laden: `loadKU100SOFAFromFile` (~10924) – alle Messungen als AudioBuffer, einzeln resampelt; danach Pegelabgleich `measureRatio` (Median über 0/90/−90/180 gegen PannerNode)
- Richtungssuche: `_ku100FindNearest` (~11142) – Gradabstand ohne 0/360-Übergang, feste SADIE-Konvention (siehe #3)
- Kalibrier-Modus: eigener Block am Dateiende („ASH-ATMOS CALIBRATION“), Knopf unter „Load SOFA“. Nutzt eigene Richtungssuche über Einheitsvektoren + L/R-Prüfung bei 90° (= `make_ir.py` in ad2003/Atmos-Audio-Toolset), `normalize = false` mit festem Bezug auf den Center.

## Konventionen
- Max spricht Deutsch; UI überwiegend Englisch, Kalibrier-Dialog Deutsch. Commits, Issues, PRs auf Englisch.
- Vor Umsetzung Ansatz vorschlagen; Max entscheidet. Klangänderungen müssen bei Max mit Kopfhörern angehört werden (im Chat kein Hören möglich).
- Tests im Chat: Headless-Chromium (Playwright); CDNs sind dort gesperrt → Three.js/h5wasm/Resonance aus npm lokal ausliefern (Route-Handler). Test-SOFA z. B. mit `sofar` erzeugen.
- Max' Qualitätsmaßstab: sehr gute, intuitive Bedienung. Datenschutz: keine Drittanbieter-Requests (siehe #6).
- Arbeit über Issues; Sol (Codex) setzt um, Max/Claude reviewen.

## Stand (10.12.2026)
- Läuft: Mehrspur-Player, 3D-Szene, Layouts bis 7.1.4, Browser-HRTF/SOFA/Resonance, Realtime- und Render-Modus
- Kalibrier-Modus für ash-atmos (PR #1, gemergt 9.12.): pro Kanal 7.1.4/7.1.6 ITU in 5°-Schritten verschieben, A/B gegen Standard, Export `ash-kalibrierung.json`. Bei Max getestet, funktioniert (seine Werte: Ohrhöhe −5°, Decke +10°).

## Entscheidungen (Max)
- Kalibrierung lebt im Player (keine eigene App); ash-atmos liest die JSON
- Verbesserungen als Issues, Umsetzung durch Sol nach Anleitung

## Verworfen
- Eigene Kalibrier-App neben dem Player – Player hat SOFA-Laden, 3D und Rauschen schon
- `normalize = false` einfach umschalten – führte früher zu Problemen (vermutlich Pegelsprung beim Wechsel SOFA ↔ Browser-HRTF im Realtime-Modus); nur mit Abgleich je Richtung (siehe #2)

## Offene Punkte (Issues)
- #3 Richtungssuche: 0/360-Übergang, SOFA-Winkelbereich (−180…180), L/R-Konvention → Einheitsvektoren wie im Kalibrier-Modus
- #2 Pegel je Richtung (`normalize`); Kommentare im Issue: Ursache Realtime-Wechsel, Lösungsweg Abgleich je Richtung + Reserve/Limiter
- #5 7.1.6 im Studio-Modus + Positionen wie ash-atmos (vorne oben 70/45)
- #6 offline, ohne Google Fonts/CDNs
- #4 Bewegte Quellen interpolieren · #7 große SOFA schneller laden · #8 Module + Build zu einer Datei
- #9 Ortungstest: besten Listener messen (nach #2/#3)

## Nächste Aufgabe
#3 umsetzen (Richtungssuche), danach #2.
Fertig, wenn (#3): (1) SOFAs mit 0…360 und −180…180 wählen für Testrichtungen vorne/Seite/hinten/oben den geometrisch nächsten Messpunkt, (2) Player und Kalibrier-Modus wählen für dieselbe Position dieselbe IR (am besten gemeinsame Funktion), (3) Max hört keine Änderung bei seiner ASH-SOFA außer an den vorher falschen Stellen.

## Historie
- vor 12/2026: Player gebaut (initial commit), Live-Demo
- 2026-12-09: Kalibrier-Modus für ash-atmos (PR #1), Issues #2–#8 aus Code-Durchsicht
- 2026-12-10: Issue #9 Ortungstest; Ursache für `normalize = true` eingegrenzt (Kommentare #2); HANDOUT angelegt
