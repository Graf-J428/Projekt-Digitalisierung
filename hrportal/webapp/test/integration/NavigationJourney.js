/*global QUnit*/

sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login"
], function (opaTest) {
	"use strict";

	QUnit.module("Navigation Journey");

	opaTest("Ohne Anmeldung startet die App auf der Login-Seite", function (Given, When, Then) {
		// Arrangements
		Given.iStartMyApp();

		// Assertions
		Then.onTheAppPage.iShouldSeeTheApp();
		Then.onTheLoginPage.iShouldSeeTheLoginPage();

		// Cleanup
		Then.iTeardownMyApp();
	});

	opaTest("Ohne Anmeldung führt #/home zurück zur Login-Seite (Route Guard, KAN-49)", function (Given, When, Then) {
		Given.iStartMyApp({ hash: "home" });

		Then.onTheLoginPage.iShouldSeeTheLoginPage();

		Then.iTeardownMyApp();
	});
});
