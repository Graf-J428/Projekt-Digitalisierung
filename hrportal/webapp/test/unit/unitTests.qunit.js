/* global QUnit */
// Startdatei der Unit-Tests: wartet, bis UI5 geladen ist, lädt dann alle Tests aus AllTests.js.
QUnit.config.autostart = false;

sap.ui.require(["sap/ui/core/Core"], function (Core) {
	"use strict";
	Core.ready().then(function () {
		sap.ui.require(["de/hsrm/hrportal/test/unit/AllTests"], function () {
			QUnit.start();
		});
	});
});
