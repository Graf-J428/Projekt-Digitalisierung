# 05 – Abwesenheiten inkl. Genehmigungsablauf

Abwesenheiten beantragen und den Stand der Genehmigung verfolgen.

![Abwesenheiten (Desktop)@1x](mockup/Abwesenheiten%20%28Desktop%29%401x.png)

## Funktionen

- Antrag: Art (Urlaub, Home-Office, Fortbildung, Bildungsurlaub, Dienstreise), Zeitraum, halbe Tage, Vertretung, Bemerkung
- Berechnung der Arbeitstage und des Resturlaubs
- Genehmigende Führungskraft automatisch aus der Organisationsstruktur
- Statusanzeige: Eingereicht → Prüfung durch Führungskraft → Genehmigt/Abgelehnt → Übertragung an SAP HCM
- Liste aller eigenen Anträge

## Verknüpfungen

- Anträge erscheinen bei der Führungskraft in [08 – Genehmigungen](../08-genehmigungen-mss/)

## Benötigte SAP-HCM-Daten

- 0001 (Führungskraft), 2001/2002 (schreiben nach Genehmigung), 2006 (Kontingent)

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: Antrag mit Arbeitstagen und Resturlaub, Genehmigungsablauf, eigene Anträge mit Status, Zurückziehen – `hrportal/webapp/view/Abwesenheiten.view.xml`, Route `#/abwesenheiten` (KAN-72)
- [ ] Code: Vertretung, Entwürfe, Überschneidungen im Team (nicht in KAN-72)
