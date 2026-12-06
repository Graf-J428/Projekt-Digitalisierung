/**
 * Mockserver für den Testdaten-Modus (KAN-69/KAN-100).
 *
 * Simuliert im Browser den OData-Service aus manifest.json (dataSources/mainService)
 * mit metadata.xml und den JSON-Dateien in mainService/data/.
 * Die App selbst merkt davon nichts: Sie ruft dieselben Adressen auf wie im SAP-Modus.
 *
 * Gestartet wird er von init.js (Adresse mit ?mock=true, z. B. über "npm run start-mock")
 * und von den OPA-Tests (test/integration/arrangements/Startup.js).
 * Läuft komplett im Browser → funktioniert auch auf einer statischen Webseite (KAN-68).
 */
sap.ui.define([
	"sap/ui/core/util/MockServer"
], function (MockServer) {
	"use strict";

	var oMockServer = null;
	var _sAppPath = "de/hsrm/hrportal/";
	var _sJsonFilesPath = _sAppPath + "localService/mainService/data";

	return {

		/**
		 * Startet den Mockserver (mehrfacher Aufruf schadet nicht).
		 * @param {object} [oOptions] Optionen
		 * @param {number} [oOptions.delay=300] Antwortzeit in ms, damit Ladeanzeigen sichtbar werden
		 * @returns {Promise} erfüllt, sobald der Mockserver Anfragen beantwortet
		 */
		init: function (oOptions) {
			var mOptions = oOptions || {};
			if (oMockServer) {
				return Promise.resolve();
			}

			var sManifestUrl = sap.ui.require.toUrl(_sAppPath + "manifest.json");
			return fetch(sManifestUrl).then(function (oResponse) {
				return oResponse.json();
			}).then(function (oManifest) {
				var oDataSource = oManifest["sap.app"].dataSources.mainService;
				var sMetadataUrl = sap.ui.require.toUrl(_sAppPath + oDataSource.settings.localUri);
				// Adresse des Service muss mit "/" enden, sonst erkennt der Mockserver die Anfragen nicht
				var sServiceUrl = /\/$/.test(oDataSource.uri) ? oDataSource.uri : oDataSource.uri + "/";

				oMockServer = new MockServer({ rootUri: sServiceUrl });

				MockServer.config({
					autoRespond: true,
					autoRespondAfter: mOptions.delay === undefined ? 300 : mOptions.delay
				});

				oMockServer.simulate(sMetadataUrl, {
					sMockdataBaseUrl: sap.ui.require.toUrl(_sJsonFilesPath),
					// Nur echte Testdaten, keine erfundenen Zufallswerte
					bGenerateMissingMockData: false
				});

				oMockServer.start();
				// Hinweis in der Browser-Konsole, damit niemand Testdaten für SAP-Daten hält
				// eslint-disable-next-line no-console
				console.info("[HR-Portal] Testdaten-Modus: Mockserver simuliert " + sServiceUrl);
			});
		},

		/**
		 * Beendet den Mockserver (z. B. am Ende eines Tests).
		 */
		destroy: function () {
			if (oMockServer) {
				oMockServer.destroy();
				oMockServer = null;
			}
		}
	};
});
