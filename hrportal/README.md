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
npm start
```

| Befehl | Wozu |
|---|---|
| `npm start` | App in der Fiori-Launchpad-Vorschau öffnen (Standard) |
| `npm run start-noflp` | App direkt über `index.html` öffnen, ohne Launchpad |
| `npm run start-local` | wie `npm start`, SAPUI5 aber lokal statt vom CDN (`ui5-local.yaml`) |
| `npm run unit-test` | Unit-Tests (QUnit) im Browser |
| `npm run int-test` | Integrationstests (OPA5) im Browser |
| `npm run lint` | Code-Prüfung mit ESLint (Fiori-Regeln) |
| `npm run build` | Build nach `dist/` |

Session-Timeout lokal testen: `npm run start-noflp` und dann `index.html?timeout=15` aufrufen (Wert in Sekunden).

## Stand

- Login mit fiktiven Testbenutzern und Fehlermeldungen (KAN-18, KAN-59) – `webapp/model/users.json`
- Startseite mit Kacheln je nach Rolle (KAN-16)
- Berechtigungsmatrix aus KAN-27 – `webapp/model/permissions.json`
- Seite „Keine Berechtigung“ (KAN-51)
- Schutz der Startseite ohne Login bzw. ohne Rolle (KAN-49, KAN-50)
- Logout (KAN-25, KAN-53, KAN-54) und automatischer Logout nach 5 Minuten ohne Aktivität

Routen: `#/` Login · `#/home` Startseite · `#/kein-zugriff` Keine Berechtigung

## Testbenutzer

Siehe `docs/05-rollen-berechtigungskonzept.md` (KAN-28): TEST_MA01, TEST_MA02, TEST_FK01, TEST_HR01, TEST_NOROLE.
Das Prototyp-Passwort wird im Team separat geteilt.

## Aufbau

```
webapp/
  index.html            Einstieg ohne Launchpad, lädt SAPUI5 (Theme sap_horizon)
  manifest.json         App-Konfiguration, Modelle, Routing
  Component.js          Root-Component: Session, Berechtigungsprüfung, Inaktivitäts-Logout, Router
  i18n/i18n.properties  Alle Texte der Oberfläche (Deutsch)
  css/style.css         Eigene Styles
  model/                Testdaten (users, tiles, permissions) und Geräte-Modell
  view/                 XML-Views (App, Login, Home, NotAuthorized)
  controller/           Controller zu den Views
  test/                 Unit- (QUnit) und Integrationstests (OPA5)
ui5.yaml                Konfiguration für npm start (inkl. fiori-tools-proxy für die spätere SAP-Anbindung)
ui5-local.yaml          Konfiguration mit lokalem SAPUI5
```

Namespace: `de.hsrm.hrportal` (Modulpfade `de/hsrm/hrportal/...`).

## Hinweise

- Branches mit Ticketnummer benennen (z. B. `KAN-41-login-view`) und die Ticketnummer in Commits verwenden, damit sie in Jira erscheinen.
