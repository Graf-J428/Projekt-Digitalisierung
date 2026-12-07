/**
 * Datenzugriff für die Zeiterfassung (KAN-76): ZeitbuchungSet, ZeitkontoSet, ZeitkorrekturSet.
 *
 * Sicherheit (Backend): Der Service liefert Mitarbeitenden und Führungskräften nur die eigenen Zeiten,
 * der Personalabteilung alle (nur lesen). Beim Anlegen einer Korrektur nimmt er die Personalnummer aus dem
 * angemeldeten Benutzer, prüft das Arbeitszeitgesetz selbst und ermittelt die Führungskraft selbst.
 * Erst nach der Genehmigung ändert er die Zeitereignisse (IT2011).
 */
sap.ui.define([
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"de/hsrm/hrportal/model/Abwesenheit",
	"de/hsrm/hrportal/model/Zeit"
], function (Filter, FilterOperator, Abwesenheit, Zeit) {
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

	function byPernr(sPernr) {
		return [new Filter("Pernr", FilterOperator.EQ, sPernr)];
	}

	/** Neue Antragsnummer (32 Zeichen wie eine SAP-GUID). Das Backend darf eine eigene vergeben. */
	function newId() {
		var sUuid = window.crypto && window.crypto.randomUUID
			? window.crypto.randomUUID()
			: String(Date.now()) + String(Math.random()).slice(2);
		return sUuid.replace(/-/g, "").toUpperCase().slice(0, 32);
	}

	return {

		/**
		 * Zeitbuchungen einer Person zwischen zwei Tagen (jeweils einschließlich).
		 * Hinweis für das Backend: Gefiltert wird hier nach Pernr, der Zeitraum im Browser. Im echten Service
		 * sollte zusätzlich "$filter=Datum ge … and Datum le …" unterstützt werden (dann hier ergänzen).
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sPernr Personalnummer
		 * @param {Date} oVon erster Tag
		 * @param {Date} oBis letzter Tag
		 * @returns {Promise<Array<object>>} Buchungen, nach Datum sortiert
		 */
		getBuchungen: function (oModel, sPernr, oVon, oBis) {
			var iVon = Abwesenheit.toUtcDay(oVon).getTime(), iBis = Abwesenheit.toUtcDay(oBis).getTime();
			return call(oModel, "read", "/ZeitbuchungSet", null, {
				filters: byPernr(sPernr),
				urlParameters: { $orderby: "Datum" }
			}).then(function (oResult) {
				return (oResult.results || []).filter(function (o) {
					var t = Abwesenheit.toUtcDay(o.Datum).getTime();
					return t >= iVon && t <= iBis;
				});
			});
		},

		/**
		 * Gleitzeitkonto einer Person.
		 * @returns {Promise<object|null>} Zeitkonto oder null, wenn keins gepflegt ist
		 */
		getKonto: function (oModel, sPernr) {
			return oModel.metadataLoaded(true).then(function () {
				return call(oModel, "read", oModel.createKey("/ZeitkontoSet", { Pernr: sPernr })).catch(function () {
					return null;
				});
			});
		},

		/**
		 * Zeitkorrekturen einer Person, neueste zuerst.
		 * @returns {Promise<Array<object>>} Korrekturen
		 */
		getKorrekturen: function (oModel, sPernr) {
			return call(oModel, "read", "/ZeitkorrekturSet", null, {
				filters: byPernr(sPernr),
				urlParameters: { $orderby: "EingereichtAm desc" }
			}).then(function (oResult) {
				return oResult.results || [];
			});
		},

		/**
		 * Offene Zeitkorrekturen zur Entscheidung (für "Genehmigungen").
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {string} sOwnPernr eigene Personalnummer (Genehmiger)
		 * @param {boolean} bAlle Berechtigung "genehmigungen.alle"
		 * @returns {Promise<Array<object>>} Korrekturen
		 */
		getOffeneKorrekturen: function (oModel, sOwnPernr, bAlle) {
			var aFilters = [new Filter("Status", FilterOperator.EQ, Abwesenheit.STATUS.BEANTRAGT)];
			if (!bAlle) {
				aFilters.push(new Filter("GenehmigerPernr", FilterOperator.EQ, sOwnPernr));
			}
			return call(oModel, "read", "/ZeitkorrekturSet", null, {
				filters: [new Filter({ filters: aFilters, and: true })],
				urlParameters: { $orderby: "EingereichtAm asc" }
			}).then(function (oResult) {
				return oResult.results || [];
			});
		},

		/**
		 * Zeitkorrektur einreichen (Status "beantragt").
		 * @param {sap.ui.model.odata.v2.ODataModel} oModel OData-Modell
		 * @param {object} oKorr { Pernr, Ename, datum, kommen, gehen, pauseMin, bemerkung, bisher, Genehmiger, GenehmigerPernr }
		 * @returns {Promise<object>} angelegte Korrektur
		 */
		einreichen: function (oModel, oKorr) {
			var oBisher = oKorr.bisher || {};
			var bGestempelt = Zeit.istMin(oBisher.Kommen, oBisher.Gehen, oBisher.PauseMin) !== null;
			return call(oModel, "create", "/ZeitkorrekturSet", {
				AntragId: newId(),
				Pernr: oKorr.Pernr,
				Ename: oKorr.Ename || "",
				Datum: Abwesenheit.toUtcDay(oKorr.datum),
				KommenAlt: bGestempelt ? oBisher.Kommen : "",
				GehenAlt: bGestempelt ? oBisher.Gehen : "",
				PauseAltMin: bGestempelt ? (oBisher.PauseMin || 0) : 0,
				KommenNeu: Zeit.fromMin(Zeit.toMin(oKorr.kommen)),
				GehenNeu: Zeit.fromMin(Zeit.toMin(oKorr.gehen)),
				PauseNeuMin: parseInt(oKorr.pauseMin, 10) || 0,
				Bemerkung: String(oKorr.bemerkung || "").trim(),
				Status: Abwesenheit.STATUS.BEANTRAGT,
				// Vorschlag aus der Organisationsstruktur; das Backend ermittelt die Führungskraft selbst
				Genehmiger: oKorr.Genehmiger || "",
				GenehmigerPernr: oKorr.GenehmigerPernr || "",
				EingereichtAm: new Date(),
				EntschiedenAm: null,
				Begruendung: ""
			});
		},

		/**
		 * Offene Korrektur zurückziehen.
		 * @returns {Promise} erfüllt nach dem Speichern
		 */
		zurueckziehen: function (oModel, sAntragId) {
			return oModel.metadataLoaded(true).then(function () {
				var sPath = oModel.createKey("/ZeitkorrekturSet", { AntragId: sAntragId });
				return call(oModel, "update", sPath, { Status: Abwesenheit.STATUS.ZURUECKGEZOGEN });
			});
		}
	};
});
