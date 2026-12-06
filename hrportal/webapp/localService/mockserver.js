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
	var mGebucht = {}; // AntragIds, deren Urlaub schon im Kontingent abgezogen ist

	/**
	 * Zieht genehmigten Urlaub einmalig vom Kontingent des Jahres ab.
	 * @param {sap.ui.core.util.MockServer} oServer Mockserver
	 * @param {boolean} bNurMerken true = nur vormerken (Startdaten sind schon verrechnet)
	 */
	function bookApprovedVacation(oServer, bNurMerken) {
		var aAntraege = oServer.getEntitySetData("AntragSet") || [];
		var aKontingente = oServer.getEntitySetData("KontingentSet") || [];
		var bGeaendert = false;
		aAntraege.forEach(function (oAntrag) {
			if (oAntrag.Status !== "G" || oAntrag.Art !== "URLAUB" || mGebucht[oAntrag.AntragId]) {
				return;
			}
			mGebucht[oAntrag.AntragId] = true;
			if (bNurMerken) {
				return;
			}
			var aMs = /\((-?\d+)\)/.exec(String(oAntrag.Begda));
			var sJahr = String(new Date(aMs ? parseInt(aMs[1], 10) : oAntrag.Begda).getUTCFullYear());
			var oKontingent = aKontingente.find(function (o) {
				return o.Pernr === oAntrag.Pernr && o.Jahr === sJahr;
			});
			if (oKontingent) {
				var fTage = parseFloat(oAntrag.Tage) || 0;
				oKontingent.Genommen = ((parseFloat(oKontingent.Genommen) || 0) + fTage).toFixed(1);
				oKontingent.Rest = ((parseFloat(oKontingent.Rest) || 0) - fTage).toFixed(1);
				bGeaendert = true;
			}
		});
		if (bGeaendert) {
			oServer.setEntitySetData("KontingentSet", aKontingente);
		}
	}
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

				// Testdaten wie im echten System: genehmigter Urlaub verringert den Resturlaub.
				// Im SAP-Modus macht das das Backend (IT2001/IT2006, KAN-66) – hier nur zum Durchspielen.
				var fnBuchen = bookApprovedVacation.bind(null, oMockServer);
				fnBuchen(true); // Testdaten enthalten genehmigten Urlaub bereits im Kontingent
				[MockServer.HTTPMETHOD.MERGE, MockServer.HTTPMETHOD.PUT, MockServer.HTTPMETHOD.PATCH].forEach(function (sMethod) {
					oMockServer.attachAfter(sMethod, function () { fnBuchen(false); }, "AntragSet");
				});
				oMockServer.attachBefore(MockServer.HTTPMETHOD.GET, function () { fnBuchen(false); }, "KontingentSet");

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
