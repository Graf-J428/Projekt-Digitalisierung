/**
 * Datenzugriff für "Meine Daten" (KAN-103/KAN-104).
 * Die Seite fragt Daten nur hier ab und weiß nicht, woher sie kommen.
 *
 * Heute: Beispieldaten aus localService/mockdata/Stammdaten.json.
 * Später: OData-Service aus SAP HCM (KAN-62/KAN-64) bzw. Mockserver (KAN-69) –
 * dann werden nur die beiden Funktionen unten umgestellt, die Seite bleibt gleich.
 *
 * Sicherheit: Welche Personalnummer jemand lesen darf, entscheidet am Ende das Backend
 * (KAN-102). Das Frontend fragt fremde Personalnummern nur mit der Berechtigung
 * "profil.alle" an, ersetzt diese Prüfung aber nicht.
 */
sap.ui.define([
	"sap/ui/model/json/JSONModel"
], function (JSONModel) {
	"use strict";

	var MOCK_URL = sap.ui.require.toUrl("de/hsrm/hrportal/localService/mockdata/Stammdaten.json");
	var pData = null; // Daten werden nur einmal geladen

	function load() {
		if (!pData) {
			var oModel = new JSONModel();
			pData = oModel.loadData(MOCK_URL).then(function () {
				return oModel.getProperty("/personen") || [];
			}, function (oError) {
				pData = null; // beim nächsten Aufruf erneut versuchen
				throw oError;
			});
		}
		return pData;
	}

	return {

		/**
		 * Stammdaten einer Person: { Pernr, Org, Person, Anschrift, Bank }.
		 * @param {string} sPernr Personalnummer (8-stellig, z. B. "00001116")
		 * @returns {Promise<object>} wird mit Fehler beendet, wenn es die Person nicht gibt
		 */
		getStammdaten: function (sPernr) {
			return load().then(function (aPersonen) {
				var oPerson = aPersonen.find(function (o) {
					return o.Pernr === sPernr;
				});
				if (!oPerson) {
					throw new Error("Keine Stammdaten zur Personalnummer " + sPernr);
				}
				// Kopie, damit die Seite die geladenen Daten nicht versehentlich verändert
				return JSON.parse(JSON.stringify(oPerson));
			});
		},

		/**
		 * Liste aller Mitarbeitenden für die Auswahl der Personalabteilung (nur mit "profil.alle").
		 * @returns {Promise<Array<{Pernr: string, Name: string}>>} nach Nachname sortiert
		 */
		getMitarbeiterListe: function () {
			return load().then(function (aPersonen) {
				return aPersonen.map(function (o) {
					return {
						Pernr: o.Pernr,
						Name: o.Person.Vorna + " " + o.Person.Nachn,
						Nachn: o.Person.Nachn
					};
				}).sort(function (a, b) {
					return a.Nachn.localeCompare(b.Nachn, "de");
				});
			});
		}
	};
});
