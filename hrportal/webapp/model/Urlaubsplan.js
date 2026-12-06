/**
 * Fachregeln für Urlaubsplan und Teamkalender (KAN-75), ohne Oberfläche – gut testbar.
 *
 * Datensparsamkeit (Berechtigungskonzept): Bei anderen Personen zeigt der Kalender nur,
 * DASS jemand abwesend ist (Urlaub oder sonstige Abwesenheit, genehmigt oder beantragt) –
 * keine Bemerkungen und kein Home-Office (das ist keine Abwesenheit).
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Abwesenheit) {
	"use strict";

	var S = Abwesenheit.STATUS;
	var DAY_MS = 24 * 60 * 60 * 1000;

	/** Anträge, die im Kalender erscheinen: genehmigt oder beantragt. */
	function sichtbar(o) {
		return o.Status === S.GENEHMIGT || o.Status === S.BEANTRAGT;
	}

	/** Zählt als Abwesenheit (für Engpässe und Team-Kennzahl): alles außer Home-Office. */
	function abwesend(o) {
		return sichtbar(o) && o.Art !== "HOMEOFFICE";
	}

	function isWorkday(oDay) {
		var iWeekday = oDay.getUTCDay();
		return iWeekday !== 0 && iWeekday !== 6 && !Abwesenheit.holidayName(oDay);
	}

	var Urlaubsplan = {

		/**
		 * Kalendereintrag zu einem Antrag (für sap.ui.unified.CalendarAppointment).
		 * Termine im Kalender sind Ortszeit: von 00:00 des ersten bis 23:59 des letzten Tages.
		 * @param {object} oAntrag Antrag { AntragId, Art, Status, Begda, Endda, Tage, Bemerkung }
		 * @param {boolean} bEigener eigener Antrag (dann mit Bemerkung und Home-Office)
		 * @returns {object|null} { key, von, bis (UTC-Tage), start, end (Ortszeit), art, kategorie: "urlaub"|"sonstige", status, tage, bemerkung } oder null
		 */
		eintrag: function (oAntrag, bEigener) {
			if (!sichtbar(oAntrag) || (!bEigener && oAntrag.Art === "HOMEOFFICE")) {
				return null;
			}
			var oVon = Abwesenheit.toUtcDay(oAntrag.Begda), oBis = Abwesenheit.toUtcDay(oAntrag.Endda);
			if (!oVon || !oBis) {
				return null;
			}
			return {
				key: oAntrag.AntragId,
				von: oVon,
				bis: oBis,
				start: new Date(oVon.getUTCFullYear(), oVon.getUTCMonth(), oVon.getUTCDate(), 0, 0, 0),
				end: new Date(oBis.getUTCFullYear(), oBis.getUTCMonth(), oBis.getUTCDate(), 23, 59, 59),
				art: oAntrag.Art,
				kategorie: oAntrag.Art === "URLAUB" ? "urlaub" : "sonstige",
				status: oAntrag.Status,
				tage: oAntrag.Tage,
				bemerkung: bEigener ? oAntrag.Bemerkung || "" : ""
			};
		},

		/**
		 * Engpässe: Arbeitstage im Zeitraum, an denen mindestens iMin Personen gleichzeitig abwesend sind.
		 * @param {Array<object>} aAntraege Anträge mehrerer Personen { Pernr, Ename, Art, Status, Begda, Endda }
		 * @param {Date} oVon erster Tag des betrachteten Zeitraums
		 * @param {Date} oBis letzter Tag
		 * @param {number} iMin ab so vielen Personen ist es ein Engpass
		 * @returns {Array<{tag: Date, namen: Array<string>}>} Tage mit Engpass (UTC), aufsteigend
		 */
		engpaesse: function (aAntraege, oVon, oBis, iMin) {
			var oStart = Abwesenheit.toUtcDay(oVon), oEnd = Abwesenheit.toUtcDay(oBis);
			if (!oStart || !oEnd) {
				return [];
			}
			var aRelevant = (aAntraege || []).filter(abwesend);
			var aResult = [];
			for (var t = oStart.getTime(); t <= oEnd.getTime(); t += DAY_MS) {
				var oDay = new Date(t);
				if (!isWorkday(oDay)) {
					continue;
				}
				var mPersonen = {};
				aRelevant.forEach(function (o) {
					if (Abwesenheit.toUtcDay(o.Begda) <= oDay && Abwesenheit.toUtcDay(o.Endda) >= oDay) {
						mPersonen[o.Pernr] = o.Ename || o.Pernr;
					}
				});
				var aNamen = Object.keys(mPersonen).map(function (k) { return mPersonen[k]; }).sort();
				if (aNamen.length >= iMin) {
					aResult.push({ tag: oDay, namen: aNamen });
				}
			}
			return aResult;
		},

		/**
		 * Wie viele verschiedene Personen sind im Zeitraum (z. B. diese Woche) abwesend?
		 * @param {Array<object>} aAntraege Anträge
		 * @param {Date} oVon erster Tag
		 * @param {Date} oBis letzter Tag
		 * @returns {number} Anzahl Personen
		 */
		abwesendePersonen: function (aAntraege, oVon, oBis) {
			var oStart = Abwesenheit.toUtcDay(oVon), oEnd = Abwesenheit.toUtcDay(oBis);
			var mPersonen = {};
			(aAntraege || []).filter(abwesend).forEach(function (o) {
				if (Abwesenheit.toUtcDay(o.Begda) <= oEnd && Abwesenheit.toUtcDay(o.Endda) >= oStart) {
					mPersonen[o.Pernr] = true;
				}
			});
			return Object.keys(mPersonen).length;
		},

		/**
		 * Kennzahlen der eigenen Urlaube eines Jahres (Entwurf: Resturlaub, Genehmigt, Offene Anträge).
		 * @param {Array<object>} aEigene eigene Anträge
		 * @param {object} oKontingent Kontingent des Jahres { Anspruch, Rest } oder null
		 * @param {number} iJahr Jahr
		 * @returns {{rest: number|null, anspruch: number|null, genehmigt: number, offenAnzahl: number, offenTage: number}} Kennzahlen
		 */
		kennzahlen: function (aEigene, oKontingent, iJahr) {
			var aUrlaubImJahr = (aEigene || []).filter(function (o) {
				var oVon = Abwesenheit.toUtcDay(o.Begda);
				return o.Art === "URLAUB" && oVon && oVon.getUTCFullYear() === iJahr;
			});
			var fnSumme = function (aListe) {
				return aListe.reduce(function (f, o) { return f + (parseFloat(o.Tage) || 0); }, 0);
			};
			var aGenehmigt = aUrlaubImJahr.filter(function (o) { return o.Status === S.GENEHMIGT; });
			var aOffen = aUrlaubImJahr.filter(function (o) { return o.Status === S.BEANTRAGT; });
			return {
				rest: oKontingent ? parseFloat(oKontingent.Rest) || 0 : null,
				anspruch: oKontingent ? parseFloat(oKontingent.Anspruch) || 0 : null,
				genehmigt: fnSumme(aGenehmigt),
				offenAnzahl: aOffen.length,
				offenTage: fnSumme(aOffen)
			};
		},

		/**
		 * Montag und Sonntag der Woche, in der der Tag liegt (UTC).
		 * @param {Date} oDate Tag
		 * @returns {{von: Date, bis: Date}} Woche
		 */
		woche: function (oDate) {
			var oDay = Abwesenheit.toUtcDay(oDate);
			var iOffset = (oDay.getUTCDay() + 6) % 7; // Montag = 0
			var oMontag = new Date(oDay.getTime() - iOffset * DAY_MS);
			return { von: oMontag, bis: new Date(oMontag.getTime() + 6 * DAY_MS) };
		}
	};

	return Urlaubsplan;
});
