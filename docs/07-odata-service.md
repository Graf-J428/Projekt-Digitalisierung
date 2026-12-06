# OData-Service des HR-Portals – Vorschlag Frontend

Stand 06.12.2026 · KAN-92 (Felder abstimmen), KAN-96 (SEGW-Projekt), KAN-99 (Testdaten), KAN-66 (Abwesenheiten)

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
| `FuehrungskraftPernr` | String(8) | Personalnummer des Leiters (Auswertungsweg) | – (für Anträge) |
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

## Entität `Antrag` – Abwesenheitsanträge (KAN-66, Seite KAN-72)

Ein Antrag wird zuerst mit Status gespeichert (z. B. Z-Tabelle) und erst **nach Genehmigung** als Satz in
IT2001 (Abwesenheit) bzw. IT2002 (Anwesenheit, z. B. Dienstreise) gebucht.

Aufrufe: `AntragSet?$filter=Pernr eq '00001116'&$orderby=Begda desc` (Liste), `POST AntragSet` (neuer Antrag),
`MERGE AntragSet('<AntragId>')` mit `{ "Status": "Z" }` (zurückziehen).

| Eigenschaft | Typ | Bedeutung |
|---|---|---|
| `AntragId` (Schlüssel) | String(32) | Antragsnummer. Das Frontend schickt eine GUID mit, das Backend darf eine eigene vergeben und zurückgeben |
| `Pernr` | String(8) | Personalnummer |
| `Ename` | String(40) | Name der antragstellenden Person (IT0001 ENAME) – für die Liste der Führungskraft |
| `Art` | String(20) | `URLAUB`, `HOMEOFFICE`, `FORTBILDUNG`, `BILDUNGSURLAUB`, `DIENSTREISE` – Backend ordnet Abwesenheits-/Anwesenheitsart (AWART) zu |
| `Begda`, `Endda` | DateTime (Datum) | Zeitraum |
| `HalberTag` | Boolean | halber Tag am ersten oder letzten Tag |
| `Tage` | Decimal(4,1) | Arbeitstage (ohne Wochenende und Feiertage Sachsen-Anhalt) |
| `Bemerkung` | String(255) | Bemerkung |
| `Status` | String(1) | `B` beantragt · `G` genehmigt · `A` abgelehnt · `Z` zurückgezogen |
| `Genehmiger` | String(80) | Name der genehmigenden Führungskraft |
| `GenehmigerPernr` | String(8) | Personalnummer der genehmigenden Führungskraft (direkte Vorgesetzte; bei Leitern die nächsthöhere Ebene) |
| `EingereichtAm`, `EntschiedenAm` | DateTime | Zeitpunkte |
| `Begruendung` | String(255) | Begründung bei Ablehnung (KAN-73: Pflicht) |

**Prüfungen im Backend (Frontend prüft nur vorab):**
- Beim Anlegen die Personalnummer aus dem angemeldeten Benutzer nehmen, nicht aus der Anfrage.
- Arbeitstage selbst berechnen; Urlaub nur, wenn genug Resturlaub (IT2006 minus offene Urlaubsanträge).
- Keine Überschneidung mit eigenen offenen oder genehmigten Anträgen.
- Zurückziehen (`Status` → `Z`) nur für eigene Anträge mit Status `B`; andere Felder per MERGE nicht änderbar.
- Ohne HR-Rolle liefert `AntragSet` nur die eigenen Anträge (Führungskraft: Team nur über „Genehmigungen“, KAN-73).

**Genehmigen/Ablehnen (KAN-73):** offene Anträge zur Entscheidung mit
`AntragSet?$filter=Status eq 'B' and GenehmigerPernr eq '<eigene Pernr>'` (Führungskraft) bzw.
`AntragSet?$filter=Status eq 'B'` (Personalabteilung); Entscheidung per
`MERGE AntragSet('<AntragId>')` mit `{ "Status": "G" | "A", "EntschiedenAm": …, "Begruendung": "…" }`.
Backend: nur direkt Unterstellte (HR: alle), **nie eigene Anträge** (Vier-Augen-Prinzip), Ablehnung nur mit
Begründung, nach Genehmigung Buchung in IT2001/IT2002 und Kontingent (IT2006) anpassen.
`GenehmigerPernr` ermittelt das Backend selbst aus der Organisationsstruktur; der Wert aus dem Frontend ist nur ein Vorschlag.

