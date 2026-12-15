# 10 – Leistungsbeurteilungen

Jährliche Beurteilung aus Sicht der Beschäftigten.

![Leistungsbeurteilungen (Desktop)@1x](mockup/Leistungsbeurteilungen%20%28Desktop%29%401x.png)

## Funktionen

- Ablauf: Zielvereinbarung → Selbsteinschätzung → Gespräch → Abschluss
- Ziele mit Gewichtung und Fortschritt, Einschätzung auf vierstufiger Skala
- Kompetenzen mit derselben Skala
- Freitext-Rückblick; Führungskraft sieht ihn erst nach Abgabe
- Termin des Beurteilungsgesprächs, frühere Beurteilungen als PDF
- Hinweis, wer die Beurteilung sehen darf

## Offen

- Anbindung an die SAP-Komponente für Zielvereinbarung und Beurteilung klären

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: Ablauf, Ziele und Kompetenzen mit vierstufiger Selbsteinschätzung, Rückblick (Entwurf speichern, abgeben), Gesprächstermin, frühere Beurteilungen als PDF; Führungskraft sieht das Team, Personalabteilung alle – nur lesen, Selbsteinschätzung und Rückblick erst nach der Abgabe – `hrportal/webapp/view/Leistungsbeurteilungen.view.xml`, Route `#/leistungsbeurteilungen` (KAN-108)
- Regeln in `model/Leistung.js`, Daten in `model/LeistungService.js` (OData `BeurteilungSet`, `BeurteilungPunktSet`), PDF in `model/Beurteilungsbericht.js`
- Bewusst weggelassen: „Termin vorschlagen“ (nicht im Ticket; den Termin legt die Führungskraft fest)
