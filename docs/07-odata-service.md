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

## Zeiterfassung – Entitäten `Zeitbuchung`, `Zeitkonto`, `Zeitkorrektur` (KAN-76)

Lesen: ESS/MSS nur die **eigenen** Zeiten, HR alle (nur lesen). Korrekturen beantragen nur für sich selbst.

### `Zeitbuchung` – ein Satz je Person und Tag

Aufruf: `ZeitbuchungSet?$filter=Pernr eq '00001116'&$orderby=Datum`. Das Frontend filtert den Zeitraum derzeit im
Browser. **Wunsch an das Backend:** zusätzlich `and Datum ge datetime'…' and Datum le datetime'…'` unterstützen,
dann wird der Filter in `model/ZeitService.js` ergänzt.

| Eigenschaft | Typ | Quelle | Bedeutung |
|---|---|---|---|
| `Pernr`, `Datum` (Schlüssel) | String(8), DateTime (Datum) | | Person und Tag |
| `Kommen`, `Gehen` | String(5) `HH:MM` | IT2011 (Zeitereignisse P10/P20) | erste Kommen- und letzte Gehen-Buchung; leer = nicht gestempelt |
| `PauseMin` | Int32 | Pausenplan bzw. Zeitereignisse P15/P25 | Pause in Minuten |
| `SollMin` | Int32 | Tagesarbeitszeitplan | Sollzeit; 0 an freien Tagen und bei ganztägiger Abwesenheit |
| `Hinweis` | String(40) | Tagesart, Abwesenheits-/Anwesenheitsart | z. B. „Urlaub“, „Home-Office“, „Gleitzeit-Abbau“ |

Ist (Gehen − Kommen − Pause) und Saldo (Ist − Soll) rechnet das Frontend (`model/Zeit.js`).

### `Zeitkonto` – Gleitzeitkonto

Aufruf: `ZeitkontoSet('00001116')` → `GleitzeitMin` (Int32, Saldo in Minuten aus der Zeitauswertung, Tabelle ZES/SALDO)
und `Stichtag` (Stand der letzten Zeitauswertung).

### `Zeitkorrektur` – Antrag auf Arbeitszeitänderung

Aufrufe: `ZeitkorrekturSet?$filter=Pernr eq '00001116'&$orderby=EingereichtAm desc` (eigene), `POST ZeitkorrekturSet`
(neu), `MERGE ZeitkorrekturSet('<AntragId>')` mit `{ "Status": "Z" }` (zurückziehen).
Genehmigungen wie bei `Antrag`: `ZeitkorrekturSet?$filter=Status eq 'B' and GenehmigerPernr eq '<eigene Pernr>'`
(Führungskraft; HR ohne `GenehmigerPernr`) und `MERGE … { "Status": "G" | "A", "EntschiedenAm": …, "Begruendung": "…" }`.

| Eigenschaft | Typ | Bedeutung |
|---|---|---|
| `AntragId` (Schlüssel) | String(32) | Antragsnummer (GUID vom Frontend, Backend darf eigene vergeben) |
| `Pernr`, `Ename` | String(8), String(40) | antragstellende Person |
| `Datum` | DateTime (Datum) | korrigierter Tag |
| `KommenAlt`, `GehenAlt`, `PauseAltMin` | String(5), String(5), Int32 | Buchung beim Einreichen (leer, wenn nicht gestempelt) |
| `KommenNeu`, `GehenNeu`, `PauseNeuMin` | String(5), String(5), Int32 | gewünschte Zeiten |
| `Bemerkung` | String(255) | Begründung der antragstellenden Person (Pflicht) |
| `Status` | String(1) | `B` beantragt · `G` genehmigt · `A` abgelehnt · `Z` zurückgezogen |
| `Genehmiger`, `GenehmigerPernr` | String(80), String(8) | Führungskraft (Vorschlag aus dem Frontend, Backend ermittelt selbst) |
| `EingereichtAm`, `EntschiedenAm` | DateTime | Zeitpunkte |
| `Begruendung` | String(255) | Kommentar der Führungskraft (bei Ablehnung Pflicht) |

**Prüfungen im Backend (Frontend prüft nur vorab):**
- Personalnummer aus dem angemeldeten Benutzer; nur eigene Tage, nicht in der Zukunft, je Tag nur eine offene Korrektur.
- Gehen nach Kommen; Arbeitszeitgesetz: höchstens 10 h (§ 3), über 6 h mindestens 30 min, über 9 h mindestens 45 min Pause (§ 4).
- `*Alt`-Werte selbst aus IT2011 lesen, nicht aus der Anfrage übernehmen.
- Genehmigen nur direkt Unterstellte (HR: alle), **nie eigene** (Vier-Augen-Prinzip); erst danach Zeitereignisse in
  IT2011 ändern und die Zeitauswertung (Gleitzeitkonto) neu laufen lassen.
- Zurückziehen nur eigene mit Status `B`.

**PDF-Export:** erzeugt das Frontend selbst (`model/Pdf.js`, `model/Zeitauswertung.js`) aus `ZeitbuchungSet`,
`ZeitkontoSet` und genehmigten `AntragSet`-Einträgen – kein eigener Aufruf nötig.

## Leistungsbeurteilung – Entitäten `Beurteilung`, `BeurteilungPunkt` (KAN-108)

