# SAP-Testpersonen und Org-Struktur (KAN-67, KAN-91)

Stand: 28.11.2026 · System: SAP HCM Global Bike (UCC Magdeburg)

Alle Personen sind **fiktive Testdaten** für den Prototyp. Passwörter werden hier nicht dokumentiert.

## Organisationsstruktur

Wurzel: **D1_MBJ „D1 Personal-Portal“** (Objekt-ID 50007489), angelegt mit PPOC, gepflegt mit PPOME.

```
D1 Personal-Portal ............ Leiter: 1110 (Geschäftsführer)
├── Vertrieb .................. Leiter: 1112
│   ├── Sachbearbeiter Vertrieb 1   1116
│   ├── Sachbearbeiter Vertrieb 2   1117
│   └── Sachbearbeiter Vertrieb 3   1118
├── IT ........................ Leiterin: 1111
│   └── Entwickler                  1114
└── Personalabteilung ......... Leiter: 1113
    └── Personalreferent            1115
```

Unterorganisationen hängen über die Beziehung „ist Linien-Vorgesetzter von“, Planstellen über „umfaßt“.
Die Leiter-Planstellen haben das Kennzeichen „Leiter der eigenen Organisationseinheit“ (A/B 012). Daran erkennt das Portal die Rolle MSS.

## Personen

| PersNr | Name im System | Planstelle | Org-Einheit | MA-Kreis | Tarif |
|---|---|---|---|---|---|
| 1110 | Director Dilara … | Geschäftsführer | D1 Personal-Portal | DS | AT |
| 1111 | Sub-director Milana … | Leiterin IT | IT | DS | AT |
| 1112 | Mr. Ben Truchs… | Leiter Vertrieb | Vertrieb | DS | AT |
| 1113 | Jamal vor dem Z… | Leiter Personalabteilung | Personalabteilung | DS | AT |
| 1114 | Tim GiOh | Entwickler | IT | DU | K6 |
| 1115 | Tim GiOh 2 | Personalreferent | Personalabteilung | DU | K5 |
| 1116 | Tim GiOh 3 | Sachbearbeiter Vertrieb 1 | Vertrieb | DU | K5 |
| 1117 | Tim GiOh 4 | Sachbearbeiter Vertrieb 2 | Vertrieb | DU | K4 |
| 1118 | Tim GiOh 5 | Sachbearbeiter Vertrieb 3 | Vertrieb | DU | K4 |

Gemeinsame Werte bei allen: Personalbereich HD00 (Global Bike Heidelberg), Mitarbeitergruppe 1 (Aktive), Beginn 01.01.2026,
Tarifart 01 / Tarifgebiet 01, Abwesenheitskontingent Typ 10 mit 30 Tagen (IT2006). IT0185 wurde nicht gepflegt.

## Zuordnung Portal-Testbenutzer → SAP-Person

| Portal-Benutzer | Rolle(n) | SAP-Person | Warum |
|---|---|---|---|
| TEST_MA01 | ESS | 1116 | Sachbearbeiter mit Vorgesetztem 1112 |
| TEST_MA02 | ESS | 1117 | zweiter Mitarbeiter im selben Team |
| TEST_FK01 | ESS, MSS | 1112 | Leiter Vertrieb mit 3 Mitarbeitern |
| TEST_HR01 | ESS, HR | 1113 | Leiter Personalabteilung |
| TEST_NOROLE | – | keine | Test für „Keine Berechtigung“ |

## Verknüpfung SAP-Benutzer → Person (KAN-90, IT0105 Subtyp 0001)

Pflege in PA30, gültig ab 01.01.2026. Ein SAP-Benutzer kann nur mit einer Personalnummer verknüpft sein.

| SAP-Benutzer | Teammitglied | PersNr | Rolle im Test | Status |
|---|---|---|---|---|
| DEV204-028 | Dilara | 1110 (GF) | Führungskraft, sieht die Struktur darunter | ✅ angelegt |
| offen | Ben | 1112 (Leiter Vertrieb) | Führungskraft, genehmigt | offen |
| offen | Milana | 111 (Leiterin IT) | Führungskraft | offen |
| offen | Jamal | 1116 (SB Vertrieb 1) | Mitarbeiter, stellt Anträge | offen |

## Offen

- **KAN-90:** Die restlichen drei SAP-Benutzer verknüpfen.
- 1113 ist als Leiter der Personalabteilung zusätzlich Führungskraft. Im Portal-Mock hat TEST_HR01 aktuell nur ESS und HR, MSS kann dort ergänzt werden.
