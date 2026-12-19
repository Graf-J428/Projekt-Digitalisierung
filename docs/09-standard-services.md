# Gegenüberstellung: Portal-Seiten und SAP-Standard-Services

## Aufgabenstellung

Für jede Seite des HR-Portals soll geklärt werden, welcher SAP-Standard-Service sie abdeckt, wo Lücken sind und was wir selbst bauen. Quelle ist die SAP Fiori Apps Reference Library (z. B. „My Bank Details“, „My Addresses“, „My Communication Data“). Das Ergebnis geht in die Architekturdoku ein.

## Lösung

### Ergebnis

- Für 7 der 11 Portal-Seiten gibt es passende Standard-Apps aus „SAP Fiori 2.0 for SAP ERP HCM“ (HCMFAB). Keine davon deckt eine Seite vollständig ab.
- Ohne Standard bleiben Login/UserInfo, Startseite, Assistent und Leistungsbeurteilungen.
- Die Standard-Services arbeiten je Infotyp getrennt und bilden unseren Antragsablauf (eigener Status, Prüfung durch HR) nicht ab.
- Vorgehen: Lesen über unseren Service ZHR_PORTAL, Standard-Services dort, wo sie Schreiblogik mitbringen (Urlaub, Zeiten, Bankverbindung). Voraussetzung ist, dass die HCMFAB-Services auf dem UCC-System installiert und freigeschaltet sind.

### Gegenüberstellung

| Portal-Seite | Standard-App (App-ID) | OData-Service | Infotypen | Abdeckung | Entscheidung |
|---|---|---|---|---|---|
| 01 Login / UserInfo | – | – | 0105 (Subtyp 0001), 0002 | Keine | Selbst: `UserInfoSet` in ZHR_PORTAL |
| 02 Startseite | – | – | – | Keine | Nur Frontend |
| 03 Mitarbeiterverzeichnis | Employee Lookup (F1383A) | HCMFAB_EMPLOYEELOOKUP_SRV | 0001, 0105, 2001/2002 | Teilweise | Suche und Kontaktdaten aus Standard; Anwesenheitsstatus selbst (`VerzeichnisSet`) |
| 04 Urlaubsplan / Teamkalender | My Team Calendar (F1309A) | HCMFAB_COMMON_SRV | 2001, 2006 | Teilweise | Kalender aus Standard; Kennzahlen, Engpass-Hinweis und Datensparsamkeit selbst |
| 05 Abwesenheiten | My Leave Requests (F1311A) | HCMFAB_LEAVE_REQUEST_CR_SRV | 2001, 2002, 2006 | Teilweise | Urlaub und Resturlaub aus Standard; Home-Office, Fortbildung, Bildungsurlaub und Dienstreise über die Abwesenheits- und Anwesenheitsarten im System |
| 06 Zeiterfassung | My Time Events (F1506A), My Time Statements (F3430), Approve Time Events (F3099) | HCMFAB_MYTIMESTATEMENTS_SRV, HCMFAB_TIMEEVENTS_APR_SRV; My Time Events Version 1: HCM_CICO_MANAGE_SRV | 2011, Zeitauswertung | Weitgehend | Standard deckt Kommen/Gehen, Zeitnachweis und Korrekturen ab; bei uns als eigene Entitäten entworfen (`ZeitbuchungSet`, `ZeitkontoSet`, `ZeitkorrekturSet`) |
| 07 Meine Daten | My Personal Data (F3117), My Addresses (F3004), My Bank Details (F3112) | HCMFAB_MYPERSONALDATA_SRV, HCMFAB_MYADDRESSES_SRV, HCMFAB_MYBANKDETAILS_SRV | 0002, 0006, 0009 | Weitgehend | Lesen über ZHR_PORTAL (`StammdatenSet`); Ändern über Standard; Bildungsurlaub selbst |
| 08 Genehmigungen | Approve Leave Requests (F2584), Approve Time Events (F3099) | HCMFAB_LEAVE_REQUEST_APR_SRV, HCMFAB_TIMEEVENTS_APR_SRV | 2001, 2011 | Teilweise | Urlaub und Zeitkorrekturen aus Standard (SAP-Workflow); Anträge mit eigenem Status selbst |
| 09 Assistent | – | – | – | Keine | Selbst |
| 10 Leistungsbeurteilungen | – | – | Zielvereinbarung und Beurteilung | Keine | Selbst: `BeurteilungSet`, `BeurteilungPunktSet` in ZHR_PORTAL |
| 11 Reisekosten | My Travel and Expenses (F0584A), My Travel Requests | TRV_MTE_SRV | Reisemanagement | Weitgehend | Standard, sofern das Reisemanagement eingerichtet ist; sonst Testdaten |

Alle HCMFAB-Apps setzen zusätzlich den gemeinsamen Service HCMFAB_COMMON_SRV voraus.

### Meine Daten im Detail

| App (App-ID) | Infotyp | OData-Service | Felder in unserem `StammdatenSet` |
|---|---|---|---|
| My Bank Details (F3112) | 0009 Bankverbindung | HCMFAB_MYBANKDETAILS_SRV | `Emftx`, `Iban`, `Banka`, `Zweck`, `BankBegda` |
| My Addresses (F3004) | 0006 Anschriften | HCMFAB_MYADDRESSES_SRV | `Stras`, `Hsnmr`, `Pstlz`, `Ort01`, `Land1`, `AdrBegda` |
| My Personal Data (F3117) | 0002 Daten zur Person | HCMFAB_MYPERSONALDATA_SRV | `Anred`, `Vorna`, `Nachn`, `Gbdat`, `Gbort`, `Natio`, `Famst` |
| My Communication Data (F3113) | 0105 Kommunikation | HCMFAB_MYCOMMUNICATION_SRV | – (0105 nutzen bei uns Verzeichnis und UserInfo) |

