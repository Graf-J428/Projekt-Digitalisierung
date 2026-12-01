/* global QUnit */
// Startdatei der Integrationstests: wartet, bis UI5 geladen ist, lädt dann alle Journeys aus AllJourneys.js.
QUnit.config.autostart = false;

sap.ui.require(["sap/ui/core/Core"], function (Core) {
	"use strict";
	Core.ready().then(function () {
		sap.ui.require(["de/hsrm/hrportal/test/integration/AllJourneys"], function () {
			QUnit.start();
		});
	});
});
