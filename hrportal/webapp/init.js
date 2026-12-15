/**
 * Startdatei der App (wird in index.html über data-sap-ui-on-init geladen).
 *
 * Entscheidet, woher die Daten kommen (KAN-100):
 * - Adresse mit ?mock=true  → Testdaten-Modus: erst den Mockserver starten (localService/mockserver.js),
 *                             Testdaten in die aktuelle Woche verschoben (&original=true: unverschoben)
 * - sonst                   → SAP-Modus: Daten kommen über den Proxy aus SAP (ui5.yaml)
 * Danach wird die App gestartet (sap/ui/core/ComponentSupport liest das <div data-sap-ui-component>).
 *
 * Bequem über npm: "npm run start-mock" (Testdaten) bzw. "npm run start-noflp" (SAP).
 */
sap.ui.define([], function () {
	"use strict";

	var oParams = new URLSearchParams(window.location.search);
	var bMock = oParams.get("mock") === "true";

	function startApp() {
		sap.ui.require(["sap/ui/core/ComponentSupport"]);
	}

	if (!bMock) {
		startApp();
		return;
	}

	sap.ui.require(["de/hsrm/hrportal/localService/mockserver"], function (mockserver) {
		mockserver.init({ aktuelleWoche: oParams.get("original") !== "true" }).then(startApp, function (oError) {
			// eslint-disable-next-line no-console
			console.error("[HR-Portal] Mockserver konnte nicht gestartet werden – App startet ohne Testdaten.", oError);
			startApp();
		});
	}, function (oError) {
		// z. B. im Build (dist/), dort ist localService/ nicht enthalten
		// eslint-disable-next-line no-console
		console.error("[HR-Portal] Mockserver nicht gefunden – App startet ohne Testdaten.", oError);
		startApp();
	});
});
