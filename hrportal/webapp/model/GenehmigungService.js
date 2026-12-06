/**
 * Datenzugriff für "Genehmigungen" (KAN-73) über den OData-Service (AntragSet).
 *
 * Sicherheit (Backend, KAN-66): Der Service darf einer Führungskraft nur Anträge ihrer direkt
 * Unterstellten liefern und ändern lassen, nie eigene; der Personalabteilung alle außer eigenen.
 * Die Filter hier sind nur für die Anzeige.
 */
sap.ui.define([
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Filter, FilterOperator, Abwesenheit) {
	"use strict";

	function call(oModel, fnRequest) {
		return oModel.metadataLoaded(true).then(function () {
			return new Promise(fnRequest);
		});
	}

	return {

		/**
		 * Offene Anträge zur Entscheidung, älteste zuerst.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sOwnPernr eigene Personalnummer (Genehmiger)
		 * @param {boolean} bAlle Berechtigung "genehmigungen.alle" (Personalabteilung)
		 * @returns {Promise<Array<object>>} Anträge
		 */
		getOffeneAntraege: function (oModel, sOwnPernr, bAlle) {
			var aFilters = [new Filter("Status", FilterOperator.EQ, Abwesenheit.STATUS.BEANTRAGT)];
			if (!bAlle) {
				aFilters.push(new Filter("GenehmigerPernr", FilterOperator.EQ, sOwnPernr));
			}
			return call(oModel, function (fnResolve, fnReject) {
				oModel.read("/AntragSet", {
					filters: [new Filter({ filters: aFilters, and: true })],
					urlParameters: { $orderby: "EingereichtAm asc" },
					success: function (oResult) {
						fnResolve(oResult.results || []);
					},
					error: fnReject
				});
			});
		},

		/**
		 * Antrag genehmigen oder ablehnen.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sAntragId Antragsnummer
		 * @param {boolean} bGenehmigen true = genehmigen, false = ablehnen
		 * @param {string} sKommentar Kommentar (bei Ablehnung Pflicht)
		 * @returns {Promise} erfüllt nach dem Speichern
		 */
		entscheiden: function (oModel, sAntragId, bGenehmigen, sKommentar) {
			return call(oModel, function (fnResolve, fnReject) {
				var sPath = oModel.createKey("/AntragSet", { AntragId: sAntragId });
				oModel.update(sPath, {
					Status: bGenehmigen ? Abwesenheit.STATUS.GENEHMIGT : Abwesenheit.STATUS.ABGELEHNT,
					EntschiedenAm: new Date(),
					Begruendung: (sKommentar || "").trim()
				}, { success: fnResolve, error: fnReject });
			});
		}
	};
});
