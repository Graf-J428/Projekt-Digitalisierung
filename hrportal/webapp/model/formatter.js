/**
 * Formatter für Anzeigen im ganzen Portal (deutsche Schreibweise laut Styleguide).
 * In Views: core:require="{ formatter: 'de/hsrm/hrportal/model/formatter' }" oder über den Controller.
 */
sap.ui.define([
	"sap/ui/core/format/DateFormat"
], function (DateFormat) {
	"use strict";

	// Datumswerte aus SAP sind Kalendertage ohne Uhrzeit → immer in UTC rechnen,
	// sonst kann je nach Zeitzone der Vortag angezeigt werden.
	var oDateFormat = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy", UTC: true });

	/**
	 * Wandelt die Datumsformen in ein Date um, die vorkommen:
	 * "2026-01-01" (JSON-Testdaten), "/Date(1767225600000)/" (OData V2) oder ein Date-Objekt.
	 * @param {string|Date} vValue Datum
	 * @returns {Date|null} Datum oder null, wenn nichts Gültiges übergeben wurde
	 */
	function toDate(vValue) {
		if (!vValue) {
			return null;
		}
		if (vValue instanceof Date) {
			return isNaN(vValue.getTime()) ? null : vValue;
		}
		var aOData = /^\/Date\((-?\d+)\)\/$/.exec(vValue);
		if (aOData) {
			return new Date(parseInt(aOData[1], 10));
		}
		var aIso = /^(\d{4})-(\d{2})-(\d{2})/.exec(vValue);
		if (aIso) {
			return new Date(Date.UTC(+aIso[1], +aIso[2] - 1, +aIso[3]));
		}
		return null;
	}

	return {

		/**
		 * Datum deutsch anzeigen: 01.01.2026.
		 * @param {string|Date} vValue Datum
		 * @returns {string} formatiertes Datum oder ""
		 */
		date: function (vValue) {
			var oDate = toDate(vValue);
			return oDate ? oDateFormat.format(oDate) : "";
		},

		/**
		 * IBAN maskiert anzeigen (Datensparsamkeit, Entwurf 07): nur Länderkennung und die letzten 4 Stellen.
		 * "DE89370400440532013000" → "DE•• •••• •••• •••• ••30 00"
		 * @param {string} sIban IBAN mit oder ohne Leerzeichen
		 * @returns {string} maskierte IBAN in Viererblöcken oder ""
		 */
		maskIban: function (sIban) {
			var s = (sIban || "").replace(/\s+/g, "").toUpperCase();
			if (s.length < 8) {
				return "";
			}
			var sMasked = s.slice(0, 2) + new Array(s.length - 5).join("•") + s.slice(-4);
			return sMasked.match(/.{1,4}/g).join(" ");
		},

		/**
		 * Initialen für den Avatar: ("Max", "Mustermann") → "MM".
		 * @param {string} sVorname Vorname
		 * @param {string} sNachname Nachname
		 * @returns {string} Initialen in Großbuchstaben
		 */
		initials: function (sVorname, sNachname) {
			return ((sVorname || "").trim().charAt(0) + (sNachname || "").trim().charAt(0)).toUpperCase();
		},

		/**
		 * Straße und Hausnummer zusammensetzen: ("Musterstraße", "12") → "Musterstraße 12".
		 * @param {string} sStrasse Straße
		 * @param {string} sHausnummer Hausnummer
		 * @returns {string} Anschriftszeile
		 */
		street: function (sStrasse, sHausnummer) {
			return [sStrasse, sHausnummer].filter(Boolean).join(" ");
		}
	};
});
