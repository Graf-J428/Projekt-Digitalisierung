/**
 * Datenzugriff für den Teamkalender (KAN-75) über den OData-Service (AntragSet).
 * Die eigenen Anträge liest die Seite über AbwesenheitService.getAntraege.
 *
 * Sicherheit (Backend): Eine Führungskraft bekommt nur Anträge ihrer direkt Unterstellten,
 * die Personalabteilung ("teamKalender.alle") alle – jeweils nur genehmigte und beantragte.
 * Für den Teamkalender reichen Name, Art, Zeitraum und Status; Bemerkungen braucht er nicht.
 */
sap.ui.define([
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Filter, FilterOperator, Abwesenheit) {
	"use strict";

	return {

		/**
		 * Genehmigte und beantragte Abwesenheiten des Teams (ohne die eigenen).
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sOwnPernr eigene Personalnummer
		 * @param {boolean} bAlle Berechtigung "teamKalender.alle" (Personalabteilung)
		 * @returns {Promise<Array<object>>} Anträge { AntragId, Pernr, Ename, Art, Status, Begda, Endda, Tage }
		 */
		getTeamAntraege: function (oModel, sOwnPernr, bAlle) {
			var aFilters = [new Filter({
				filters: [
					new Filter("Status", FilterOperator.EQ, Abwesenheit.STATUS.GENEHMIGT),
					new Filter("Status", FilterOperator.EQ, Abwesenheit.STATUS.BEANTRAGT)
				],
				and: false
			})];
			if (!bAlle) {
				aFilters.push(new Filter("GenehmigerPernr", FilterOperator.EQ, sOwnPernr));
			}
			return oModel.metadataLoaded(true).then(function () {
				return new Promise(function (fnResolve, fnReject) {
					oModel.read("/AntragSet", {
						filters: [new Filter({ filters: aFilters, and: true })],
						urlParameters: { $select: "AntragId,Pernr,Ename,Art,Status,Begda,Endda,Tage" },
						success: function (oResult) {
							fnResolve((oResult.results || []).filter(function (o) {
								return o.Pernr !== sOwnPernr;
							}));
						},
						error: fnReject
					});
				});
			});
		}
	};
});
