# 07 – Meine Daten (Employee Self Service)

Eigene Stammdaten einsehen und Änderungen beantragen.

![Meine Daten (Desktop)@1x](mockup/Meine%20Daten%20%28Desktop%29%401x.png)

## Funktionen

- Profilkopf: Personalnummer, Eintritt, Führungskraft
- Reiter „Persönliche Daten“, „Anschrift“, „Bankverbindung“, „Bildungsurlaub“
- Änderungen an Stammdaten und Anschrift werden von der Personalabteilung geprüft
- Bankverbindung: neue IBAN, Gültig ab, erneute Bestätigung zur Sicherheit
- Bildungsurlaub: Veranstaltung, Veranstalter, Anerkennungsnummer, Zeitraum, Nachweise

## Verknüpfungen

- „Mit dem Assistenten ausfüllen“ → [09 – Assistent](../09-assistent-chatbot/)

## Benötigte SAP-HCM-Daten

- 0002 (Daten zur Person), 0006 (Anschriften), 0009 (Bankverbindung)

## Offen

- Anspruch und Fristen für Bildungsurlaub laut Landesregelung Sachsen-Anhalt prüfen

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: Anzeige (Persönliche Daten, Anschrift, Bankverbindung) in `hrportal/webapp/view/MeineDaten.view.xml`, Route `#/profil` (KAN-103)
- [ ] Code: Änderungen beantragen, Bildungsurlaub, Hinweis „Änderung in Prüfung“ (nächster Sprint, KAN-71)
