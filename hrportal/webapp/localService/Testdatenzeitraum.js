/**
 * Verschiebt die Testdaten in die aktuelle Woche (Vorführung im Testdaten-Modus).
 *
 * Die JSON-Testdaten sind auf die Woche ab Montag, 07.12.2026 ausgelegt: Die letzten Zeitbuchungen sind vom
 * Freitag davor (04.12.), das Gleitzeitkonto hat diesen Stand, offene Anträge liegen kurz davor oder danach.
 * Bei einer Vorführung später (z. B. im Januar 2027) wären die aktuellen Wochen sonst leer.
 *
 * Deshalb rückt der Mockserver beim Start mit ?mock=true alle Datumswerte um ganze Wochen nach vorn, sodass
 * diese Woche zur aktuellen Woche wird. Wochentage bleiben gleich. Fällt ein Tag dadurch auf einen Feiertag,
 * wird er wie ein Feiertag behandelt (keine Buchung, kein Soll), Antragstage werden neu gezählt und
 * genehmigter Urlaub wechselt bei Bedarf ins Kontingent des neuen Jahres.
 *
 * Die OPA-Tests nutzen die Testdaten unverschoben (feste Daten, feste Erwartungen).
 * Mit ?mock=true&original=true startet auch die App unverschoben (z. B. für den Vergleich mit dem Entwurf).
 *
 * Ohne UI5-Abhängigkeiten außer den Fachregeln – dadurch als Unit-Test prüfbar.
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Abwesenheit) {
	"use strict";

	var DAY_MS = 24 * 60 * 60 * 1000;
	var WEEK_MS = 7 * DAY_MS;

	/** Montag der Woche, auf die die Testdaten ausgelegt sind (UTC). */
	var BEZUGSWOCHE = new Date(Date.UTC(2026, 11, 7));

	/** Datumsfelder je Entitätsmenge, die verschoben werden. Stammdaten (Geburtstag, Eintritt …) bleiben. */
	var FELDER = {
		AntragSet: ["Begda", "Endda", "EingereichtAm", "EntschiedenAm"],
		VerzeichnisSet: ["StatusBis"],
		ZeitbuchungSet: ["Datum"],
		ZeitkontoSet: ["Stichtag"],
		ZeitkorrekturSet: ["Datum", "EingereichtAm", "EntschiedenAm"]
	};

	var RE_ODATA = /^\/Date\((-?\d+)\)\/$/;

	function toMs(v) {
		var a = RE_ODATA.exec(String(v));
		return a ? parseInt(a[1], 10) : null;
	}

	function toOData(iMs) {
		return "/Date(" + iMs + ")/";
	}

	function montag(oDate) {
		var oDay = Abwesenheit.toUtcDay(oDate);
		return new Date(oDay.getTime() - ((oDay.getUTCDay() + 6) % 7) * DAY_MS);
	}

	function jahr(v) {
		return String(new Date(toMs(v)).getUTCFullYear());
	}

	function tage(oAntrag) {
		return Abwesenheit.workdays(new Date(toMs(oAntrag.Begda)), new Date(toMs(oAntrag.Endda)), oAntrag.HalberTag);
	}

	function aendereKontingent(aKontingente, sPernr, sJahr, fTage) {
		var oKontingent = aKontingente.find(function (o) {
			return o.Pernr === sPernr && o.Jahr === sJahr;
		});
		if (oKontingent && fTage) {
			oKontingent.Genommen = ((parseFloat(oKontingent.Genommen) || 0) + fTage).toFixed(1);
			oKontingent.Rest = ((parseFloat(oKontingent.Rest) || 0) - fTage).toFixed(1);
		}
	}

	return {

		BEZUGSWOCHE: BEZUGSWOCHE,
		FELDER: FELDER,

		/**
		 * Um wie viele Wochen die Testdaten verschoben werden, damit die Bezugswoche die Woche von oHeute ist.
		 * @param {Date} oHeute heutiger Tag
		 * @returns {number} ganze Wochen, nie negativ
		 */
		wochen: function (oHeute) {
			return Math.max(0, Math.round((montag(oHeute).getTime() - BEZUGSWOCHE.getTime()) / WEEK_MS));
		},

		/**
		 * Verschiebt die Testdaten (ändert die übergebenen Objekte).
		 * @param {Object<string, Array<object>>} mSets Entitätsmengen nach Namen (AntragSet, KontingentSet, …)
		 * @param {number} iWochen ganze Wochen nach vorn
		 * @returns {Object<string, Array<object>>} dieselben Mengen
		 */
		verschiebe: function (mSets, iWochen) {
			if (!iWochen) {
				return mSets;
			}
			var iVersatz = iWochen * WEEK_MS;

			// Vorher merken: Jahr und Tage genehmigter Urlaube (fürs Kontingent)
			var aAntraege = mSets.AntragSet || [];
			var aVorher = aAntraege.map(function (o) {
				return { jahr: jahr(o.Begda), tage: parseFloat(o.Tage) || 0 };
			});

			Object.keys(FELDER).forEach(function (sSet) {
				(mSets[sSet] || []).forEach(function (oEintrag) {
					FELDER[sSet].forEach(function (sFeld) {
						var iMs = toMs(oEintrag[sFeld]);
						if (iMs !== null) {
							oEintrag[sFeld] = toOData(iMs + iVersatz);
						}
					});
				});
			});

			// Anträge: Arbeitstage neu zählen (ein Feiertag kann hinzukommen oder wegfallen)
			var aKontingente = mSets.KontingentSet || [];
			aAntraege.forEach(function (oAntrag, i) {
				var fTage = tage(oAntrag);
				oAntrag.Tage = fTage.toFixed(1);
				if (oAntrag.Status === Abwesenheit.STATUS.GENEHMIGT && oAntrag.Art === "URLAUB") {
					aendereKontingent(aKontingente, oAntrag.Pernr, aVorher[i].jahr, -aVorher[i].tage);
					aendereKontingent(aKontingente, oAntrag.Pernr, jahr(oAntrag.Begda), fTage);
				}
			});

			// Zeitbuchungen auf neuen Feiertagen: wie ein Feiertag (außer es gibt dort eine Zeitkorrektur)
			var mKorrigiert = {};
			(mSets.ZeitkorrekturSet || []).forEach(function (o) {
				mKorrigiert[o.Pernr + "|" + toMs(o.Datum)] = true;
			});
			(mSets.ZeitbuchungSet || []).forEach(function (oBuchung) {
				var iMs = toMs(oBuchung.Datum);
				if (!mKorrigiert[oBuchung.Pernr + "|" + iMs] && Abwesenheit.holidayName(new Date(iMs))) {
					oBuchung.Kommen = "";
					oBuchung.Gehen = "";
					oBuchung.PauseMin = 0;
					oBuchung.SollMin = 0;
					oBuchung.Hinweis = "";
				}
			});
			return mSets;
		}
	};
});
