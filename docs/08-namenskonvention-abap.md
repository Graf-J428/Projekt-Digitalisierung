# Namenskonvention für die ABAP- und Gateway-Objekte (KAN-62)

Stand 06.12.2026 · Ben Wagner · KAN-62 (Akzeptanzkriterium „Namenskonvention und Paket dokumentiert“)

Wir arbeiten auf dem gemeinsamen System des UCC Magdeburg. Alle DEV-User haben SAPALL, und andere
Gruppen legen dort ebenfalls Objekte an. Deshalb bekommt **jedes Objekt von uns das Teamkürzel im Namen**.
So sieht man sofort, was uns gehört, und überschreibt nichts von anderen.

**Das ist ein Vorschlag.** Die Namen passen zu `docs/07-odata-service.md` (Entitäten und Felder) und zur
Org-Struktur `D1_MBJ` aus `docs/06-sap-testpersonen.md`.

## Teamkürzel

| | |
|---|---|
| Teamkürzel | `D1` (wie die Wurzel-Org-Einheit `D1_MBJ`) |
| Präfix für alle Z-Objekte | `ZD1_` bzw. `ZCL_D1_` für eigene Klassen |

## Paket

| Objekt | Name | Hinweis |
|---|---|---|
| Paket | `ZD1_HR_PORTAL` | alle Objekte des Portals hier ablegen |
| Ersatz | `$TMP` (lokal) | nur falls im System kein eigenes Paket angelegt werden darf; dann im Team Bescheid geben |

## OData-Service (SEGW)

Die SEGW leitet die meisten Namen aus dem Projektnamen ab. Wenn das Projekt richtig heißt, stimmen die
generierten Namen automatisch.

| Objekt | Name | Entsteht |
|---|---|---|
| SEGW-Projekt | `ZD1_HR_PORTAL` | von Hand (KAN-96) |
| Service | `ZD1_HR_PORTAL_SRV` | automatisch beim Generieren |
| Modell | `ZD1_HR_PORTAL_MDL` | automatisch |
| Modellklassen | `ZCL_ZD1_HR_PORTAL_MPC`, `ZCL_ZD1_HR_PORTAL_MPC_EXT` | automatisch |
| Datenklassen | `ZCL_ZD1_HR_PORTAL_DPC`, `ZCL_ZD1_HR_PORTAL_DPC_EXT` | automatisch |
| Adresse | `/sap/opu/odata/sap/ZD1_HR_PORTAL_SRV/` | nach Registrierung in `/IWFND/MAINT_SERVICE` (KAN-97) |

Eigener Code kommt **nur in die `_EXT`-Klassen**. `MPC` und `DPC` werden bei jedem Generieren überschrieben.

`docs/07-odata-service.md` nennt den Service noch mit dem Platzhalter `ZHR_PORTAL_SRV`. Sobald der echte Name
feststeht, muss er dort und in `hrportal/webapp/manifest.json` (`dataSources.mainService`) nachgezogen werden.

## Entitäten und EntitySets

| Entität | EntitySet | Inhalt | Ticket |
|---|---|---|---|
| `UserInfo` | `UserInfoSet` | angemeldeter Benutzer, Personalnummer, Rollen | KAN-63 |
| `Stammdaten` | `StammdatenSet` | Person, Anschrift, Bank (IT0002, IT0006, IT0009) | KAN-64 |
| `Antrag` | `AntragSet` | Abwesenheitsanträge mit Status | KAN-66 |
| `Kontingent` | `KontingentSet` | Urlaubsanspruch und Rest (IT2006) | KAN-66 |

Regeln:
- Entitätsname im Singular, Großbuchstabe am Anfang, kein Präfix.
- EntitySet = Entitätsname + `Set`.
- Eigenschaften, die es in SAP gibt, heißen wie das SAP-Feld in SEGW-Schreibweise: `PERNR` → `Pernr`, `VORNA` → `Vorna`.
- Eigene Felder ohne SAP-Vorbild: deutsch, zusammengeschrieben, Großbuchstaben am Wortanfang, z. B. `HalberTag`, `GenehmigerPernr`.
- Ja/Nein-Felder beginnen mit `Is`, z. B. `IsMss`.

## Eigene Tabellen (DDIC)

Tabellennamen dürfen höchstens 16 Zeichen lang sein.

| Tabelle | Inhalt | Ticket |
|---|---|---|
| `ZD1_PORTAL_ROLES` | SAP-Benutzer mit HR-Rolle | KAN-94 |
| `ZD1_ANTRAG` | Anträge mit Status, bevor sie in IT2001/IT2002 gebucht werden | KAN-66 |

In `docs/05-rollen-berechtigungskonzept.md` und `docs/07-odata-service.md` heißt die Rollentabelle noch
`ZPORTAL_ROLES`. Ohne Teamkürzel könnte eine andere Gruppe denselben Namen verwenden, daher der Vorschlag
`ZD1_PORTAL_ROLES`.

## Weitere ABAP-Objekte

| Objekt | Muster | Beispiel |
|---|---|---|
| Hilfsklasse | `ZCL_D1_<THEMA>` | `ZCL_D1_USERINFO`, `ZCL_D1_STAMMDATEN` |
| Ausnahmeklasse | `ZCX_D1_<THEMA>` | `ZCX_D1_PORTAL` |
| Nachrichtenklasse | `ZD1_PORTAL` | Fehlermeldungen ans Frontend |
| Struktur | `ZD1_S_<NAME>` | `ZD1_S_USERINFO` |
| Tabellentyp | `ZD1_T_<NAME>` | `ZD1_T_ANTRAG` |

## Variablen im ABAP-Code

| Präfix | Bedeutung | Beispiel |
|---|---|---|
| `lv_` / `ls_` / `lt_` | lokale Variable / Struktur / Tabelle | `lv_pernr`, `ls_p0002`, `lt_antraege` |
| `iv_` / `is_` / `it_` | Importparameter | `iv_pernr` |
| `ev_` / `es_` / `et_` | Exportparameter | `es_userinfo` |
| `rv_` / `rs_` / `rt_` | Rückgabewert | `rv_is_mss` |
| `mv_` / `ms_` / `mt_` | Attribut der Klasse | `mv_uname` |
| `gc_` / `lc_` | Konstante | `lc_status_beantragt` |

Jede Methode bekommt einen kurzen Kommentar, was sie tut (zählt für die Quellcodedokumentation, KAN-79).

## Was wir nicht tun

- Keine Objekte ohne `D1` im Namen anlegen.
- Keine Objekte anderer Gruppen ändern, auch wenn SAPALL es erlauben würde.
- Keine Standardobjekte (SAP-Tabellen, Standardklassen) ändern.
- Keine Passwörter oder Systemzugänge in Code, Kommentaren oder diesem Repository.

## Offen

1. Teamkürzel `D1` im Team bestätigen.
2. Darf im System ein eigenes Paket angelegt werden, oder bleibt alles in `$TMP`?
3. Rollentabelle von `ZPORTAL_ROLES` auf `ZD1_PORTAL_ROLES` umbenennen und in `05` und `07` nachziehen.
4. Servicenamen in `07-odata-service.md` und `manifest.json` eintragen, sobald das SEGW-Projekt generiert ist (KAN-96, KAN-98).
