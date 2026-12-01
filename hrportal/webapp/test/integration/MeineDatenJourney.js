/*global QUnit*/

/**
 * "Meine Daten" je Rolle nach Berechtigungsmatrix (KAN-27, KAN-52):
 * - Mitarbeiter und Führungskraft sehen nur ihre eigenen Daten, keine Mitarbeiterauswahl
 * - Personalabteilung ("profil.alle") kann eine andere Person wählen
 * - ohne Rolle → "Keine Berechtigung"
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/MeineDaten"
], function (opaTest) {
	"use strict";

	QUnit.module("Meine Daten (Berechtigungen je Rolle)");

	opaTest("Mitarbeiter (TEST_MA01) sieht nur seine eigenen Daten", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("profil");

		Then.onTheMeineDatenPage.iShouldSeeDataOf("Max", "00001116");
		Then.onTheMeineDatenPage.iShouldSeeAMaskedIban();
		Then.onTheMeineDatenPage.iShouldSeeTheEmployeeSelect(false);

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft (TEST_FK01) sieht nur eigene Daten, keine Daten des Teams", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("profil");

		Then.onTheMeineDatenPage.iShouldSeeDataOf("Paul", "00001112");
		Then.onTheMeineDatenPage.iShouldSeeTheEmployeeSelect(false);

		Then.iTeardownMyApp();
	});

	opaTest("Personalabteilung (TEST_HR01) kann die Daten einer anderen Person ansehen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_HR01");
		When.onTheAppPage.iNavigateTo("profil");

		Then.onTheMeineDatenPage.iShouldSeeDataOf("Hanna", "00001113");
		Then.onTheMeineDatenPage.iShouldSeeTheEmployeeSelect(true);

		When.onTheMeineDatenPage.iSelectEmployee("00001116");
		Then.onTheMeineDatenPage.iShouldSeeDataOf("Max", "00001116");
		Then.onTheMeineDatenPage.iShouldSeeTheOtherPersonHint();

		Then.iTeardownMyApp();
	});

	opaTest("Ohne Rolle (TEST_NOROLE) führt #/profil zu 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_NOROLE");
		When.onTheAppPage.iNavigateTo("profil");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
