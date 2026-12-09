/**
 * Mockserver für den Testdaten-Modus (KAN-69/KAN-100).
 *
 * Simuliert im Browser den OData-Service aus manifest.json (dataSources/mainService)
 * mit metadata.xml und den JSON-Dateien in mainService/data/.
 * Die App selbst merkt davon nichts: Sie ruft dieselben Adressen auf wie im SAP-Modus.
 *
 * Gestartet wird er von init.js (Adresse mit ?mock=true, z. B. über "npm run start-mock")
 * und von den OPA-Tests (test/integration/arrangements/Startup.js).
 * Für die Vorführung rückt init.js die Testdaten in die aktuelle Woche (Testdatenzeitraum.js), die OPA-Tests nicht.
 * Läuft komplett im Browser → funktioniert auch auf einer statischen Webseite (KAN-68).
 */
sap.ui.define([
	"sap/ui/core/util/MockServer",
	"./Testdatenzeitraum"
], function (MockServer, Testdatenzeitraum) {
	"use strict";

	var oMockServer = null;
	var mGebucht = {}; // AntragIds, die schon gebucht sind (Urlaub im Kontingent, Zeitkorrektur in der Buchung)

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

	function toMs(v) {
		var a = /\((-?\d+)\)/.exec(String(v));
		return a ? parseInt(a[1], 10) : new Date(v).getTime();
	}

	function toMin(s) {
		var a = /^(\d{1,2}):(\d{2})$/.exec(s || "");
		return a ? +a[1] * 60 + +a[2] : null;
	}

	function istMin(sKommen, sGehen, iPause) {
		var k = toMin(sKommen), g = toMin(sGehen);
		return k === null || g === null ? 0 : g - k - (iPause || 0);
	}

	/**
	 * Übernimmt genehmigte Zeitkorrekturen einmalig in die Zeitbuchung und das Gleitzeitkonto
	 * (im echten System ändert das Backend die Zeitereignisse in IT2011, die Zeitauswertung rechnet den Saldo).
	 * @param {sap.ui.core.util.MockServer} oServer Mockserver
	 * @param {boolean} bNurMerken true = nur vormerken (Startdaten sind schon verrechnet)
	 */
	function bookApprovedCorrections(oServer, bNurMerken) {
		var aKorrekturen = oServer.getEntitySetData("ZeitkorrekturSet") || [];
		var aBuchungen = oServer.getEntitySetData("ZeitbuchungSet") || [];
		var aKonten = oServer.getEntitySetData("ZeitkontoSet") || [];
		var bGeaendert = false;
		aKorrekturen.forEach(function (oKorr) {
			if (oKorr.Status !== "G" || mGebucht[oKorr.AntragId]) {
				return;
			}
			mGebucht[oKorr.AntragId] = true;
			if (bNurMerken) {
				return;
			}
			var iTag = toMs(oKorr.Datum);
			var oBuchung = aBuchungen.find(function (o) {
				return o.Pernr === oKorr.Pernr && toMs(o.Datum) === iTag;
			});
			if (!oBuchung) {
				oBuchung = { Pernr: oKorr.Pernr, Datum: oKorr.Datum, SollMin: 480, Hinweis: "" };
				aBuchungen.push(oBuchung);
			}
			oBuchung.Kommen = oKorr.KommenNeu;
			oBuchung.Gehen = oKorr.GehenNeu;
			oBuchung.PauseMin = oKorr.PauseNeuMin;
			var oKonto = aKonten.find(function (o) {
				return o.Pernr === oKorr.Pernr;
			});
			if (oKonto) {
				oKonto.GleitzeitMin += istMin(oKorr.KommenNeu, oKorr.GehenNeu, oKorr.PauseNeuMin) -
					istMin(oKorr.KommenAlt, oKorr.GehenAlt, oKorr.PauseAltMin);
			}
			bGeaendert = true;
		});
		if (bGeaendert) {
			oServer.setEntitySetData("ZeitbuchungSet", aBuchungen);
			oServer.setEntitySetData("ZeitkontoSet", aKonten);
		}
	}

	var _sAppPath = "de/hsrm/hrportal/";
	var _sJsonFilesPath = _sAppPath + "localService/mainService/data";

	return {

		/**
		 * Startet den Mockserver (mehrfacher Aufruf schadet nicht).
		 * @param {object} [oOptions] Optionen
		 * @param {number} [oOptions.delay=300] Antwortzeit in ms, damit Ladeanzeigen sichtbar werden
		 * @param {boolean} [oOptions.aktuelleWoche=false] Testdaten in die aktuelle Woche verschieben (Vorführung)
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

				// Vorführung: Testdaten so verschieben, dass sie in der aktuellen Woche enden (nicht in den OPA-Tests)
				if (mOptions.aktuelleWoche) {
					var iWochen = Testdatenzeitraum.wochen(new Date());
					var mSets = {};
					["AntragSet", "KontingentSet", "VerzeichnisSet", "ZeitbuchungSet", "ZeitkontoSet", "ZeitkorrekturSet"]
						.forEach(function (sSet) {
							mSets[sSet] = oMockServer.getEntitySetData(sSet) || [];
						});
					Testdatenzeitraum.verschiebe(mSets, iWochen);
					Object.keys(mSets).forEach(function (sSet) {
						oMockServer.setEntitySetData(sSet, mSets[sSet]);
					});
					if (iWochen) {
						// eslint-disable-next-line no-console
						console.info("[HR-Portal] Testdaten um " + iWochen + " Wochen in die aktuelle Woche verschoben" +
							" (unverschoben: ?mock=true&original=true)");
					}
				}

				// Testdaten wie im echten System: genehmigter Urlaub verringert den Resturlaub.
				// Im SAP-Modus macht das das Backend (IT2001/IT2006, KAN-66) – hier nur zum Durchspielen.
				var fnBuchen = bookApprovedVacation.bind(null, oMockServer);
				fnBuchen(true); // Testdaten enthalten genehmigten Urlaub bereits im Kontingent
				[MockServer.HTTPMETHOD.MERGE, MockServer.HTTPMETHOD.PUT, MockServer.HTTPMETHOD.PATCH].forEach(function (sMethod) {
					oMockServer.attachAfter(sMethod, function () { fnBuchen(false); }, "AntragSet");
				});
				oMockServer.attachBefore(MockServer.HTTPMETHOD.GET, function () { fnBuchen(false); }, "KontingentSet");

				// Genehmigte Zeitkorrekturen ändern Buchung und Gleitzeitkonto (KAN-76)
				var fnKorrekturen = bookApprovedCorrections.bind(null, oMockServer);
				fnKorrekturen(true); // genehmigte Korrekturen in den Testdaten sind schon gebucht
				[MockServer.HTTPMETHOD.MERGE, MockServer.HTTPMETHOD.PUT, MockServer.HTTPMETHOD.PATCH].forEach(function (sMethod) {
					oMockServer.attachAfter(sMethod, function () { fnKorrekturen(false); }, "ZeitkorrekturSet");
				});
				["ZeitbuchungSet", "ZeitkontoSet"].forEach(function (sSet) {
					oMockServer.attachBefore(MockServer.HTTPMETHOD.GET, function () { fnKorrekturen(false); }, sSet);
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
