# 03 – Mitarbeiterverzeichnis

Kontaktdaten und Anwesenheit aller Mitarbeitenden.

![Mitarbeiterverzeichnis (Desktop)@1x](mockup/Mitarbeiterverzeichnis%20%28Desktop%29%401x.png)

## Funktionen

- Suche nach Name, Personalnummer oder Position
- Filter nach Organisationseinheit und Status
- Tabelle mit Status (Anwesend, Home-Office, Abwesend – immer mit Text und Symbol)
- Detailbereich mit Kontaktdaten und Vorgesetzten
- Export

## Benötigte SAP-HCM-Daten

- 0001 (Organisationseinheit, Position, Vorgesetzte), 0105 (Telefon, E-Mail), 2001/2002 (aktueller Status)

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: Suche (Name, Personalnummer, Planstelle), Filter nach Organisationseinheit und Status, Tabelle, Detailkarte mit dienstlichen Kontaktdaten und „E-Mail schreiben“ – `hrportal/webapp/view/Mitarbeiterverzeichnis.view.xml`, Route `#/mitarbeiterverzeichnis` (KAN-74)
- Bewusst weggelassen: „Profil öffnen“ (fremde Stammdaten) und „Exportieren“ (nicht im Ticket, Datenschutz)