Lesen: ESS die **eigenen**, MSS zusätzlich die der **direkt Unterstellten**, HR alle (nur lesen).
**Datenschutz:** `BeurteilungPunkt.Einschaetzung` und `Beurteilung.Rueckblick` gibt das Backend anderen Personen erst
nach der Abgabe (`Abgegeben = true`) heraus – vorher leer bzw. 0. Das gilt auch für HR (ein Entwurf gehört nur der
Person selbst). Das Frontend blendet zusätzlich aus (`model/Leistung.js`), ersetzt die Prüfung aber nicht.

Aufrufe: `BeurteilungSet?$filter=Pernr eq '00001116'&$orderby=Jahr desc` (eine Person),
`BeurteilungSet?$filter=FuehrungskraftPernr eq '<eigene Pernr>'&$select=Pernr,Ename` (Personenauswahl der Führungskraft;
HR ohne Filter), `BeurteilungPunktSet?$filter=BeurteilungId eq '…'&$orderby=PunktNr`.
Speichern: `MERGE BeurteilungPunktSet('<PunktId>') { "Einschaetzung": 0–4 }` je Punkt, danach
`MERGE BeurteilungSet('<BeurteilungId>') { "Rueckblick": "…" }` (Entwurf) bzw. zusätzlich
`{ "Abgegeben": true, "AbgegebenAm": …, "Status": "G" }` (Abgabe).

### `Beurteilung` – eine je Person und Jahr

| Eigenschaft | Typ | Bedeutung |
|---|---|---|
| `BeurteilungId` (Schlüssel) | String(32) | z. B. `LB2026-00001116` |
| `Pernr`, `Ename` | String(8), String(40) | beurteilte Person |
| `Jahr` | String(4) | Beurteilungsjahr |
| `Status` | String(1) | `Z` Zielvereinbarung · `S` Selbsteinschätzung · `G` Gespräch · `A` abgeschlossen |
| `ZieleAm` | DateTime (Datum) | Zielvereinbarung abgeschlossen am |
| `FaelligAm` | DateTime (Datum) | Selbsteinschätzung fällig bis |
| `Abgegeben`, `AbgegebenAm` | Boolean, DateTime | Selbsteinschätzung abgegeben (danach nicht mehr änderbar) |
| `Rueckblick` | String(2000) | Freitext-Rückblick der Person |
| `Fuehrungskraft`, `FuehrungskraftPernr`, `FuehrungskraftPlstx` | String(80), String(8), String(40) | beurteilende Führungskraft |
| `GespraechAm`, `GespraechOrt` | DateTime, String(40) | Termin und Ort des Beurteilungsgesprächs (leer = noch offen) |
| `AbgeschlossenAm` | DateTime (Datum) | beidseitig bestätigt am |

### `BeurteilungPunkt` – Ziel oder Kompetenz

| Eigenschaft | Typ | Bedeutung |
|---|---|---|
| `PunktId` (Schlüssel) | String(32) | z. B. `LB2026-00001116-01` |
| `BeurteilungId`, `PunktNr` | String(32), Int32 | Zugehörigkeit und Reihenfolge |
| `Typ` | String(1) | `Z` Ziel · `K` Kompetenz |
| `Titel`, `Beschreibung` | String(120), String(255) | Ziel bzw. Kompetenz mit Erklärung |
| `GewichtProz`, `FortschrittProz` | Int32, Int32 | nur Ziele: Gewichtung (Summe 100) und Fortschritt in % |
| `Einschaetzung` | Int32 | Selbsteinschätzung: 0 nicht bewertet · 1 nicht erfüllt · 2 teilweise erfüllt · 3 erfüllt · 4 übertroffen |
| `Ergebnis` | Int32 | im Gespräch vereinbarte Bewertung (gleiche Skala), nur in abgeschlossenen Beurteilungen; nur im PDF |

**Prüfungen im Backend:** Schreiben nur die **eigene** Beurteilung im Status `S` und nur vor der Abgabe; Abgabe nur,
wenn alle Punkte bewertet sind und ein Rückblick da ist; Titel, Gewichtung, Fortschritt und `Ergebnis` sind für die
Person nicht änderbar. Frühere Beurteilungen als PDF erzeugt das Frontend (`model/Beurteilungsbericht.js`).
**Offen:** Welche SAP-Komponente liefert Zielvereinbarung und Beurteilung (z. B. Objective Setting and Appraisals,
HRHAP-Tabellen) – oder eine Z-Tabelle?

## Offene Fragen an das Backend

1. Echter Servicename und SAP-System (Host, Port, Mandant) für `hrportal/ui5.yaml` (KAN-98)?
2. Passen die Rollenfelder `IsEss`/`IsMss`/`IsHr`, oder lieber eine Liste?
3. Eintrittsdatum aus IT0000 (Maßnahme) oder IT0041 (Datumsangaben)?
4. Welche Abwesenheits-/Anwesenheitsarten (AWART) gehören zu den fünf Arten in `Antrag.Art`?
5. Anträge in einer Z-Tabelle speichern (Status, Genehmiger) – oder ein Standard-Workflow?
6. Büro/Raum: Ist das in IT0032 gepflegt, oder lassen wir das Feld weg?
7. Zeiterfassung: Gibt es im System Zeitereignisse (IT2011) und eine laufende Zeitauswertung, oder nur
   Soll-Zeiten (dann Testdaten im Z-Format)? Welche Zeitart ist der Gleitzeitsaldo?
