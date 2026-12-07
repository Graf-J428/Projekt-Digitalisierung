# 08 – Genehmigungen (Manager Self Service)

Sicht der Führungskraft auf die Anträge ihres Teams.

![Genehmigungen (Desktop)@1x](mockup/Genehmigungen%20%28Desktop%29%401x.png)

## Funktionen

- Liste offener Anträge, filterbar nach Art (Urlaub, Zeitkorrektur, …)
- Detailansicht mit Kontext: Überschneidungen im Team bzw. bisherige und neue Buchung
- Genehmigen; Ablehnen nur mit Begründung
- Rückgängig machen einer Entscheidung

## Benötigte SAP-HCM-Daten

- 0001 (wer gehört zum Team), 2001/2002/2011 (schreiben nach Entscheidung)

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: offene Anträge mit Filter nach Art, Details mit Resturlaub danach, Genehmigen, Ablehnen nur mit Kommentar – `hrportal/webapp/view/Genehmigungen.view.xml`, Route `#/genehmigungen` (KAN-73)
- [x] Code: Zeitkorrekturen aus der Zeiterfassung als Art „Zeitkorrektur“ mit bisheriger und neuer Buchung (KAN-76)
- [ ] Code: Überschneidungen im Team, Vertretung, Entscheidung zurücknehmen
- Bewusst weggelassen: „Profil ansehen“ – Führungskräfte sehen laut Berechtigungskonzept keine fremden Stammdaten
