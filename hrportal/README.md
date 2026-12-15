## Application Details
|               |
| ------------- |
|**Generation Date and Time**<br>Fri Nov 27 2026 20:55:08 GMT+0100 (Mitteleuropäische Normalzeit)|
|**App Generator**<br>SAP Fiori Application Generator|
|**App Generator Version**<br>1.34.0|
|**Generation Platform**<br>CLI|
|**Template Used**<br>Basic|
|**Service Type**<br>None|
|**Service URL**<br>N/A|
|**Module Name**<br>hrportal|
|**Application Title**<br>HR-Portal|
|**Namespace**<br>de.hsrm|
|**UI5 Theme**<br>sap_horizon|
|**UI5 Version**<br>1.148.13|
|**Enable TypeScript**<br>False|
|**Add Eslint configuration**<br>True, see https://www.npmjs.com/package/@sap-ux/eslint-plugin-fiori-tools#rules for the eslint rules.|

# Personal-Portal – Frontend (SAPUI5)

Projekt Digitalisierung, Hochschule RheinMain (WiSe 2026/27).
Self-Service-Portal für Mitarbeitende und Führungskräfte auf Basis von SAP HCM (ESS/MSS).

Die App wurde mit dem **SAP Fiori Application Generator** (Template „Basic“) erstellt (KAN-37).
Der frühere Stand aus `portal/app` (Login, Startseite, Berechtigungen) wurde hierher übernommen; `portal/app` wurde danach entfernt.

## SAPUI5-Version

| | |
|---|---|
| Minimum SAPUI5 Version | **1.148.13** |
| Wartungsstatus | Long-Term-Support (Wartung bis Q3/2027) |
| Festgelegt in | `webapp/manifest.json` → `sap.ui5.dependencies.minUI5Version` und `ui5-local.yaml` |

Begründung: 1.148 ist die aktuelle LTS-Version von SAPUI5 und wird über unseren
Abgabetermin (18.01.2027) hinaus gepflegt. Ein Wechsel der Version wird im Team
abgestimmt und hier dokumentiert.

## Starten

