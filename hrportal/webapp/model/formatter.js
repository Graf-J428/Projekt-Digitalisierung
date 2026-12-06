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
	var oDayMonthFormat = DateFormat.getDateInstance({ pattern: "dd.MM.", UTC: true });

	// Status eines Abwesenheitsantrags (B beantragt, G genehmigt, A abgelehnt, Z zurückgezogen)
	var mStatusState = { B: "Information", G: "Success", A: "Error", Z: "None" };
	var mStatusIcon = { B: "sap-icon://pending", G: "sap-icon://sys-enter-2", A: "sap-icon://error", Z: "sap-icon://undo" };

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
		 * Zeitraum kurz anzeigen: "26.11.2026" (ein Tag), "18.11. – 20.11.2026" (gleiches Jahr)
		 * oder "28.12.2026 – 02.01.2027".
		 * @param {string|Date} vVon erster Tag
		 * @param {string|Date} vBis letzter Tag
		 * @returns {string} Zeitraum oder ""
		 */
		dateRange: function (vVon, vBis) {
			var oVon = toDate(vVon), oBis = toDate(vBis);
			if (!oVon) {
				return "";
			}
			if (!oBis || oDateFormat.format(oVon) === oDateFormat.format(oBis)) {
				return oDateFormat.format(oVon);
			}
			var sStart = oVon.getUTCFullYear() === oBis.getUTCFullYear() ? oDayMonthFormat.format(oVon) : oDateFormat.format(oVon);
			return sStart + " – " + oDateFormat.format(oBis);
		},

		/**
		 * Anzahl Tage deutsch: 3 → "3", 2.5 / "2.5" → "2,5".
		 * @param {number|string} vDays Tage (OData-Decimal kommt als Text)
		 * @returns {string} Tage oder ""
		 */
		days: function (vDays) {
			var f = parseFloat(vDays);
			if (isNaN(f)) {
				return "";
			}
			return (Math.round(f * 10) / 10).toString().replace(".", ",");
		},

		/** Farbe (ValueState) zum Antragsstatus. */
		statusState: function (sStatus) {
			return mStatusState[sStatus] || "None";
		},

		/** Symbol zum Antragsstatus – Status nie nur über Farbe zeigen (Styleguide). */
		statusIcon: function (sStatus) {
			return mStatusIcon[sStatus] || "";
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
