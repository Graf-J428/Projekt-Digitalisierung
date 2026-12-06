/**
 * Fachregeln für Abwesenheiten (KAN-72), ohne Oberfläche und ohne Datenzugriff – dadurch gut testbar.
 *
 * Alle Datumswerte sind Kalendertage und werden in UTC gerechnet (wie SAP-Datumsfelder im OData-Service).
 * Das Backend muss dieselben Regeln selbst prüfen (KAN-66); das Frontend prüft nur vorab für eine schnelle Rückmeldung.
 */
sap.ui.define([], function () {
	"use strict";

	var DAY_MS = 24 * 60 * 60 * 1000;

	/** Status eines Antrags (Feld "Status" im OData-Service). */
	var STATUS = {
		BEANTRAGT: "B",
		GENEHMIGT: "G",
		ABGELEHNT: "A",
		ZURUECKGEZOGEN: "Z"
	};

	/** Arten (Feld "Art"). Nur Urlaub wird vom Urlaubskontingent abgezogen. */
	var ARTEN = ["URLAUB", "HOMEOFFICE", "FORTBILDUNG", "BILDUNGSURLAUB", "DIENSTREISE"];

	/**
	 * Kalendertag als UTC-Mitternacht (aus DatePicker-Werten in Ortszeit oder aus OData).
	 * @param {Date} oDate Datum
	 * @returns {Date|null} UTC-Mitternacht des Tages
	 */
	function toUtcDay(oDate) {
		if (!(oDate instanceof Date) || isNaN(oDate.getTime())) {
			return null;
		}
		// Werte aus OData sind bereits UTC-Mitternacht; Werte aus dem DatePicker sind lokale Mitternacht
		var bUtcMidnight = oDate.getUTCHours() === 0 && oDate.getUTCMinutes() === 0;
		return bUtcMidnight
			? new Date(Date.UTC(oDate.getUTCFullYear(), oDate.getUTCMonth(), oDate.getUTCDate()))
			: new Date(Date.UTC(oDate.getFullYear(), oDate.getMonth(), oDate.getDate()));
	}

	/**
	 * Ostersonntag (Gaußsche Osterformel, Variante nach Meeus/Jones/Butcher).
	 * @param {number} iYear Jahr
	 * @returns {Date} Ostersonntag (UTC)
	 */
	function easterSunday(iYear) {
		var a = iYear % 19, b = Math.floor(iYear / 100), c = iYear % 100;
		var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
		var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
		var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
		var m = Math.floor((a + 11 * h + 22 * l) / 451);
		var iMonth = Math.floor((h + l - 7 * m + 114) / 31);
		var iDay = ((h + l - 7 * m + 114) % 31) + 1;
		return new Date(Date.UTC(iYear, iMonth - 1, iDay));
	}

	/**
	 * Gesetzliche Feiertage in Sachsen-Anhalt (Standort UCC Magdeburg).
	 * @param {number} iYear Jahr
	 * @returns {Object<string, string>} Datum "JJJJ-MM-TT" → Name
	 */
	function holidays(iYear) {
		var oEaster = easterSunday(iYear).getTime();
		var fnIso = function (oDate) { return oDate.toISOString().slice(0, 10); };
		var fnFixed = function (iMonth, iDay) { return fnIso(new Date(Date.UTC(iYear, iMonth - 1, iDay))); };
		var fnEaster = function (iOffset) { return fnIso(new Date(oEaster + iOffset * DAY_MS)); };
		var m = {};
		m[fnFixed(1, 1)] = "Neujahr";
		m[fnFixed(1, 6)] = "Heilige Drei Könige";
		m[fnEaster(-2)] = "Karfreitag";
		m[fnEaster(1)] = "Ostermontag";
		m[fnFixed(5, 1)] = "Tag der Arbeit";
		m[fnEaster(39)] = "Christi Himmelfahrt";
		m[fnEaster(50)] = "Pfingstmontag";
		m[fnFixed(10, 3)] = "Tag der Deutschen Einheit";
		m[fnFixed(10, 31)] = "Reformationstag";
		m[fnFixed(12, 25)] = "1. Weihnachtstag";
		m[fnFixed(12, 26)] = "2. Weihnachtstag";
		return m;
	}

	var Abwesenheit = {

		STATUS: STATUS,
		ARTEN: ARTEN,
		toUtcDay: toUtcDay,
		easterSunday: easterSunday,

		/**
		 * Ist der Tag ein gesetzlicher Feiertag in Sachsen-Anhalt?
		 * @param {Date} oDate Datum
		 * @returns {string|null} Name des Feiertags oder null
		 */
		holidayName: function (oDate) {
			var oDay = toUtcDay(oDate);
			return oDay ? holidays(oDay.getUTCFullYear())[oDay.toISOString().slice(0, 10)] || null : null;
		},

		/**
		 * Arbeitstage zwischen Von und Bis (jeweils einschließlich), ohne Wochenenden und Feiertage.
		 * @param {Date} oVon erster Tag
		 * @param {Date} oBis letzter Tag
		 * @param {boolean} [bHalberTag] halber Tag am ersten oder letzten Tag → 0,5 Tage weniger
		 * @returns {number} Arbeitstage (0, wenn Angaben fehlen oder Bis vor Von liegt)
		 */
		workdays: function (oVon, oBis, bHalberTag) {
			var oStart = toUtcDay(oVon), oEnd = toUtcDay(oBis);
			if (!oStart || !oEnd || oEnd < oStart) {
				return 0;
			}
			var iDays = 0;
			for (var t = oStart.getTime(); t <= oEnd.getTime(); t += DAY_MS) {
				var oDay = new Date(t);
				var iWeekday = oDay.getUTCDay();
				if (iWeekday !== 0 && iWeekday !== 6 && !Abwesenheit.holidayName(oDay)) {
					iDays++;
				}
			}
			return bHalberTag && iDays > 0 ? iDays - 0.5 : iDays;
		},

		/**
		 * Noch verfügbarer Urlaub: Rest laut Kontingent minus Urlaubsanträge, die noch in Prüfung sind.
		 * (Genehmigter Urlaub ist im Rest des Kontingents bereits abgezogen.)
		 * @param {object} oKontingent { Rest } aus KontingentSet (Zahl oder Text wie "18.0")
		 * @param {Array<object>} aAntraege eigene Anträge { Art, Status, Tage }
		 * @returns {number} verfügbare Tage
		 */
		verfuegbarerUrlaub: function (oKontingent, aAntraege) {
			var fRest = oKontingent ? parseFloat(oKontingent.Rest) || 0 : 0;
			var fOffen = (aAntraege || []).filter(function (o) {
				return o.Art === "URLAUB" && o.Status === STATUS.BEANTRAGT;
			}).reduce(function (fSum, o) {
				return fSum + (parseFloat(o.Tage) || 0);
			}, 0);
			return fRest - fOffen;
		},

		/**
		 * Gibt es schon einen offenen oder genehmigten Antrag, der sich mit dem Zeitraum überschneidet?
		 * @param {Array<object>} aAntraege eigene Anträge { Begda, Endda, Status }
		 * @param {Date} oVon erster Tag
		 * @param {Date} oBis letzter Tag
		 * @returns {object|null} der erste überschneidende Antrag oder null
		 */
		ueberschneidung: function (aAntraege, oVon, oBis) {
			var oStart = toUtcDay(oVon), oEnd = toUtcDay(oBis);
			if (!oStart || !oEnd) {
				return null;
			}
			return (aAntraege || []).find(function (o) {
				if (o.Status !== STATUS.BEANTRAGT && o.Status !== STATUS.GENEHMIGT) {
					return false;
				}
				return toUtcDay(o.Begda) <= oEnd && toUtcDay(o.Endda) >= oStart;
			}) || null;
		},

		/**
		 * Prüft einen neuen Antrag. Gibt die Fehler als i18n-Schlüssel zurück (leer = in Ordnung).
		 * @param {object} oAntrag { Art, Von, Bis, HalberTag }
		 * @param {object} oKontingent Kontingent des Jahres (für Urlaub)
		 * @param {Array<object>} aAntraege bestehende eigene Anträge
		 * @returns {{ tage: number, fehler: Array<{feld: string, key: string, args: Array}> }} Ergebnis
		 */
		pruefen: function (oAntrag, oKontingent, aAntraege) {
			var aFehler = [];
			var oVon = toUtcDay(oAntrag.Von), oBis = toUtcDay(oAntrag.Bis);
			if (!oVon) {
				aFehler.push({ feld: "von", key: "abwErrorVonFehlt" });
			}
			if (!oBis) {
				aFehler.push({ feld: "bis", key: "abwErrorBisFehlt" });
			}
			if (oVon && oBis && oBis < oVon) {
				aFehler.push({ feld: "bis", key: "abwErrorBisVorVon" });
			}
			var fTage = Abwesenheit.workdays(oVon, oBis, oAntrag.HalberTag);
			if (oVon && oBis && oBis >= oVon && fTage <= 0) {
				aFehler.push({ feld: "bis", key: "abwErrorKeineArbeitstage" });
			}
			if (!aFehler.length && Abwesenheit.ueberschneidung(aAntraege, oVon, oBis)) {
				aFehler.push({ feld: "von", key: "abwErrorUeberschneidung" });
			}
			if (!aFehler.length && oAntrag.Art === "URLAUB") {
				if (!oKontingent) {
					aFehler.push({ feld: "von", key: "abwErrorKeinKontingent", args: [String(oVon.getUTCFullYear())] });
				} else {
					var fVerfuegbar = Abwesenheit.verfuegbarerUrlaub(oKontingent, aAntraege);
					if (fTage > fVerfuegbar) {
						aFehler.push({ feld: "bis", key: "abwErrorZuWenigUrlaub", args: [fTage, fVerfuegbar] });
					}
				}
			}
			return { tage: fTage, fehler: aFehler };
		}
	};

	return Abwesenheit;
});
