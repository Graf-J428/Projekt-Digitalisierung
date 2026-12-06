# OData-Service des HR-Portals – Vorschlag Frontend

Stand 06.12.2026 · KAN-92 (Felder abstimmen), KAN-96 (SEGW-Projekt), KAN-99 (Testdaten)

Diese Seite beschreibt, welche Daten das Frontend vom SAP-Gateway erwartet. Der Mockserver der App
(`hrportal/webapp/localService/`) simuliert genau diesen Service. Wenn das Backend ihn so (oder ähnlich)
anlegt, laufen die fertigen Seiten ohne Änderungen gegen SAP.

**Das ist ein Vorschlag.** Abweichungen sind kein Problem, sie müssen nur hier und in
`hrportal/webapp/localService/mainService/metadata.xml` nachgezogen werden.

## Service

| | |
|---|---|
| Name (Platzhalter) | `ZHR_PORTAL_SRV` |
| Adresse | `/sap/opu/odata/sap/ZHR_PORTAL_SRV/` |
| OData-Version | 2.0 (SEGW) |
| Im Frontend eingetragen | `hrportal/webapp/manifest.json` → `sap.app.dataSources.mainService` (nur dort) |

Feldnamen = SAP-Feldnamen der Infotypen in SEGW-Schreibweise (`PERNR` → `Pernr`). So lassen sich die
Eigenschaften in der SEGW direkt aus DDIC-Strukturen übernehmen.

## Entität `UserInfo` – Wer ist angemeldet? (KAN-63)

Aufruf im echten System: `UserInfoSet('ME')` → Daten zum angemeldeten SAP-Benutzer (`SY-UNAME`).

| Eigenschaft | Typ | Quelle | Bedeutung |
|---|---|---|---|
| `Uname` (Schlüssel) | String(12) | SY-UNAME | SAP-Benutzer |
| `Pernr` | String(8) | IT0105 Subtyp 0001 | Personalnummer |
| `Vorna`, `Nachn` | String(40) | IT0002 | Vor- und Nachname |
| `Orgtx` | String(40) | IT0001 | Organisationseinheit (Text) |
| `IsEss` | Boolean | immer true, wenn Personalnummer vorhanden | Rolle Mitarbeiter |
| `IsMss` | Boolean | Leiterplanstelle (A/B 012) | Rolle Führungskraft |
| `IsHr` | Boolean | Z-Tabelle `ZPORTAL_ROLES` | Rolle Personalabteilung |

Rollen als drei Ja/Nein-Felder statt Liste: lässt sich in ABAP einfach füllen und im Frontend direkt
auf die Berechtigungsmatrix (`docs/05-rollen-berechtigungskonzept.md`) abbilden.

Im Testdaten-Modus liegt `UserInfoSet.json` schon bereit, wird aber erst mit dem SAP-Login (KAN-85) genutzt.
Bis dahin kommen Rollen und Personalnummer aus `hrportal/webapp/model/users.json`.

## Entität `Stammdaten` – Meine Daten (KAN-64, Seite KAN-103)

Aufruf: `StammdatenSet('00001116')` (eine Person) bzw. `StammdatenSet?$select=Pernr,Vorna,Nachn&$orderby=Nachn`
(Liste für die Personalabteilung). Nur zum Stichtag gültige Sätze.

| Eigenschaft | Typ | Infotyp / Feld | Anzeige |
|---|---|---|---|
| `Pernr` (Schlüssel) | String(8) | PERNR | Personalnummer |
| `Plstx` | String(40) | IT0001 PLANS → Text | Planstelle |
| `Orgtx` | String(40) | IT0001 ORGEH → Text | Organisationseinheit |
| `Eintt` | DateTime (Datum) | Eintrittsdatum (IT0000/IT0041) | Eintritt |
| `Fuehrungskraft` | String(80) | Leiter der Org-Einheit (Name) | Führungskraft |
| `Anred` | String(20) | IT0002 ANRED → Text | Anrede |
| `Vorna`, `Nachn` | String(40) | IT0002 VORNA, NACHN | Name |
| `Gbdat` | DateTime (Datum) | IT0002 GBDAT | Geburtsdatum |
| `Gbort` | String(40) | IT0002 GBORT | Geburtsort |
| `Natio` | String(40) | IT0002 NATIO → Text | Staatsangehörigkeit |
| `Famst` | String(40) | IT0002 FAMST → Text | Familienstand |
| `Stras`, `Hsnmr` | String(60), String(10) | IT0006 Subtyp 1 STRAS, HSNMR | Straße, Hausnummer |
| `Pstlz`, `Ort01` | String(10), String(40) | IT0006 PSTLZ, ORT01 | PLZ, Ort |
| `Land1` | String(40) | IT0006 LAND1 → Text | Land |
| `AdrBegda` | DateTime (Datum) | IT0006 BEGDA | Anschrift gültig ab |
| `Emftx` | String(40) | IT0009 Subtyp 0 EMFTX | Kontoinhaber |
| `Iban` | String(34) | IT0009 IBAN | IBAN (Frontend zeigt sie nur gekürzt) |
| `Banka` | String(60) | Bankname zu BANKL | Bank |
| `Zweck` | String(40) | IT0009 ZWECK bzw. Subtyp-Text | Zahlungszweck |
| `BankBegda` | DateTime (Datum) | IT0009 BEGDA | Bankverbindung gültig ab |

Bei Schlüsselfeldern (Anrede, Land, …) liefert der Service bitte den **Text**, nicht den Schlüssel –
das Frontend zeigt die Werte direkt an.

**Berechtigung (KAN-102):** Ohne HR-Rolle darf `StammdatenSet` nur die eigene Personalnummer liefern,
auch wenn jemand eine andere anfragt. Mit HR-Rolle alle. Das Frontend fragt fremde Personalnummern nur
mit der Berechtigung `profil.alle` an, verlässt sich aber nicht darauf.

## Offene Fragen an das Backend

1. Echter Servicename und SAP-System (Host, Port, Mandant) für `hrportal/ui5.yaml` (KAN-98)?
2. Passen die Rollenfelder `IsEss`/`IsMss`/`IsHr`, oder lieber eine Liste?
3. Eintrittsdatum aus IT0000 (Maßnahme) oder IT0041 (Datumsangaben)?