**Teamkalender (KAN-75):** `AntragSet?$filter=(Status eq 'G' or Status eq 'B') and GenehmigerPernr eq '<eigene Pernr>'`
(Führungskraft; Personalabteilung ohne `GenehmigerPernr`-Filter) mit
`$select=AntragId,Pernr,Ename,Art,Status,Begda,Endda,Tage` – **ohne Bemerkung**. Backend: ohne Führungs- bzw.
HR-Rolle keine fremden Anträge; im Teamkalender reichen Zeitraum, Art und Status (Datensparsamkeit).

## Entität `Kontingent` – Urlaubskontingent (IT2006)

Aufruf: `KontingentSet(Pernr='00001116',Jahr='2026')`

| Eigenschaft | Typ | Bedeutung |
|---|---|---|
| `Pernr`, `Jahr` (Schlüssel) | String(8), String(4) | Person und Jahr |
| `Anspruch` | Decimal(5,1) | Jahresanspruch |
| `Genommen` | Decimal(5,1) | genommener bzw. genehmigter Urlaub |
| `Rest` | Decimal(5,1) | Anspruch minus Genommen (offene Anträge zieht das Frontend selbst ab) |

## Entität `Verzeichnis` – Mitarbeiterverzeichnis (KAN-74)

**Nur dienstliche Daten.** Bewusst eigene Entität statt `Stammdaten`, damit Privatanschrift, Bankverbindung und
Daten zur Person gar nicht erst im Verzeichnis-Aufruf stecken. Lesbar für alle Rollen.

Aufruf: `VerzeichnisSet?$select=Pernr,Vorna,Nachn,Plstx,Orgtx,Fuehrungskraft,Telnr,Email,Raum,Status,StatusBis&$orderby=Nachn,Vorna`

| Eigenschaft | Typ | Quelle | Anzeige |
|---|---|---|---|
| `Pernr` (Schlüssel) | String(8) | PERNR | Personalnummer |
| `Vorna`, `Nachn` | String(40) | IT0002 | Name |
| `Plstx`, `Orgtx` | String(40) | IT0001 (Texte) | Planstelle, Organisationseinheit |
| `Fuehrungskraft` | String(80) | Leiter der Org-Einheit | Vorgesetzt |
| `Telnr` | String(30) | IT0105 Subtyp 0020 (Telefon dienstlich) | Telefon |
| `Email` | String(241) | IT0105 Subtyp 0010 (E-Mail) | E-Mail |
| `Raum` | String(40) | IT0032 (Interne Daten) oder Z-Feld | Büro |
| `Status` | String(1) | heute: `A` anwesend, `H` Home-Office (IT2002), `X` abwesend (IT2001) | Status – **ohne Grund** |
| `StatusBis` | DateTime (Datum) | Ende der heutigen Abwesenheit | „Abwesend bis …“ |

## Offene Fragen an das Backend

1. Echter Servicename und SAP-System (Host, Port, Mandant) für `hrportal/ui5.yaml` (KAN-98)?
2. Passen die Rollenfelder `IsEss`/`IsMss`/`IsHr`, oder lieber eine Liste?
3. Eintrittsdatum aus IT0000 (Maßnahme) oder IT0041 (Datumsangaben)?
4. Welche Abwesenheits-/Anwesenheitsarten (AWART) gehören zu den fünf Arten in `Antrag.Art`?
5. Anträge in einer Z-Tabelle speichern (Status, Genehmiger) – oder ein Standard-Workflow?
6. Büro/Raum: Ist das in IT0032 gepflegt, oder lassen wir das Feld weg?
