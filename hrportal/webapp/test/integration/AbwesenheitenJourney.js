/*global QUnit*/

/**
 * Abwesenheiten (KAN-72) je Rolle nach Berechtigungsmatrix (KAN-27, KAN-52).
 * Testdaten: localService/mainService/data/AntragSet.json und KontingentSet.json.
 * Hinweis: Der Mockserver behält Änderungen während des ganzen Testlaufs – daher prüfen die Tests
 * einzelne Anträge (über das Startdatum) und keine Anzahl.
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/Abwesenheiten"
], function (opaTest) {
	"use strict";

	QUnit.module("Abwesenheiten (Antrag, Resturlaub, Berechtigungen)");

	opaTest("Mitarbeiter (TEST_MA01) sieht eigene Anträge und das Formular, keine Personenauswahl", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");

		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2026-12-22", "B");
		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2026-11-02", "G");
		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2026-10-16", "A");
		Then.onTheAbwesenheitenPage.iShouldSeeTheForm(true);
		Then.onTheAbwesenheitenPage.iShouldSeeTheEmployeeSelect(false);

		Then.iTeardownMyApp();
	});

	opaTest("Mitarbeiter stellt einen gültigen Urlaubsantrag", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");
		When.onTheAbwesenheitenPage.iEnterPeriod("01.02.2027", "05.02.2027");
		When.onTheAbwesenheitenPage.iSubmitTheRequest();

		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2027-02-01", "B");

		Then.iTeardownMyApp();
	});

	opaTest("Antrag über dem Resturlaub wird abgelehnt", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");
		// ca. 60 Arbeitstage, Kontingent 2027: 30 Tage
		When.onTheAbwesenheitenPage.iEnterPeriod("01.04.2027", "30.06.2027");
		When.onTheAbwesenheitenPage.iSubmitTheRequest();

		Then.onTheAbwesenheitenPage.iShouldSeeAnErrorOnBis();

		Then.iTeardownMyApp();
	});

	opaTest("Mitarbeiter zieht einen offenen Antrag zurück", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");
		When.onTheAbwesenheitenPage.iShowTheRequestStartingOn("2026-12-22");
		When.onTheAbwesenheitenPage.iWithdrawAndConfirm();

		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2026-12-22", "Z");

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft (TEST_FK01) sieht nur eigene Anträge", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");

		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2027-01-04", "B");
		Then.onTheAbwesenheitenPage.iShouldSeeTheEmployeeSelect(false);

		Then.iTeardownMyApp();
	});

	opaTest("Personalabteilung (TEST_HR01) sieht Anträge einer anderen Person, ohne sie zu ändern", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_HR01");
		When.onTheAppPage.iNavigateTo("abwesenheiten");
		Then.onTheAbwesenheitenPage.iShouldSeeTheEmployeeSelect(true);

		When.onTheAbwesenheitenPage.iSelectEmployee("00001116");
		Then.onTheAbwesenheitenPage.iShouldSeeARequest("2026-11-02", "G");
		Then.onTheAbwesenheitenPage.iShouldSeeTheForm(false);

		Then.iTeardownMyApp();
	});

	opaTest("Ohne Rolle (TEST_NOROLE) führt #/abwesenheiten zu 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_NOROLE");
		When.onTheAppPage.iNavigateTo("abwesenheiten");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
