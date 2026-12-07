/*global QUnit*/

/**
 * Zeiterfassung (KAN-76) je Rolle nach Berechtigungsmatrix: Woche, Zeitkorrektur mit Genehmigung, Zurückziehen,
 * PDF-Export, Personalabteilung nur lesend.
 * Testdaten: ZeitbuchungSet/ZeitkorrekturSet/ZeitkontoSet.json. Diese Journey verändert nur:
 * - Max Mustermann (00001116) 16.11.2026: Korrektur Gehen 17:00 → wird von Paul Probe genehmigt
 * - Max Mustermann (00001116) 17.11.2026: Korrektur Gehen 16:30 → wird zurückgezogen
 * Die Woche aus dem Entwurf (KW 46) bleibt unverändert.
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/Zeiterfassung",
	"./pages/Genehmigungen"
], function (opaTest) {
	"use strict";

	QUnit.module("Zeiterfassung");

	opaTest("Mitarbeiter (TEST_MA01) sieht KW 46 wie im Entwurf", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("zeiten");
		When.onTheZeiterfassungPage.iShowTheWeekOf("2026-11-09");

		Then.onTheZeiterfassungPage.iShouldSeeTheWeekSum("37:59", "−2:01");
		Then.onTheZeiterfassungPage.iShouldSeeTheDay("2026-11-11", "07:45", "16:00", true);
		Then.onTheZeiterfassungPage.iShouldSeeTheFlextime("+12:30");
		Then.onTheZeiterfassungPage.iShouldNotSeeTheEmployeeSelect();

		Then.iTeardownMyApp();
	});

	opaTest("Zeitkorrektur beantragen – erst mit Fehler, dann zur Genehmigung", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("zeiten");
		When.onTheZeiterfassungPage.iShowTheWeekOf("2026-11-16");
		When.onTheZeiterfassungPage.iPressCorrectFor("2026-11-16");
		When.onTheZeiterfassungPage.iSendTheCorrection();
		Then.onTheZeiterfassungPage.iShouldSeeADialogError();

		When.onTheZeiterfassungPage.iEnterTheCorrection("17:00", "Kundentermin bis 17 Uhr, Ausstempeln vergessen.");
		When.onTheZeiterfassungPage.iSendTheCorrection();
		Then.onTheZeiterfassungPage.iShouldSeeTheDay("2026-11-16", "07:48", "16:23", true);
		Then.onTheZeiterfassungPage.iShouldSeeTheCorrectionStatus("2026-11-16", "B");

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft (TEST_FK01) genehmigt – beim Mitarbeiter sind die Zeiten geändert", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("genehmigungen");
		Then.onTheGenehmigungenPage.iShouldSeeTheRequestOf("00001116", "2026-11-11");
		When.onTheGenehmigungenPage.iSelectTheRequestOf("00001116", "2026-11-16");
		When.onTheGenehmigungenPage.iApprove();
		Then.onTheGenehmigungenPage.iShouldNotSeeTheRequestOf("00001116", "2026-11-16");
		Then.iTeardownMyApp();

		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("zeiten");
		When.onTheZeiterfassungPage.iShowTheWeekOf("2026-11-16");
		Then.onTheZeiterfassungPage.iShouldSeeTheDay("2026-11-16", "07:48", "17:00", false);
		Then.onTheZeiterfassungPage.iShouldSeeTheCorrectionStatus("2026-11-16", "G");
		Then.iTeardownMyApp();
	});

	opaTest("Offene Zeitkorrektur zurückziehen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("zeiten");
		When.onTheZeiterfassungPage.iShowTheWeekOf("2026-11-17");
		When.onTheZeiterfassungPage.iPressCorrectFor("2026-11-17");
		When.onTheZeiterfassungPage.iEnterTheCorrection("16:30", "Testantrag zum Zurückziehen.");
		When.onTheZeiterfassungPage.iSendTheCorrection();
		Then.onTheZeiterfassungPage.iShouldSeeTheCorrectionStatus("2026-11-17", "B");

		When.onTheZeiterfassungPage.iSelectTheCorrectionOf("2026-11-17");
		When.onTheZeiterfassungPage.iWithdraw();
		Then.onTheZeiterfassungPage.iShouldSeeTheCorrectionStatus("2026-11-17", "Z");
		Then.onTheZeiterfassungPage.iShouldSeeTheDay("2026-11-17", "07:58", "15:53", false);

		Then.iTeardownMyApp();
	});

	opaTest("Monatsauswertung als PDF exportieren", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("zeiten");
		When.onTheZeiterfassungPage.iCatchTheDownload();
		When.onTheZeiterfassungPage.iExportTheMonth("2026-11");

		Then.onTheZeiterfassungPage.iShouldHaveDownloadedAPdf("Arbeitszeiten_2026-11_00001116.pdf");

		Then.iTeardownMyApp();
	});

	opaTest("Personalabteilung (TEST_HR01) sieht fremde Zeiten nur lesend und kann sie exportieren", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_HR01");
		When.onTheAppPage.iNavigateTo("zeiten");
		When.onTheZeiterfassungPage.iSelectTheEmployee("00001116");
		When.onTheZeiterfassungPage.iShowTheWeekOf("2026-11-09");

		Then.onTheZeiterfassungPage.iShouldSeeTheWeekSum("37:59", "−2:01");
		Then.onTheZeiterfassungPage.iShouldSeeTheReadOnlyView();
		Then.onTheZeiterfassungPage.iShouldNotSeeTheNewCorrectionButton();

		When.onTheZeiterfassungPage.iCatchTheDownload();
		When.onTheZeiterfassungPage.iExportTheMonth("2026-11");
		Then.onTheZeiterfassungPage.iShouldHaveDownloadedAPdf("Arbeitszeiten_2026-11_00001116.pdf");

		Then.iTeardownMyApp();
	});

	opaTest("Ohne Rolle (TEST_NOROLE) → 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_NOROLE");
		When.onTheAppPage.iNavigateTo("zeiten");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
