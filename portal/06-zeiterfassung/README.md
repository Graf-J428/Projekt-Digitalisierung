# 06 – Zeiterfassung

Gebuchte Arbeitszeiten prüfen, Korrekturen beantragen und Auswertungen exportieren.

![Zeiterfassung (Desktop)@1x](mockup/Zeiterfassung%20%28Desktop%29%401x.png)

## Funktionen

- Kennzahlen: Ist-Zeit und Saldo der Woche, Gleitzeitkonto, offene Korrekturen
- Wochentabelle: Kommen, Gehen, Pause, Ist, Saldo, Hinweise
- Arbeitszeitänderung beantragen (bisher/neu, Begründung, Status)
- Export der Auswertung als PDF (Zeitraum und Inhalt wählbar)

## Verknüpfungen

- Korrekturen erscheinen bei der Führungskraft in [08 – Genehmigungen](../08-genehmigungen-mss/)

## Benötigte SAP-HCM-Daten

- 2011 (Zeitereignisse), Salden aus der Zeitauswertung

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: Kennzahlen, Wochentabelle mit Summe, Zeitkorrektur beantragen (Prüfung inkl. Arbeitszeitgesetz) und zurückziehen, Gegenüberstellung bisher/neu, PDF-Export der Monatsauswertung (Tagesübersicht, Saldenentwicklung, Abwesenheiten), Personalabteilung: alle nur lesen – `hrportal/webapp/view/Zeiterfassung.view.xml`, Route `#/zeiten` (KAN-76)
- PDF ohne Fremdbibliothek: `hrportal/webapp/model/Pdf.js` (Standardschriften, nichts eingebettet), Inhalt in `model/Zeitauswertung.js`
- Bewusst weggelassen: „Antrag bearbeiten“ (stattdessen zurückziehen und neu stellen, wie bei Abwesenheiten)
