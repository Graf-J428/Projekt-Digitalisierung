/**
 * Datenzugriff für "Meine Daten" (KAN-103/KAN-104).
 * Die Seite fragt Daten nur hier ab und weiß nicht, woher sie kommen.
 *
 * Liest über das OData-Modell der App (manifest.json → dataSources/mainService, Entität StammdatenSet).
 * - Testdaten-Modus (npm run start-mock): Antworten kommen vom Mockserver (localService/)
 * - SAP-Modus (npm run start-noflp): Antworten kommen aus SAP HCM (KAN-62/KAN-64)
 *
 * Sicherheit: Welche Personalnummer jemand lesen darf, entscheidet am Ende das Backend
 * (KAN-102). Das Frontend fragt fremde Personalnummern nur mit der Berechtigung
 * "profil.alle" an, ersetzt diese Prüfung aber nicht.
 */
sap.ui.define([], function () {
	"use strict";

	/**
	 * OData-Lesezugriff als Promise.
	 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
	 * @param {string} sPath Pfad, z. B. "/StammdatenSet('00001116')"
	 * @param {object} [mUrlParameters] z. B. { $select: "Pernr,Vorna" }
	 * @returns {Promise<object>} Antwort des Service
	 */
	function read(oModel, sPath, mUrlParameters) {
		return new Promise(function (fnResolve, fnReject) {
			oModel.read(sPath, {
				urlParameters: mUrlParameters,
				success: fnResolve,
				error: fnReject
			});
		});
	}

	var StammdatenService = {

		/**
		 * Stammdaten einer Person: { Pernr, Org, Person, Anschrift, Bank }.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell der App (Component.getModel())
		 * @param {string} sPernr Personalnummer (8-stellig, z. B. "00001116")
		 * @returns {Promise<object>} wird mit Fehler beendet, wenn es die Person nicht gibt
		 */
		getStammdaten: function (oModel, sPernr) {
			return oModel.metadataLoaded(true).then(function () {
				var sPath = oModel.createKey("/StammdatenSet", { Pernr: sPernr });
				return read(oModel, sPath);
			}).then(StammdatenService.toViewData);
		},

		/**
		 * Liste aller Mitarbeitenden für die Auswahl der Personalabteilung (nur mit "profil.alle").
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell der App
		 * @returns {Promise<Array<{Pernr: string, Name: string}>>} nach Nachname sortiert
		 */
		getMitarbeiterListe: function (oModel) {
			return oModel.metadataLoaded(true).then(function () {
				return read(oModel, "/StammdatenSet", {
					$select: "Pernr,Vorna,Nachn",
					$orderby: "Nachn"
				});
			}).then(function (oResult) {
				return (oResult.results || []).map(function (o) {
					return { Pernr: o.Pernr, Name: o.Vorna + " " + o.Nachn };
				});
			});
		},

		/**
		 * Wandelt einen Satz der Entität "Stammdaten" (flach, wie aus SAP) in die Struktur der Seite um.
		 * So bleibt die View gleich, auch wenn sich der Service ändert – angepasst wird nur diese Funktion.
		 * @param {object} o Satz aus StammdatenSet
		 * @returns {object} { Pernr, Org, Person, Anschrift, Bank }
		 */
		toViewData: function (o) {
			return {
				Pernr: o.Pernr,
				Org: {
					Plstx: o.Plstx,
					Orgtx: o.Orgtx,
					Eintt: o.Eintt,
					Fuehrungskraft: o.Fuehrungskraft,
					FuehrungskraftPernr: o.FuehrungskraftPernr
				},
				Person: {
					Anred: o.Anred,
					Vorna: o.Vorna,
					Nachn: o.Nachn,
					Gbdat: o.Gbdat,
					Gbort: o.Gbort,
					Natio: o.Natio,
					Famst: o.Famst
				},
				Anschrift: {
					Stras: o.Stras,
					Hsnmr: o.Hsnmr,
					Pstlz: o.Pstlz,
					Ort01: o.Ort01,
					Land1: o.Land1,
					Begda: o.AdrBegda
				},
				Bank: {
					Emftx: o.Emftx,
					Iban: o.Iban,
					Banka: o.Banka,
					Zweck: o.Zweck,
					Begda: o.BankBegda
				}
			};
		}
	};

	return StammdatenService;
});
