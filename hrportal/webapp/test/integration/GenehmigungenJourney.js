/*global QUnit*/

/**
 * Genehmigungen (KAN-73) je Rolle nach Berechtigungsmatrix (KAN-27, KAN-52), inkl. Gegenprobe beim Mitarbeiter.
 * Testdaten: AntragSet.json. Eigene Anträge für diese Tests (damit die Abwesenheiten-Journey sie nicht verändert):
 * - Erika Beispiel (00001117) Urlaub ab 2026-12-28 → wird genehmigt
 * - Max Mustermann (00001116) Fortbildung ab 2027-03-10 → wird abgelehnt
 * - Paul Probe (00001112, Führungskraft) Urlaub ab 2027-01-04 → Vier-Augen-Prinzip
 * - Hanna Test (00001113, Personalabteilung) Urlaub ab 2027-02-15 → Vier-Augen-Prinzip
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/Genehmigungen",
	"./pages/Abwesenheiten"
], function (opaTest) {
	"use strict";

	QUnit.module("Genehmigungen (Team, Vier-Augen-Prinzip, Entscheidung)");

	opaTest("Führungskraft (TEST_FK01) sieht offene Anträge ihres Teams, nicht den eigenen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("genehmigungen");

		Then.onTheGenehmigungenPage.iShouldSeeTheRequestOf("00001117", "2026-12-28");
		Then.onTheGenehmigungenPage.iShouldSeeTheRequestOf("00001116", "2027-03-10");
		Then.onTheGenehmigungenPage.iShouldNotSeeTheRequestOf("00001112", "2027-01-04");

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft genehmigt einen Antrag – beim Mitarbeiter steht er auf 'Genehmigt'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("genehmigungen");
		When.onTheGenehmigungenPage.iSelectTheRequestOf("00001117", "2026-12-28");
		When.onTheGenehmigungenPage.iApprove();
		Then.onTheGenehmigungenPage.iShouldNotSeeTheRequestOf("00001117", "2026-12-28");
		Then.iTeardownMyApp();

		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA02");
		When.onTheAppPage.iNavigateTo("abwesenheiten");
		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2026-12-28", "G");
		Then.iTeardownMyApp();
	});

	opaTest("Ablehnen geht nur mit Kommentar – beim Mitarbeiter steht er auf 'Abgelehnt'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("genehmigungen");
		When.onTheGenehmigungenPage.iSelectTheRequestOf("00001116", "2027-03-10");
		When.onTheGenehmigungenPage.iReject();
		Then.onTheGenehmigungenPage.iShouldSeeACommentError();
		Then.onTheGenehmigungenPage.iShouldSeeTheRequestOf("00001116", "2027-03-10");

		When.onTheGenehmigungenPage.iEnterAComment("Im März ist Jahresabschluss, bitte im April.");
		When.onTheGenehmigungenPage.iReject();
		Then.onTheGenehmigungenPage.iShouldNotSeeTheRequestOf("00001116", "2027-03-10");
		Then.iTeardownMyApp();

		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");
		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2027-03-10", "A");
		Then.iTeardownMyApp();
	});

	opaTest("Personalabteilung (TEST_HR01) sieht alle offenen Anträge, aber nicht den eigenen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_HR01");
		When.onTheAppPage.iNavigateTo("genehmigungen");

		Then.onTheGenehmigungenPage.iShouldSeeTheRequestOf("00001112", "2027-01-04");
		Then.onTheGenehmigungenPage.iShouldNotSeeTheRequestOf("00001113", "2027-02-15");

		Then.iTeardownMyApp();
	});

	opaTest("Mitarbeiter (TEST_MA01) ohne Führungsrolle → 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("genehmigungen");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
