/*global QUnit*/

/**
 * Urlaubsplan / Teamkalender (KAN-75) je Rolle nach Berechtigungsmatrix (KAN-27, KAN-52).
 * Testdaten (AntragSet.json): Max Mustermann Urlaub 29.–30.12.2026 genehmigt (Bemerkung "Kurzurlaub mit Freunden"),
 * Erika Beispiel Urlaub 28.–31.12.2026 → Engpass am 29./30.12.
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/Urlaubsplan"
], function (opaTest) {
	"use strict";

	QUnit.module("Urlaubsplan und Teamkalender");

	opaTest("Mitarbeiter (TEST_MA01) sieht nur die eigene Zeile, Monats- und Wochenansicht", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("urlaubsplan");
		When.onTheUrlaubsplanPage.iShowMonth(2026, 12);

		Then.onTheUrlaubsplanPage.iShouldSeeExactlyTheRows(["Max Mustermann (Sie)"]);
		Then.onTheUrlaubsplanPage.iShouldSeeTheEngpassHint(false);
		Then.onTheUrlaubsplanPage.iShouldBeAbleToSwitchMonthAndWeek();

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft (TEST_FK01) sieht ihr Team, Engpass und keine privaten Details", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("urlaubsplan");
		When.onTheUrlaubsplanPage.iShowMonth(2026, 12);

		Then.onTheUrlaubsplanPage.iShouldSeeRowsFor(["Paul Probe (Sie)", "Erika Beispiel", "Max Mustermann"]);
		Then.onTheUrlaubsplanPage.iShouldSeeTheEngpassHint(true);
		Then.onTheUrlaubsplanPage.iShouldSeeNoPrivateDetailsFor("Max Mustermann", "Kurzurlaub mit Freunden");

		Then.iTeardownMyApp();
	});

	opaTest("Klick auf einen eigenen Eintrag zeigt die Details mit Bemerkung", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("urlaubsplan");
		When.onTheUrlaubsplanPage.iShowMonth(2026, 12);
		When.onTheUrlaubsplanPage.iOpenTheEntry("Max Mustermann (Sie)", 2026, 12, 29);

		Then.onTheUrlaubsplanPage.iShouldSeeDetails("29.12. – 30.12.2026", "Genehmigt");
		Then.onTheUrlaubsplanPage.iShouldSeeTheRemark(true, "Kurzurlaub mit Freunden");

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft sieht Details eines Team-Eintrags, aber keine Bemerkung", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("urlaubsplan");
		When.onTheUrlaubsplanPage.iShowMonth(2026, 12);
		When.onTheUrlaubsplanPage.iOpenTheEntry("Max Mustermann", 2026, 12, 29);

		Then.onTheUrlaubsplanPage.iShouldSeeDetails("29.12. – 30.12.2026", "Genehmigt");
		Then.onTheUrlaubsplanPage.iShouldSeeTheRemark(false);

		Then.iTeardownMyApp();
	});

	opaTest("Auch ein beantragter (noch nicht genehmigter) Eintrag zeigt seine Details", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("urlaubsplan");
		When.onTheUrlaubsplanPage.iShowMonth(2027, 1);
		When.onTheUrlaubsplanPage.iOpenTheEntry("Paul Probe (Sie)", 2027, 1, 4);

		Then.onTheUrlaubsplanPage.iShouldSeeDetails("04.01. – 08.01.2027", "In Prüfung");
		Then.onTheUrlaubsplanPage.iShouldSeeTheRemark(true, "Winterurlaub");

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft öffnet den Teamkalender über #/team/kalender", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("team/kalender");

		Then.onTheUrlaubsplanPage.iShouldSeeRowsFor(["Paul Probe (Sie)", "Erika Beispiel", "Max Mustermann"]);

		Then.iTeardownMyApp();
	});

	opaTest("Personalabteilung (TEST_HR01) sieht alle, auch die Führungskraft", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_HR01");
		When.onTheAppPage.iNavigateTo("urlaubsplan");

		Then.onTheUrlaubsplanPage.iShouldSeeRowsFor(["Hanna Test (Sie)", "Paul Probe", "Max Mustermann"]);

		Then.iTeardownMyApp();
	});

	opaTest("Mitarbeiter (TEST_MA01) → #/team/kalender führt zu 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("team/kalender");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
