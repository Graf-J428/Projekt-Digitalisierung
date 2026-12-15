/**
 * Datenzugriff für die Leistungsbeurteilungen (KAN-108): BeurteilungSet, BeurteilungPunktSet.
 *
 * Sicherheit (Backend): Der Service liefert Mitarbeitenden nur die eigenen Beurteilungen, Führungskräften zusätzlich
 * die der direkt Unterstellten – Selbsteinschätzung (BeurteilungPunkt.Einschaetzung) und Rückblick erst nach der
 * Abgabe –, der Personalabteilung alle (nur lesen, ebenfalls ohne fremde Entwürfe). Schreiben nur die eigene
 * Beurteilung im Status "S" vor der Abgabe. Das Frontend blendet zusätzlich aus (model/Leistung.js), ersetzt diese
 * Prüfung aber nicht.
 */
sap.ui.define([
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"de/hsrm/hrportal/model/Leistung"
], function (Filter, FilterOperator, Leistung) {
	"use strict";

	function call(oModel, sMethod, sPath, vData, mParameters) {
		return oModel.metadataLoaded(true).then(function () {
			return new Promise(function (fnResolve, fnReject) {
				var mOptions = Object.assign({}, mParameters, { success: fnResolve, error: fnReject });
				if (sMethod === "read") {
					oModel.read(sPath, mOptions);
				} else {
					oModel[sMethod](sPath, vData, mOptions);
				}
			});
		});
	}

	return {

		/**
		 * Beurteilungen einer Person, neueste zuerst.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sPernr Personalnummer
		 * @returns {Promise<Array<object>>} Beurteilungen
		 */
		getBeurteilungen: function (oModel, sPernr) {
			return call(oModel, "read", "/BeurteilungSet", null, {
				filters: [new Filter("Pernr", FilterOperator.EQ, sPernr)],
				urlParameters: { $orderby: "Jahr desc" }
			}).then(function (oResult) {
				return oResult.results || [];
			});
		},

		/**
		 * Punkte (Ziele und Kompetenzen) einer Beurteilung, in Reihenfolge.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sBeurteilungId Beurteilung
		 * @returns {Promise<Array<object>>} Punkte
		 */
		getPunkte: function (oModel, sBeurteilungId) {
			return call(oModel, "read", "/BeurteilungPunktSet", null, {
				filters: [new Filter("BeurteilungId", FilterOperator.EQ, sBeurteilungId)],
				urlParameters: { $orderby: "PunktNr" }
			}).then(function (oResult) {
				return oResult.results || [];
			});
		},

		/**
		 * Personen, deren Beurteilungen die angemeldete Person außer der eigenen lesen darf:
		 * Führungskraft ("leistung.team") die direkt Unterstellten, Personalabteilung ("leistung.alle") alle.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sOwnPernr eigene Personalnummer
		 * @param {boolean} bAlle Berechtigung "leistung.alle"
		 * @returns {Promise<Array<{Pernr: string, Name: string}>>} nach Name sortiert, ohne die eigene Person
		 */
		getPersonen: function (oModel, sOwnPernr, bAlle) {
			var mParameters = { urlParameters: { $select: "Pernr,Ename" } };
			if (!bAlle) {
				mParameters.filters = [new Filter("FuehrungskraftPernr", FilterOperator.EQ, sOwnPernr)];
			}
			return call(oModel, "read", "/BeurteilungSet", null, mParameters).then(function (oResult) {
				var mGesehen = {};
				return (oResult.results || []).filter(function (o) {
					if (o.Pernr === sOwnPernr || mGesehen[o.Pernr]) {
						return false;
					}
					mGesehen[o.Pernr] = true;
					return true;
				}).map(function (o) {
					return { Pernr: o.Pernr, Name: o.Ename };
				}).sort(function (a, b) {
					return a.Name.localeCompare(b.Name, "de");
				});
			});
		},

		/**
		 * Eigene Selbsteinschätzung speichern – als Entwurf oder mit Abgabe (dann Schritt "Gespräch").
		 * Erst die Punkte, zuletzt die Beurteilung, damit der Status erst nach den Einschätzungen wechselt.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sBeurteilungId Beurteilung
		 * @param {Array<{PunktId: string, Einschaetzung: number}>} aPunkte Einschätzungen
		 * @param {string} sRueckblick Rückblick
		 * @param {boolean} bAbgeben abgeben (nicht mehr änderbar)
		 * @returns {Promise} erfüllt nach dem Speichern
		 */
		speichern: function (oModel, sBeurteilungId, aPunkte, sRueckblick, bAbgeben) {
			return oModel.metadataLoaded(true).then(function () {
				return Promise.all((aPunkte || []).map(function (o) {
					return call(oModel, "update", oModel.createKey("/BeurteilungPunktSet", { PunktId: o.PunktId }), {
						Einschaetzung: Number(o.Einschaetzung) || 0
					});
				}));
			}).then(function () {
				var oDaten = { Rueckblick: String(sRueckblick || "") };
				if (bAbgeben) {
					oDaten.Abgegeben = true;
					oDaten.AbgegebenAm = new Date();
					oDaten.Status = Leistung.STATUS.GESPRAECH;
				}
				return call(oModel, "update", oModel.createKey("/BeurteilungSet", { BeurteilungId: sBeurteilungId }), oDaten);
			});
		}
	};
});
