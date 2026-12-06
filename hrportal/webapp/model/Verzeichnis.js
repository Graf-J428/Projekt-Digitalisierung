/**
 * Regeln für das Mitarbeiterverzeichnis (KAN-74), ohne Oberfläche – gut testbar.
 *
 * Datenschutz (Akzeptanzkriterium + Berechtigungskonzept): Das Verzeichnis zeigt nur dienstliche Daten.
 * FELDER ist die vollständige Liste dessen, was abgefragt und angezeigt wird. Private Felder
 * (PRIVATE_FELDER) dürfen dort nie auftauchen – das prüft ein Unit-Test.
 */
sap.ui.define([], function () {
	"use strict";

	/** Status heute: anwesend, Home-Office, abwesend (ohne Grund – Datensparsamkeit). */
	var STATUS = { ANWESEND: "A", HOMEOFFICE: "H", ABWESEND: "X" };

	return {

		STATUS: STATUS,

		/** Dienstliche Felder, die das Verzeichnis lädt ($select) und zeigt. */
		FELDER: ["Pernr", "Vorna", "Nachn", "Plstx", "Orgtx", "Fuehrungskraft", "Telnr", "Email", "Raum", "Status", "StatusBis"],

		/** Felder, die im Verzeichnis nie vorkommen dürfen (Privatanschrift, Bank, Daten zur Person). */
		PRIVATE_FELDER: ["Stras", "Hsnmr", "Pstlz", "Ort01", "Land1", "Iban", "Banka", "Emftx", "Gbdat", "Gbort", "Natio", "Famst", "Anred"],

		/**
		 * Filtert das Verzeichnis.
		 * @param {Array<object>} aEintraege Einträge
		 * @param {object} mFilter { suche: Name/Personalnummer/Planstelle, org: Organisationseinheit, status: A|H|X }
		 * @returns {Array<object>} passende Einträge
		 */
		filtern: function (aEintraege, mFilter) {
			var m = mFilter || {};
			var aWorte = (m.suche || "").toLowerCase().split(/\s+/).filter(Boolean);
			return (aEintraege || []).filter(function (o) {
				if (m.org && o.Orgtx !== m.org) {
					return false;
				}
				if (m.status && o.Status !== m.status) {
					return false;
				}
				var sText = [o.Vorna, o.Nachn, o.Pernr, o.Plstx].join(" ").toLowerCase();
				// Jedes Suchwort muss in Name, Personalnummer oder Planstelle vorkommen ("max muster" findet Max Mustermann);
				// die Organisationseinheit hat einen eigenen Filter
				return aWorte.every(function (sWort) {
					return sText.indexOf(sWort) !== -1;
				});
			});
		},

		/**
		 * Alle Organisationseinheiten für den Filter, alphabetisch.
		 * @param {Array<object>} aEintraege Einträge
		 * @returns {Array<string>} Organisationseinheiten
		 */
		organisationseinheiten: function (aEintraege) {
			var m = {};
			(aEintraege || []).forEach(function (o) {
				if (o.Orgtx) {
					m[o.Orgtx] = true;
				}
			});
			return Object.keys(m).sort(function (a, b) { return a.localeCompare(b, "de"); });
		}
	};
});
