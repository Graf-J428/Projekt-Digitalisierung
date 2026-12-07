/**
 * Datenzugriff für das Mitarbeiterverzeichnis (KAN-74) über den OData-Service (VerzeichnisSet).
 * Lädt ausschließlich die dienstlichen Felder aus Verzeichnis.FELDER.
 * Backend: Die Entität darf keine privaten Daten enthalten; lesbar für alle Rollen ("verzeichnis").
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Verzeichnis"
], function (Verzeichnis) {
	"use strict";

	return {

		/**
		 * Alle Einträge, nach Nachname sortiert.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @returns {Promise<Array<object>>} Einträge
		 */
		getEintraege: function (oModel) {
			return oModel.metadataLoaded(true).then(function () {
				return new Promise(function (fnResolve, fnReject) {
					oModel.read("/VerzeichnisSet", {
						urlParameters: {
							$select: Verzeichnis.FELDER.join(","),
							$orderby: "Nachn,Vorna"
						},
						success: function (oResult) {
							fnResolve(oResult.results || []);
						},
						error: fnReject
					});
				});
			});
		}
	};
});
