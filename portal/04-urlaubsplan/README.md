# 04 – Urlaubsplan

Teamkalender mit allen Urlauben und Abwesenheiten eines Monats.

![Urlaubsplan (Desktop)@1x](mockup/Urlaubsplan%20%28Desktop%29%401x.png)

## Funktionen

- Kennzahlen: Resturlaub, genehmigte Tage, offene Anträge, Abwesende im Team
- Monats- und Wochenansicht, Teamauswahl
- Darstellung: genehmigt (gefüllt), beantragt (gestrichelt), sonstige Abwesenheit (grau)
- Warnung bei Überschneidungen im Team
- „Meine Anträge“ mit Status

## Verknüpfungen

- „Urlaub beantragen“ → [05 – Abwesenheiten](../05-abwesenheiten/)

## Benötigte SAP-HCM-Daten

- 2001 (Abwesenheiten), 2006 (Kontingente)

## Stand

- [x] Mockup (`mockup/`)
- [x] Code: Kalender (sap.m.PlanningCalendar, Monat/Woche) mit genehmigten und beantragten Abwesenheiten, Kennzahlen, Engpass-Hinweis, Detailfenster per Klick auf einen Eintrag (auch beantragte), „Urlaub beantragen“ – `hrportal/webapp/view/Urlaubsplan.view.xml`, Routen `#/urlaubsplan` und `#/team/kalender` (KAN-75)
- Mitarbeitende sehen nur sich selbst; Führungskraft ihr Team, Personalabteilung alle (Entscheidung 01.12.)
- Datensparsamkeit: bei anderen keine Bemerkungen und kein Home-Office, sonstige Abwesenheiten nur als „Abwesend“
- [ ] Teamauswahl (mehrere Teams), Liste „Meine Anträge“ (steht unter Abwesenheiten)
