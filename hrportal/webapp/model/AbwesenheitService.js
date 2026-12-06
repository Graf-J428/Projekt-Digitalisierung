/**
 * Datenzugriff für "Abwesenheiten" (KAN-72) über den OData-Service (AntragSet, KontingentSet).
 * Testdaten-Modus: Mockserver (localService/), SAP-Modus: Backend KAN-66.
 *
 * Sicherheit: Das Backend muss beim Anlegen die Personalnummer aus dem angemeldeten Benutzer nehmen
 * (nicht aus der Anfrage), den Resturlaub selbst prüfen und das Zurückziehen nur für eigene,
 * noch offene Anträge erlauben. Das Frontend prüft vorab nur für eine schnelle Rückmeldung.
 */
sap.ui.define([
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Filter, FilterOperator, Abwesenheit) {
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

	/** Neue, zufällige Antragsnummer (32 Zeichen wie eine SAP-GUID). Das Backend darf eine eigene vergeben. */
	function newId() {
		var sUuid = window.crypto && window.crypto.randomUUID
			? window.crypto.randomUUID()
			: String(Date.now()) + String(Math.random()).slice(2);
		return sUuid.replace(/-/g, "").toUpperCase().slice(0, 32);
	}

	return {

		/**
		 * Alle Anträge einer Person, neueste zuerst.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell der App
		 * @param {string} sPernr Personalnummer
		 * @returns {Promise<Array<object>>} Anträge
		 */
		getAntraege: function (oModel, sPernr) {
			return call(oModel, "read", "/AntragSet", null, {
				filters: [new Filter("Pernr", FilterOperator.EQ, sPernr)],
				urlParameters: { $orderby: "Begda desc" }
			}).then(function (oResult) {
				return oResult.results || [];
			});
		},

		/**
		 * Urlaubskontingent einer Person für ein Jahr.
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sPernr Personalnummer
		 * @param {number|string} vJahr Jahr
		 * @returns {Promise<object|null>} Kontingent oder null, wenn keins gepflegt ist
		 */
		getKontingent: function (oModel, sPernr, vJahr) {
			return oModel.metadataLoaded(true).then(function () {
				var sPath = oModel.createKey("/KontingentSet", { Pernr: sPernr, Jahr: String(vJahr) });
				return call(oModel, "read", sPath).catch(function () {
					return null;
				});
			});
		},

		/**
		 * Neuen Antrag einreichen (Status "beantragt").
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {object} oAntrag { Pernr, Ename, Art, Von, Bis, HalberTag, Tage, Bemerkung, Genehmiger, GenehmigerPernr }
		 * @returns {Promise<object>} angelegter Antrag (Antwort des Service)
		 */
		einreichen: function (oModel, oAntrag) {
			return call(oModel, "create", "/AntragSet", {
				AntragId: newId(),
				Pernr: oAntrag.Pernr,
				Ename: oAntrag.Ename || "",
				Art: oAntrag.Art,
				Begda: Abwesenheit.toUtcDay(oAntrag.Von),
				Endda: Abwesenheit.toUtcDay(oAntrag.Bis),
				HalberTag: !!oAntrag.HalberTag,
				Tage: Number(oAntrag.Tage).toFixed(1),
				Bemerkung: oAntrag.Bemerkung || "",
				Status: Abwesenheit.STATUS.BEANTRAGT,
				Genehmiger: oAntrag.Genehmiger || "",
				// Vorschlag aus der Organisationsstruktur; das Backend ermittelt die Führungskraft selbst (KAN-66)
				GenehmigerPernr: oAntrag.GenehmigerPernr || "",
				EingereichtAm: new Date(),
				EntschiedenAm: null,
				Begruendung: ""
			});
		},

		/**
		 * Offenen Antrag zurückziehen (Status "zurückgezogen").
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sAntragId Antragsnummer
		 * @returns {Promise} erfüllt nach dem Speichern
		 */
		zurueckziehen: function (oModel, sAntragId) {
			return oModel.metadataLoaded(true).then(function () {
				var sPath = oModel.createKey("/AntragSet", { AntragId: sAntragId });
				return call(oModel, "update", sPath, { Status: Abwesenheit.STATUS.ZURUECKGEZOGEN });
			});
		}
	};
});