Voraussetzung: Node.js (aktuelle LTS-Version) und eine Internetverbindung
(SAPUI5 wird beim Start von https://ui5.sap.com geladen).

```bash
cd hrportal
npm install
npm run start-mock
```

| Befehl | Wozu |
|---|---|
| `npm run start-mock` | **App mit Testdaten** (Mockserver, ohne SAP) – für Entwicklung und Vorführung |
| `npm run start-noflp` | App direkt über `index.html` öffnen, Daten aus **SAP** (Proxy in `ui5.yaml`) |
| `npm start` | App in der Fiori-Launchpad-Vorschau öffnen, Daten aus **SAP** |
| `npm run start-local` | wie `npm start`, SAPUI5 aber lokal statt vom CDN (`ui5-local.yaml`) |
| `npm run unit-test` | Unit-Tests (QUnit) im Browser |
| `npm run int-test` | Integrationstests (OPA5) im Browser – laufen immer mit Testdaten |
| `npm run lint` | Code-Prüfung mit ESLint (Fiori-Regeln) |
| `npm run build` | Build nach `dist/` |

## Testdaten oder SAP (KAN-69, KAN-100)

Die App spricht immer denselben OData-Service an (`webapp/manifest.json` → `sap.app.dataSources.mainService`).
Woher die Antworten kommen, entscheidet nur der Start:

| Modus | Start | Woher kommen die Daten? |
|---|---|---|
| **Testdaten** | `npm run start-mock` (Adresse `index.html?mock=true`) | Mockserver im Browser: `webapp/localService/mainService/metadata.xml` + `data/*.json`. Oben in der Kopfzeile steht dann „Testdaten“. |
| **SAP** | `npm run start-noflp` oder `npm start` | SAP Gateway über den Proxy in `ui5.yaml` (Abschnitt `backend` eintragen, sobald der Service steht – KAN-62/KAN-98) |

So funktioniert der Schalter: `webapp/init.js` startet bei `?mock=true` zuerst `webapp/localService/mockserver.js`
und danach die App. Der Code der Seiten ist in beiden Modi gleich. Die OPA-Tests starten den Mockserver selbst
(`test/integration/arrangements/Startup.js`), laufen also nie gegen SAP.

Anmeldung: In beiden Modi prüft die Login-Seite vorerst gegen `webapp/model/users.json` (TEST_MA01, TEST_MA02,
TEST_FK01, TEST_HR01, TEST_NOROLE). Der Login gegen SAP folgt mit KAN-85.

Testdaten ändern oder ergänzen: JSON-Dateien in `webapp/localService/mainService/data/` – eine Datei je Entitätsmenge
(`StammdatenSet.json`, `UserInfoSet.json`, `AntragSet.json`, `KontingentSet.json`), Feldnamen genau wie in `metadata.xml`. Datumswerte im Format
`"/Date(<Millisekunden seit 1970, UTC>)/"`. Den Aufbau des Service beschreibt `docs/07-odata-service.md`.

**Testdaten in der aktuellen Woche:** Die Testdaten sind auf die Woche ab 07.12.2026 ausgelegt (letzte Zeitbuchungen
Fr 04.12.). Damit eine Vorführung später (z. B. im Januar 2027) nicht mit leeren Wochen beginnt, rückt der Mockserver
bei `?mock=true` alle Datumswerte von Anträgen, Zeitbuchungen, Zeitkorrekturen, Gleitzeitkonto und Verzeichnis-Status
um ganze Wochen nach vorn, bis diese Woche die aktuelle ist (`webapp/localService/Testdatenzeitraum.js`).
Wochentage bleiben gleich; Buchungen, die dadurch auf einen Feiertag fallen, werden zu Feiertagen, Antragstage werden
neu gezählt. Die JSON-Dateien selbst bleiben unverändert, die OPA-Tests laufen immer mit den unverschobenen Daten.
Unverschoben starten (z. B. zum Vergleich mit dem Entwurf): `index.html?mock=true&original=true`.

Wenn der echte Service fertig ist: dessen `$metadata` als `metadata.xml` übernehmen und den Servicenamen
in `manifest.json` (`dataSources.mainService.uri`) anpassen – an anderen Stellen steht er nicht.

Session-Timeout lokal testen: `npm run start-noflp` und dann `index.html?timeout=15` aufrufen (Wert in Sekunden).

## Stand

- Login mit fiktiven Testbenutzern und Fehlermeldungen (KAN-18, KAN-59) – `webapp/model/users.json`
- Startseite mit Kacheln je nach Rolle (KAN-16)
- Berechtigungsmatrix aus KAN-27 – `webapp/model/permissions.json`
- Seite „Keine Berechtigung“ (KAN-51)
- Schutz aller Seiten ohne Login bzw. ohne Rolle (KAN-49, KAN-50) – zentral in `Component.js`
- Logout (KAN-25, KAN-53, KAN-54) und automatischer Logout nach 5 Minuten ohne Aktivität
- Grundgerüst für alle Seiten (KAN-83): Shell mit Kopfzeile und linker Navigation, Design-Tokens, Hell/Dunkel-Schalter
- Platzhalter für die noch offenen Seiten (Meine Daten, Mitarbeiterverzeichnis, Urlaubsplan, Abwesenheiten, Zeiterfassung, Leistungsbeurteilungen, Reisekosten, Genehmigungen, Assistent)

| Route | Seite | Entwurf |
|---|---|---|
| `#/login` (auch `#/`) | Login | `portal/01-login` |
| `#/home` | Startseite | `portal/02-startseite` |
| `#/mitarbeiterverzeichnis` | Mitarbeiterverzeichnis (Suche, Filter, dienstliche Kontaktdaten; Daten aus `VerzeichnisSet`) | `portal/03-mitarbeiterverzeichnis` |
| `#/urlaubsplan` | Urlaubsplan: Kalender (Monat/Woche) mit eigenen Abwesenheiten; mit `teamKalender` zusätzlich das Team, Kennzahlen und Engpass-Hinweis | `portal/04-urlaubsplan` |
| `#/team/kalender` | Teamkalender – dieselbe Seite, nur für Führungskraft/HR | `portal/04-urlaubsplan` |
| `#/abwesenheiten` | Abwesenheiten (Antrag, Resturlaub, Zurückziehen; Daten aus `AntragSet`/`KontingentSet`) | `portal/05-abwesenheiten` |
| `#/zeiten` | Zeiterfassung (Woche, Zeitkorrektur beantragen → Genehmigungen, Monatsauswertung als PDF; HR: alle nur lesen) | `portal/06-zeiterfassung` |
| `#/profil` | Meine Daten (Anzeige; Daten aus `StammdatenSet`) | `portal/07-meine-daten-ess` |
| `#/genehmigungen` | Genehmigungen (offene Abwesenheitsanträge und Zeitkorrekturen entscheiden; Führungskraft: Team, Personalabteilung: alle) | `portal/08-genehmigungen-mss` |
| `#/assistent` | Assistent | `portal/09-assistent-chatbot` |
| `#/leistungsbeurteilungen` | Leistungsbeurteilungen (Ablauf, Selbsteinschätzung von Zielen und Kompetenzen, Rückblick, Gesprächstermin, frühere als PDF; Führungskraft: Team, Personalabteilung: alle – nur lesen, fremde Entwürfe verborgen) | `portal/10-leistungsbeurteilungen` |
| `#/reisekosten` | Reisekosten | `portal/11-reisekosten` |
| `#/kein-zugriff` | Keine Berechtigung | – |

Die Routen folgen der Berechtigungsmatrix in `docs/05-rollen-berechtigungskonzept.md` (KAN-27).

## Design anpassen

Die Oberfläche ist in Schichten aufgebaut. Für eine Design-Änderung wird nur die passende Schicht angefasst –
Controller, Daten und Tests bleiben unverändert.

| Was soll sich ändern? | Wo? |
|---|---|
| Farben, Schrift, Abstände, Radien der eigenen Bausteine | `webapp/css/tokens.css` (hell oben, dunkel im Block `html.hrDark`) |
| Styleguide-Optik an/aus für UI5-Bedienelemente | `webapp/model/design.json` → `"brand": "styleguide"` oder `"horizon"` |
| UI5-Theme (hell/dunkel) | `webapp/model/design.json` → `lightTheme`, `darkTheme` |
| Schrift, Hauptbutton, Links der UI5-Bedienelemente | `webapp/css/brand.css` |
| Kopfzeile oder Navigation (z. B. Navigation oben statt links) | `webapp/view/Shell.view.xml` |
| Menüpunkte, Reihenfolge, Gruppen, Icons | `webapp/model/navigation.json` (Texte in `i18n.properties`) |
| Seitenkopf aller Seiten (Datum + Titel) | `webapp/view/fragments/PageHeader.fragment.xml` |
| Anordnung auf einer einzelnen Seite | die View der Seite in `webapp/view/` |

Regeln für neue Seiten:

1. Die Seite enthält nur ihren Inhalt: `<Page showHeader="false" class="hrPage">` → `<VBox class="hrPageContent">` → Fragment `PageHeader` → Inhalt. Kopfzeile und Navigation kommen aus der Shell.
2. Nur UI5-Standard-Bedienelemente (z. B. `IconTabBar`, `form:SimpleForm`, `MessageStrip`, `Table`), kein eigenes HTML.
3. Keine festen Farben, Größen oder Inline-Styles. Eigene Gestaltung nur über `hr…`-Klassen in `css/style.css`, die ausschließlich Variablen aus `tokens.css` nutzen.
4. Was auf mehreren Seiten vorkommt (Profilkarte, Hinweise, Formular-Fußzeile), wird ein Fragment in `view/fragments/`.
5. Alle Texte in `i18n.properties`, alle Daten in Modellen, Logik im Controller.
6. Berechtigungen nie im Code festlegen („wenn Rolle HR …“), sondern immer über `model/permissions.json` abfragen: Seitenzugriff regelt der Route Guard, feine Stufen (`.bearbeiten`, `.alle`, …) bindet die View an das Modell `access`, z. B. `visible="{access>/zeiten.bearbeiten}"`. Regeln: `docs/05-rollen-berechtigungskonzept.md`.
7. Neue Seite anlegen: View + Controller erstellen und in `manifest.json` beim Target der Route `"name": "Placeholder"` durch den View-Namen ersetzen. Route, Navigation und Berechtigung sind schon vorhanden.

Hell/Dunkel: Schalter oben rechts in der Kopfzeile. Ohne eigene Wahl folgt das Portal der Systemeinstellung (`followSystem`).
Für eine vollständig eigene Optik aller UI5-Bedienelemente wäre ein eigenes Theme aus dem SAP UI Theme Designer der nächste Schritt; dann entfällt `brand.css`.

## Testbenutzer

Siehe `docs/05-rollen-berechtigungskonzept.md` (KAN-28): TEST_MA01, TEST_MA02, TEST_FK01, TEST_HR01, TEST_NOROLE.
Das Prototyp-Passwort wird im Team separat geteilt.

## Aufbau

```
webapp/
  index.html            Einstieg ohne Launchpad, lädt SAPUI5 (Theme sap_horizon)
  manifest.json         App-Konfiguration, Modelle, Routing
  Component.js          Root-Component: Session, Seitenschutz, Design/Hell-Dunkel, Inaktivitäts-Logout, Router
  i18n/i18n.properties  Alle Texte der Oberfläche (Deutsch)
  css/tokens.css        Design-Tokens (Farben, Schrift, Abstände) – hell und dunkel
  css/brand.css         Styleguide-Anpassung der UI5-Bedienelemente (nur bei "brand": "styleguide")
  css/style.css         Eigene Bausteine (hr…-Klassen), nur mit Tokens
  fonts/                IBM Plex Sans/Mono (lokal, OFL-Lizenz)
  init.js               Startdatei: entscheidet Testdaten (?mock=true) oder SAP, startet dann die App
  localService/         Mockserver + OData-Testdaten (metadata.xml, data/*.json) – nicht im Build enthalten
  model/                Testbenutzer (users), Kacheln, Berechtigungen, navigation.json, design.json, Datenzugriff (…Service.js), Formatter
  view/                 XML-Views: App, Login, Shell (Rahmen), Home, Placeholder, NotAuthorized
  view/fragments/       Wiederverwendbare Bausteine (PageHeader)
  controller/           Controller zu den Views
  test/                 Unit- (QUnit) und Integrationstests (OPA5)
ui5.yaml                Konfiguration für npm start (inkl. fiori-tools-proxy für die spätere SAP-Anbindung)
ui5-local.yaml          Konfiguration mit lokalem SAPUI5
```

Namespace: `de.hsrm.hrportal` (Modulpfade `de/hsrm/hrportal/...`).

## Hinweise

- Branches mit Ticketnummer benennen (z. B. `KAN-41-login-view`) und die Ticketnummer in Commits verwenden, damit sie in Jira erscheinen.