Den Profilkopf (Planstelle, Org-Einheit, Eintritt, Führungskraft) liefert keiner dieser Services; er kommt aus ZHR_PORTAL.

### Lücken: was wir selbst bauen

| Lücke | Grund | Entität in ZHR_PORTAL |
|---|---|---|
| Angemeldeter Benutzer und Rollen (ESS/MSS/HR) | Rollenlogik über Z-Tabelle `ZPORTAL_ROLES` | `UserInfoSet` |
| Profilkopf: Planstelle, Org-Einheit, Eintritt, Führungskraft | Standard liefert nur je einen Infotyp | `StammdatenSet` |
| Verzeichnis mit Anwesenheitsstatus | Employee Lookup zeigt keinen Status aus 2001/2002 | `VerzeichnisSet` |
| Anträge mit eigenem Status, Buchung erst nach Genehmigung | Standard bucht über den eigenen SAP-Workflow | `AntragSet`, `KontingentSet` |
| Zeiterfassung mit Wochenansicht, Gleitzeitkonto und Korrekturanträgen | Eigener Antragsablauf wie bei Abwesenheiten; Standard wäre möglich (siehe oben) | `ZeitbuchungSet`, `ZeitkontoSet`, `ZeitkorrekturSet` |
| Leistungsbeurteilungen | Keine passende HCMFAB-App | `BeurteilungSet`, `BeurteilungPunktSet` |
| Assistent | Keine passende HCMFAB-App | – (nur Frontend) |

### Quellen

- [SAP-Hinweis 2957429: Personal-Information-Apps und ihre Infotypen](https://userapps.support.sap.com/sap/support/knowledge/en/2957429)
- [App Implementation: My Addresses (Fiori 2.0)](https://help.sap.com/docs/SAP_FIORI/d59d9f81f4884bf9b115936b92c27202/73a726991bf3426faa0318a05f78ccf5.html)
- [App Implementation: My Personal Data (Fiori 2.0)](https://help.sap.com/docs/PRODUCT_ID/d59d9f81f4884bf9b115936b92c27202/cfbf73af1aa4440f9ce74ff97f87c17a.html)
- [App Implementation: My Communication Data (Fiori 2.0)](https://help.sap.com/docs/r/d59d9f81f4884bf9b115936b92c27202/2.0%202019-10/en-US/d550aaf18daf46cdb0b84999b24d6679.html)
- [App Extensibility: My Bank Details (Fiori 2.0)](https://help.sap.com/docs/r/d59d9f81f4884bf9b115936b92c27202/2.0%202019-07/en-US/0622b6e3f6de4276b6d79922fbd0f64b.html)
- [Employee Lookup (F1383A)](https://sapfioriapps.com/f1383a/)
- [App Implementation: My Team Calendar (Version 2)](https://help.sap.com/docs/r/d59d9f81f4884bf9b115936b92c27202/2.0%202017-07/en-US/5df6540c4c3f477986e602b4f6f74274.html)
- [SAP-Hinweis 2676745: Leave Requests, HCMFAB_LEAVE_REQUEST_APR_SRV / _CR_SRV](https://userapps.support.sap.com/sap/support/knowledge/en/2676745)
- [SAP-Hinweis 3027671: My Leave Requests (F1311A)](https://userapps.support.sap.com/sap/support/knowledge/en/3027671)
- [SAP Community: Approve Leave Requests (F2584)](https://answers.sap.com/questions/12731449/hcm-fabfiori---integration-of-leave-request-approv.html)
- [SAP Community: My Time Events speichert in Infotyp 2011](https://blogs.sap.com/?p=125627)
- [SAP-Hinweis 2728943: My Time Events (F1506A)](https://userapps.support.sap.com/sap/support/knowledge/en/2728943)
- [SAP Community: My Time Events, HCM_CICO_MANAGE_SRV](https://answers.sap.com/questions/12408634/fiori---my-time-events-app.html)
- [App Implementation: My Time Statements (Fiori 2.0)](https://help.sap.com/docs/r/d59d9f81f4884bf9b115936b92c27202/2.0%202018-10/en-US/1b4d56da9b9d4051a65ce638ad460ae4.html)
- [App Implementation: Approve Time Events (Fiori 2.0)](https://help.sap.com/docs/r/d59d9f81f4884bf9b115936b92c27202/2.0%202019-01/en-US/2ecbfdffad6449248668b68551bd7130.html)
- [SAP Community: My Travel and Expenses (F0584A), TRV_MTE_SRV](https://groups.community.sap.com/t5/enterprise-resource-planning-q-a/error-quot-extending-smart-applications-is-currently-not-supported-quot/qaq-p/12087536)
- [SAP Community: HCMFAB_COMMON_SRV als Voraussetzung](https://groups.community.sap.com:443/t5/technology-q-a/sap-fiori-frontend-6-0-app-installation-and-connection-to-sap-business/qaq-p/13675733)
- Projektintern: `docs/02-anforderungen.md`, `docs/03-sap-hcm-schnittstelle.md`, `docs/07-odata-service.md`, `portal/*/README.md`
