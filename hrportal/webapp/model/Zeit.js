/**
 * Fachregeln der Zeiterfassung (KAN-76), ohne Oberfläche und ohne Datenzugriff – dadurch gut testbar.
 *
 * Zeiten kommen als "HH:MM" (Kommen/Gehen) und Minuten (Pause, Soll); gerechnet wird in Minuten.
 * Tage sind Kalendertage in UTC (wie in model/Abwesenheit.js).
 * Das Backend muss Korrekturen selbst prüfen (nur eigene, nicht in der Zukunft, Arbeitszeitgesetz).
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Abwesenheit) {
	"use strict";

	var DAY_MS = 24 * 60 * 60 * 1000;
	var STATUS = Abwesenheit.STATUS;
	var toUtcDay = Abwesenheit.toUtcDay;

	/** Art, unter der Zeitkorrekturen in "Genehmigungen" erscheinen. */
	var ART = "ZEITKORREKTUR";

	/** Arbeitszeitgesetz: höchstens 10 Stunden (§ 3), Pausen ab 6 bzw. 9 Stunden (§ 4). */
	var ARBZG = { MAX_MIN: 600, AB_6H: 360, PAUSE_6H: 30, AB_9H: 540, PAUSE_9H: 45 };

	/** Minuten seit Mitternacht aus "HH:MM" (auch "7:05"); null, wenn leer oder ungültig. */
	function toMin(sZeit) {
		var a = /^(\d{1,2}):(\d{2})$/.exec(String(sZeit || "").trim());
		if (!a || +a[1] > 23 || +a[2] > 59) {
			return null;
		}
		return +a[1] * 60 + +a[2];
	}

	/** "HH:MM" aus Minuten seit Mitternacht. */
	function fromMin(iMin) {
		if (typeof iMin !== "number" || isNaN(iMin)) {
			return "";
		}
		var h = Math.floor(iMin / 60), m = iMin % 60;
		return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
	}

	/** Dauer wie im Entwurf: 474 → "7:54", 2399 → "39:59"; null → "". */
	function dauer(iMin) {
		if (typeof iMin !== "number" || isNaN(iMin)) {
			return "";
		}
		var iAbs = Math.abs(iMin);
		var m = iAbs % 60;
		return (iMin < 0 ? "−" : "") + Math.floor(iAbs / 60) + ":" + (m < 10 ? "0" : "") + m;
	}

	/** Saldo mit Vorzeichen: 35 → "+0:35", −6 → "−0:06", 0 → "±0:00"; null → "". */
	function saldo(iMin) {
		if (typeof iMin !== "number" || isNaN(iMin)) {
			return "";
		}
		if (iMin === 0) {
			return "±0:00";
		}
		return (iMin > 0 ? "+" : "") + dauer(iMin);
	}

	/** Ist-Arbeitszeit eines Tages in Minuten (Gehen − Kommen − Pause); null, wenn Kommen oder Gehen fehlt. */
	function istMin(sKommen, sGehen, iPauseMin) {
		var k = toMin(sKommen), g = toMin(sGehen);
		if (k === null || g === null) {
			return null;
		}
		return g - k - (iPauseMin || 0);
	}

	/** "JJJJ-MM-TT" eines Tages. */
	function iso(vDate) {
		var oDay = toUtcDay(vDate instanceof Date ? vDate : new Date(vDate));
		return oDay ? oDay.toISOString().slice(0, 10) : "";
	}

	/** Montag der Woche (UTC). */
	function montag(oDate) {
		var oDay = toUtcDay(oDate);
		var iWeekday = (oDay.getUTCDay() + 6) % 7; // Mo = 0
		return new Date(oDay.getTime() - iWeekday * DAY_MS);
	}

	/** Kalenderwoche nach ISO 8601. */
	function kw(oDate) {
		var oDay = toUtcDay(oDate);
		var oDonnerstag = new Date(oDay.getTime() + (3 - (oDay.getUTCDay() + 6) % 7) * DAY_MS);
		var oErsterJan = new Date(Date.UTC(oDonnerstag.getUTCFullYear(), 0, 1));
		return 1 + Math.floor((oDonnerstag - oErsterJan) / DAY_MS / 7);
	}

	/**
	 * Ein Tag der Übersicht.
	 * @returns {object} { datum, iso, wochentag (0=So), wochenende, feiertag, zukunft, kommen, gehen, pauseMin,
	 *   istMin, sollMin, saldoMin, hinweis, korrekturOffen, korrigierbar }
	 */
	function tag(oDatum, oBuchung, aKorrekturen, oHeute) {
		var sIso = iso(oDatum);
		var iWeekday = oDatum.getUTCDay();
		var bWochenende = iWeekday === 0 || iWeekday === 6;
		var sFeiertag = Abwesenheit.holidayName(oDatum);
		var bZukunft = oDatum.getTime() > oHeute.getTime();
		var oOffen = (aKorrekturen || []).find(function (o) {
			return o.Status === STATUS.BEANTRAGT && iso(o.Datum) === sIso;
		}) || null;
		var iIst = oBuchung ? istMin(oBuchung.Kommen, oBuchung.Gehen, oBuchung.PauseMin) : null;
		var iSoll = oBuchung && !bZukunft ? (oBuchung.SollMin || 0) : 0;
		// Saldo nur, wenn gestempelt wurde oder Soll bestand (fehlende Buchung = Minus); Urlaub/Wochenende ohne Saldo
		var iSaldo = !bZukunft && (iIst !== null || iSoll > 0) ? (iIst || 0) - iSoll : null;
		return {
			datum: oDatum,
			iso: sIso,
			wochentag: iWeekday,
			wochenende: bWochenende,
			feiertag: sFeiertag || "",
			zukunft: bZukunft,
			kommen: iIst !== null ? oBuchung.Kommen : "",
			gehen: iIst !== null ? oBuchung.Gehen : "",
			pauseMin: iIst !== null ? (oBuchung.PauseMin || 0) : null,
			istMin: iIst,
			sollMin: iSoll,
			saldoMin: iSaldo,
			hinweis: oBuchung && oBuchung.Hinweis || "",
			korrekturOffen: oOffen,
			// Korrigieren: nicht in der Zukunft, nicht doppelt; an freien Tagen nur, wenn dort gestempelt wurde
			korrigierbar: !bZukunft && !oOffen && ((!bWochenende && !sFeiertag) || iIst !== null)
		};
	}

	/** Summen über Tage. */
	function summe(aTage) {
		return aTage.reduce(function (o, t) {
			o.pauseMin += t.pauseMin || 0;
			o.istMin += t.istMin || 0;
			o.sollMin += t.sollMin || 0;
			o.saldoMin += t.saldoMin || 0;
			return o;
		}, { pauseMin: 0, istMin: 0, sollMin: 0, saldoMin: 0 });
	}

	function index(aBuchungen) {
		var m = {};
		(aBuchungen || []).forEach(function (o) {
			m[iso(o.Datum)] = o;
		});
		return m;
	}

	var Zeit = {

		ART: ART,
		ARBZG: ARBZG,
		toMin: toMin,
		fromMin: fromMin,
		dauer: dauer,
		saldo: saldo,
		istMin: istMin,
		iso: iso,
		montag: montag,
		kw: kw,

		/**
		 * Wochenübersicht Montag bis Sonntag.
		 * @param {Array<object>} aBuchungen Zeitbuchungen { Datum, Kommen, Gehen, PauseMin, SollMin, Hinweis }
		 * @param {Date} oDatum ein Tag der Woche
		 * @param {Array<object>} aKorrekturen Zeitkorrekturen der Person { Datum, Status }
		 * @param {Date} oHeute heute (für "Zukunft")
		 * @returns {{ montag: Date, sonntag: Date, kw: number, tage: Array<object>, summe: object }} Woche
		 */
		woche: function (aBuchungen, oDatum, aKorrekturen, oHeute) {
			var oMontag = montag(oDatum);
			var mBuchung = index(aBuchungen);
			var oHeuteTag = toUtcDay(oHeute);
			var aTage = [];
			for (var i = 0; i < 7; i++) {
				var oTag = new Date(oMontag.getTime() + i * DAY_MS);
				aTage.push(tag(oTag, mBuchung[iso(oTag)], aKorrekturen, oHeuteTag));
			}
			return {
				montag: oMontag,
				sonntag: new Date(oMontag.getTime() + 6 * DAY_MS),
				kw: kw(oMontag),
				tage: aTage,
				summe: summe(aTage)
			};
		},

		/**
		 * Monatsauswertung (für den PDF-Export): alle Tage, Summe und Saldenentwicklung je Kalenderwoche.
		 * @param {Array<object>} aBuchungen Zeitbuchungen
		 * @param {number} iJahr Jahr
		 * @param {number} iMonat Monat 1–12
		 * @param {Date} oHeute heute
		 * @returns {{ von: Date, bis: Date, tage: Array<object>, summe: object, wochen: Array<object> }} Monat
		 */
		monat: function (aBuchungen, iJahr, iMonat, oHeute) {
			var mBuchung = index(aBuchungen);
			var oHeuteTag = toUtcDay(oHeute);
			var oVon = new Date(Date.UTC(iJahr, iMonat - 1, 1));
			var oBis = new Date(Date.UTC(iJahr, iMonat, 0));
			var aTage = [], aWochen = [], oWoche = null, iKumuliert = 0;
			for (var t = oVon.getTime(); t <= oBis.getTime(); t += DAY_MS) {
				var oTag = tag(new Date(t), mBuchung[iso(new Date(t))], [], oHeuteTag);
				aTage.push(oTag);
				var iKw = kw(oTag.datum);
				if (!oWoche || oWoche.kw !== iKw) {
					oWoche = { kw: iKw, von: oTag.datum, bis: oTag.datum, tage: [] };
					aWochen.push(oWoche);
				}
				oWoche.bis = oTag.datum;
				oWoche.tage.push(oTag);
			}
			aWochen = aWochen.map(function (w) {
				var s = summe(w.tage);
				iKumuliert += s.saldoMin;
				return { kw: w.kw, von: w.von, bis: w.bis, sollMin: s.sollMin, istMin: s.istMin, saldoMin: s.saldoMin, kumuliertMin: iKumuliert };
			});
			return { von: oVon, bis: oBis, tage: aTage, summe: summe(aTage), wochen: aWochen };
		},

		/**
		 * Kennzahlen oben auf der Seite.
		 * @param {object} oWoche Ergebnis von woche()
		 * @param {object|null} oKonto Zeitkonto { GleitzeitMin, Stichtag }
		 * @param {Array<object>} aKorrekturen Zeitkorrekturen der Person
		 * @returns {{ istMin, sollMin, saldoMin, gleitzeitMin, offen }} Kennzahlen
		 */
		kennzahlen: function (oWoche, oKonto, aKorrekturen) {
			return {
				istMin: oWoche.summe.istMin,
				sollMin: oWoche.summe.sollMin,
				saldoMin: oWoche.summe.saldoMin,
				gleitzeitMin: oKonto && typeof oKonto.GleitzeitMin === "number" ? oKonto.GleitzeitMin : null,
				offen: (aKorrekturen || []).filter(function (o) {
					return o.Status === STATUS.BEANTRAGT;
				}).length
			};
		},

		/**
		 * Prüft eine Zeitkorrektur. Gibt die Fehler als i18n-Schlüssel zurück (leer = in Ordnung).
		 * @param {object} oKorr { datum: Date, kommen: "HH:MM", gehen: "HH:MM", pauseMin: number, bemerkung: string }
		 * @param {object|null} oBisher bisherige Buchung { Kommen, Gehen, PauseMin } oder null
		 * @param {Array<object>} aKorrekturen bestehende Korrekturen der Person
		 * @param {Date} oHeute heute
		 * @returns {{ istMin: number|null, fehler: Array<{feld: string, key: string, args: Array}> }} Ergebnis
		 */
		pruefen: function (oKorr, oBisher, aKorrekturen, oHeute) {
			var aFehler = [];
			var oDatum = toUtcDay(oKorr.datum);
			var k = toMin(oKorr.kommen), g = toMin(oKorr.gehen);
			var iPause = typeof oKorr.pauseMin === "number" ? oKorr.pauseMin : parseInt(oKorr.pauseMin, 10);
			var iIst = k !== null && g !== null && !isNaN(iPause) ? g - k - iPause : null;

			if (!oDatum) {
				aFehler.push({ feld: "datum", key: "zeitErrorDatumFehlt" });
			} else if (oDatum.getTime() > toUtcDay(oHeute).getTime()) {
				aFehler.push({ feld: "datum", key: "zeitErrorZukunft" });
			} else if ((aKorrekturen || []).some(function (o) {
				return o.Status === STATUS.BEANTRAGT && iso(o.Datum) === iso(oDatum);
			})) {
				aFehler.push({ feld: "datum", key: "zeitErrorSchonOffen" });
			}
			if (k === null) {
				aFehler.push({ feld: "kommen", key: "zeitErrorZeitFehlt" });
			}
			if (g === null) {
				aFehler.push({ feld: "gehen", key: "zeitErrorZeitFehlt" });
			}
			if (isNaN(iPause) || iPause < 0) {
				aFehler.push({ feld: "pause", key: "zeitErrorPauseUngueltig" });
			}
			if (k !== null && g !== null && g <= k) {
				aFehler.push({ feld: "gehen", key: "zeitErrorGehenVorKommen" });
			} else if (iIst !== null && iIst <= 0) {
				aFehler.push({ feld: "pause", key: "zeitErrorPauseZuLang" });
			} else if (iIst !== null) {
				if (iIst > ARBZG.MAX_MIN) {
					aFehler.push({ feld: "gehen", key: "zeitErrorMax10h" });
				} else if (iIst > ARBZG.AB_9H && iPause < ARBZG.PAUSE_9H) {
					aFehler.push({ feld: "pause", key: "zeitErrorPause", args: [9, ARBZG.PAUSE_9H] });
				} else if (iIst > ARBZG.AB_6H && iPause < ARBZG.PAUSE_6H) {
					aFehler.push({ feld: "pause", key: "zeitErrorPause", args: [6, ARBZG.PAUSE_6H] });
				}
			}
			if (!aFehler.length && oBisher && toMin(oBisher.Kommen) === k && toMin(oBisher.Gehen) === g &&
				(oBisher.PauseMin || 0) === iPause) {
				aFehler.push({ feld: "gehen", key: "zeitErrorUnveraendert" });
			}
			if (!String(oKorr.bemerkung || "").trim()) {
				aFehler.push({ feld: "bemerkung", key: "zeitErrorBegruendungFehlt" });
			}
			return { istMin: iIst, fehler: aFehler };
		},

		/**
		 * Gegenüberstellung bisher/neu für Detailkarte und Genehmigungen.
		 * @param {object} oKorr Zeitkorrektur aus dem Service
		 * @returns {Array<{feld: string, alt: string, neu: string, geaendert: boolean}>} Zeilen (Kommen, Gehen, Pause, Ist)
		 */
		vergleich: function (oKorr) {
			var iIstAlt = istMin(oKorr.KommenAlt, oKorr.GehenAlt, oKorr.PauseAltMin);
			var iIstNeu = istMin(oKorr.KommenNeu, oKorr.GehenNeu, oKorr.PauseNeuMin);
			function zeile(sFeld, sAlt, sNeu) {
				return { feld: sFeld, alt: sAlt || "–", neu: sNeu || "–", geaendert: (sAlt || "") !== (sNeu || "") };
			}
			return [
				zeile("kommen", oKorr.KommenAlt, oKorr.KommenNeu),
				zeile("gehen", oKorr.GehenAlt, oKorr.GehenNeu),
				zeile("pause", oKorr.KommenAlt ? dauer(oKorr.PauseAltMin || 0) : "", dauer(oKorr.PauseNeuMin || 0)),
				zeile("ist", dauer(iIstAlt), dauer(iIstNeu))
			];
		},

		/**
		 * Zeitkorrektur in der Form eines Antrags, damit "Genehmigungen" sie wie Abwesenheiten anzeigt.
		 * @param {object} oKorr Zeitkorrektur
		 * @returns {object} Antrag { AntragId, Pernr, Ename, Art, Begda, Endda, Status, ... , Korrektur }
		 */
		alsAntrag: function (oKorr) {
			return {
				AntragId: oKorr.AntragId,
				Pernr: oKorr.Pernr,
				Ename: oKorr.Ename,
				Art: ART,
				Begda: oKorr.Datum,
				Endda: oKorr.Datum,
				Tage: null,
				HalberTag: false,
				Bemerkung: oKorr.Bemerkung,
				Status: oKorr.Status,
				Genehmiger: oKorr.Genehmiger,
				GenehmigerPernr: oKorr.GenehmigerPernr,
				EingereichtAm: oKorr.EingereichtAm,
				EntschiedenAm: oKorr.EntschiedenAm,
				Begruendung: oKorr.Begruendung,
				Korrektur: oKorr
			};
		}
	};

	return Zeit;
});
