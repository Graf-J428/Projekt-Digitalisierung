sap.ui.define([
	"sap/ui/test/Opa5",
	"./arrangements/Startup",
	"./NavigationJourney",
	"./MeineDatenJourney",
	"./AbwesenheitenJourney",
	"./GenehmigungenJourney",
	"./UrlaubsplanJourney",
	"./MitarbeiterverzeichnisJourney",
	"./ZeiterfassungJourney",
	"./LeistungsbeurteilungenJourney"
], function (Opa5, Startup) {
	"use strict";

	Opa5.extendConfig({
		arrangements: new Startup(),
		viewNamespace: "de.hsrm.hrportal.view.",
		autoWait: true
	});
});
