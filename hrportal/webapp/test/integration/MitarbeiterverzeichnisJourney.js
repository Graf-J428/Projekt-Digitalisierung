/*global QUnit*/

/**
 * Mitarbeiterverzeichnis (KAN-74): Suche, Filter, Kontaktdaten, Datenschutz.
 * Testdaten: VerzeichnisSet.json (8 fiktive Personen, wird von keinem Test verändert).
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/Mitarbeiterverzeichnis"
], function (opaTest) {
	"use strict";

	QUnit.module("Mitarbeiterverzeichnis");

	opaTest("Mitarbeiter (TEST_MA01) sieht das Verzeichnis ohne private Daten", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("mitarbeiterverzeichnis");

		Then.onTheVerzeichnisPage.iShouldSeeAtLeast(["Erika Beispiel", "Hanna Test", "Lukas Hoffmann"]);
		Then.onTheVerzeichnisPage.iShouldSeeNoPrivateData();

		Then.iTeardownMyApp();
	});

	opaTest("Suche nach Name zeigt die Person mit dienstlicher E-Mail", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("mitarbeiterverzeichnis");
		When.onTheVerzeichnisPage.iSearchFor("Probe");

		Then.onTheVerzeichnisPage.iShouldSeeExactly(["Paul Probe"]);
		Then.onTheVerzeichnisPage.iShouldSeeTheEmail("paul.probe@example.org");

		Then.iTeardownMyApp();
	});

	opaTest("Filter nach Organisationseinheit und Status", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("mitarbeiterverzeichnis");

		When.onTheVerzeichnisPage.iFilterByOrg("Personalabteilung");
		Then.onTheVerzeichnisPage.iShouldSeeExactly(["Anna Becker", "Hanna Test", "Jonas Wolf"]);

		When.onTheVerzeichnisPage.iFilterByStatus("H");
		Then.onTheVerzeichnisPage.iShouldSeeExactly(["Jonas Wolf"]);

		When.onTheVerzeichnisPage.iFilterByOrg("");
		When.onTheVerzeichnisPage.iFilterByStatus("X");
		Then.onTheVerzeichnisPage.iShouldSeeExactly(["Lukas Hoffmann"]);

		Then.iTeardownMyApp();
	});

	opaTest("Ohne Rolle (TEST_NOROLE) → 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_NOROLE");
		When.onTheAppPage.iNavigateTo("mitarbeiterverzeichnis");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
