/*global QUnit*/

/**
 * Leistungsbeurteilungen (KAN-108) je Rolle nach Berechtigungsmatrix: eigene Selbsteinschätzung (Entwurf, Abgabe),
 * frühere Beurteilung als PDF, Führungskraft sieht das Team und Personalabteilung alle – nur lesen, fremde Entwürfe verborgen.
 * Testdaten: BeurteilungSet/BeurteilungPunktSet.json. Diese Journey verändert nur:
 * - Max Mustermann (00001116) 2026: Entwurf – ein weiteres Ziel bewertet (bleibt Entwurf, 1 Punkt offen)
 * - Paul Probe (00001112) 2026: eigene Selbsteinschätzung wird abgegeben
 * Erika Beispiel (00001117, abgegeben) und Hanna Test (00001113) bleiben unverändert.
 */
sap.ui.define([
	"sap/ui/test/opaQunit",
	"./pages/App",
	"./pages/Login",
	"./pages/Leistungsbeurteilungen"
], function (opaTest) {
	"use strict";

	QUnit.module("Leistungsbeurteilungen");

	opaTest("Mitarbeiter (TEST_MA01) sieht seine Beurteilung 2026 wie im Entwurf", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");

		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001116");
		Then.onTheLeistungPage.iShouldSeeTheOpenCount(2, 6);
		Then.onTheLeistungPage.iShouldSeeTheRating("Weiterbildung SAP SD Grundlagen abschließen", 4);
		Then.onTheLeistungPage.iShouldSeeTheMeeting("Termin noch nicht vereinbart");
		Then.onTheLeistungPage.iShouldBeAbleToEdit();
		Then.onTheLeistungPage.iShouldNotSeeThePersonSelect();

		Then.iTeardownMyApp();
	});

	opaTest("Entwurf speichern – abgeben erst, wenn alle Punkte bewertet sind", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");
		When.onTheLeistungPage.iRate("Angebote vollständig digital im CRM bearbeiten", 3);
		When.onTheLeistungPage.iSaveTheDraft();

		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001116");
		Then.onTheLeistungPage.iShouldSeeTheRating("Angebote vollständig digital im CRM bearbeiten", 3);
		Then.onTheLeistungPage.iShouldSeeTheOpenCount(1, 6);

		When.onTheLeistungPage.iSubmit();
		Then.onTheLeistungPage.iShouldSeeTheSubmitError();
		Then.onTheLeistungPage.iShouldBeAbleToEdit();

		Then.iTeardownMyApp();
	});

	opaTest("Frühere Beurteilung als PDF herunterladen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA01");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");
		When.onTheLeistungPage.iCatchTheDownload();
		When.onTheLeistungPage.iDownloadThePdfOf("2025");

		Then.onTheLeistungPage.iShouldHaveDownloadedAPdf("Leistungsbeurteilung_2025_00001116.pdf");

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft (TEST_FK01) gibt die eigene Selbsteinschätzung ab", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");
		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001112");

		When.onTheLeistungPage.iRate("Zwei Mitarbeitende zu Key-Account-Managern entwickeln", 2);
		When.onTheLeistungPage.iRate("Kundenorientierung", 3);
		When.onTheLeistungPage.iEnterTheReview("Vertriebsziel fast erreicht; die Entwicklung im Team braucht mehr Zeit.");
		When.onTheLeistungPage.iSubmit();
		When.onTheLeistungPage.iConfirmTheSubmission();

		Then.onTheLeistungPage.iShouldSeeItSubmitted();
		Then.onTheLeistungPage.iShouldSeeTheReadOnlyView();
		Then.onTheLeistungPage.iShouldSeeTheRating("Kundenorientierung", 3);

		Then.iTeardownMyApp();
	});

	opaTest("Führungskraft sieht das Team nur lesend – Entwürfe verborgen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_FK01");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");
		Then.onTheLeistungPage.iShouldNotFindThePerson("00001113");

		When.onTheLeistungPage.iSelectThePerson("00001116");
		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001116");
		Then.onTheLeistungPage.iShouldSeeTheOtherPersonInfo();
		Then.onTheLeistungPage.iShouldNotSeeTheSelfAssessment();
		Then.onTheLeistungPage.iShouldSeeTheReadOnlyView();

		When.onTheLeistungPage.iSelectThePerson("00001117");
		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001117");
		Then.onTheLeistungPage.iShouldSeeTheRating("Angebotsvorlagen vereinheitlichen", 4);
		Then.onTheLeistungPage.iShouldSeeTheReview("Die Umstellung der Angebotsvorlagen");
		Then.onTheLeistungPage.iShouldSeeTheReadOnlyView();

		Then.iTeardownMyApp();
	});

	opaTest("Mitarbeiterin (TEST_MA02) sieht abgegebene Beurteilung und Gesprächstermin", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_MA02");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");

		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001117");
		Then.onTheLeistungPage.iShouldSeeItSubmitted();
		Then.onTheLeistungPage.iShouldSeeTheReadOnlyView();
		Then.onTheLeistungPage.iShouldSeeTheMeeting("Termin: 20.01.2027, 10:00 · Raum 2.14");
		Then.onTheLeistungPage.iShouldNotSeeThePersonSelect();

		Then.iTeardownMyApp();
	});

	opaTest("Personalabteilung (TEST_HR01) sieht alle nur lesend, fremde Entwürfe verborgen", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_HR01");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");
		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001113");
		Then.onTheLeistungPage.iShouldBeAbleToEdit();

		When.onTheLeistungPage.iSelectThePerson("00001116");
		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001116");
		Then.onTheLeistungPage.iShouldNotSeeTheSelfAssessment();
		Then.onTheLeistungPage.iShouldSeeTheReadOnlyView();

		When.onTheLeistungPage.iSelectThePerson("00001117");
		Then.onTheLeistungPage.iShouldSeeTheAssessmentOf("2026", "00001117");
		Then.onTheLeistungPage.iShouldSeeTheReview("Die Umstellung der Angebotsvorlagen");
		Then.onTheLeistungPage.iShouldSeeTheReadOnlyView();

		Then.iTeardownMyApp();
	});

	opaTest("Ohne Rolle (TEST_NOROLE) → 'Keine Berechtigung'", function (Given, When, Then) {
		Given.iStartMyApp();
		When.onTheLoginPage.iLogInAs("TEST_NOROLE");
		When.onTheAppPage.iNavigateTo("leistungsbeurteilungen");

		Then.onTheAppPage.iShouldSeeTheNotAuthorizedPage();

		Then.iTeardownMyApp();
	});
});
