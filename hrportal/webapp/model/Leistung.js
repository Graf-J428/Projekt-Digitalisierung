/**
 * Regeln für die Leistungsbeurteilungen (KAN-108), ohne Oberfläche – gut testbar.
 *
 * Ablauf einer Beurteilung (Status): Z Zielvereinbarung → S Selbsteinschätzung → G Gespräch mit Führungskraft → A Abschluss.
 * Jede Beurteilung hat Punkte: Ziele (Typ "Z", mit Gewichtung und Fortschritt) und Kompetenzen (Typ "K").
 * Einschätzung je Punkt auf einer vierstufigen Skala: 1 nicht erfüllt · 2 teilweise erfüllt · 3 erfüllt · 4 übertroffen;
 * 0 = noch nicht bewertet.
 *
 * Datenschutz (Berechtigungskonzept, leistung.team): Die Führungskraft sieht Selbsteinschätzung und Rückblick erst,
 * wenn der Mitarbeiter abgegeben hat. Ein Entwurf gehört nur der Person selbst – auch die Personalabteilung sieht ihn
 * nicht (Minimalprinzip). ansicht() entfernt diese Angaben für fremde Beurteilungen; das Backend muss sie trotzdem
 * selbst zurückhalten (Ausblenden im Frontend ist keine Sicherheit).
 */
sap.ui.define([], function () {
	"use strict";

	var STATUS = { ZIELE: "Z", SELBST: "S", GESPRAECH: "G", ABSCHLUSS: "A" };
	var ABLAUF = [STATUS.ZIELE, STATUS.SELBST, STATUS.GESPRAECH, STATUS.ABSCHLUSS];
	var TYP = { ZIEL: "Z", KOMPETENZ: "K" };
	/** Stufen der Skala; 0 = nicht bewertet. */
	var SKALA = [1, 2, 3, 4];

	function bewertet(oPunkt) {
		return SKALA.indexOf(Number(oPunkt.Einschaetzung)) !== -1;
	}

	var Leistung = {

		STATUS: STATUS,
		ABLAUF: ABLAUF,
		TYP: TYP,
		SKALA: SKALA,

		/**
		 * Aktuelle Beurteilung: die neueste, die noch nicht abgeschlossen ist – sonst die neueste überhaupt.
		 * @param {Array<object>} aBeurteilungen Beurteilungen einer Person
		 * @returns {object|null} Beurteilung
		 */
		aktuelle: function (aBeurteilungen) {
			var a = (aBeurteilungen || []).slice().sort(function (x, y) {
				return Number(y.Jahr) - Number(x.Jahr);
			});
			return a.find(function (o) {
				return o.Status !== STATUS.ABSCHLUSS;
			}) || a[0] || null;
		},

		/**
		 * Frühere (abgeschlossene) Beurteilungen ohne die aktuelle, neueste zuerst.
		 * @param {Array<object>} aBeurteilungen Beurteilungen einer Person
		 * @param {object|null} oAktuelle aktuelle Beurteilung
		 * @returns {Array<object>} Beurteilungen
		 */
		fruehere: function (aBeurteilungen, oAktuelle) {
			return (aBeurteilungen || []).filter(function (o) {
				return o.Status === STATUS.ABSCHLUSS && (!oAktuelle || o.BeurteilungId !== oAktuelle.BeurteilungId);
			}).sort(function (x, y) {
				return Number(y.Jahr) - Number(x.Jahr);
			});
		},

		/**
		 * Schritte des Ablaufs mit Zustand für die Anzeige.
		 * @param {object} oBeurteilung Beurteilung
		 * @returns {Array<{status: string, zustand: string}>} zustand: "erledigt" | "aktuell" | "offen"
		 */
		schritte: function (oBeurteilung) {
			var iAktuell = ABLAUF.indexOf(oBeurteilung && oBeurteilung.Status);
			var bFertig = iAktuell === ABLAUF.length - 1;
			return ABLAUF.map(function (sStatus, i) {
				var sZustand = "offen";
				if (i < iAktuell || (bFertig && i === iAktuell)) {
					sZustand = "erledigt";
				} else if (i === iAktuell) {
					sZustand = "aktuell";
				}
				return { status: sStatus, zustand: sZustand };
			});
		},

		/**
		 * Darf die angemeldete Person diese Beurteilung bearbeiten?
		 * Nur die eigene, nur mit "leistung.bearbeiten", nur im Schritt Selbsteinschätzung und nur vor der Abgabe.
		 * @param {object|null} oBeurteilung Beurteilung
		 * @param {boolean} bEigene gehört der angemeldeten Person
		 * @param {boolean} bBerechtigt Berechtigung "leistung.bearbeiten"
		 * @returns {boolean} bearbeitbar
		 */
		kannBearbeiten: function (oBeurteilung, bEigene, bBerechtigt) {
			return !!oBeurteilung && bEigene === true && bBerechtigt === true &&
				oBeurteilung.Status === STATUS.SELBST && !oBeurteilung.Abgegeben;
		},

		/**
		 * Anzahl der noch nicht bewerteten Punkte.
		 * @param {Array<object>} aPunkte Punkte
		 * @returns {number} offen
		 */
		offen: function (aPunkte) {
			return (aPunkte || []).filter(function (o) {
				return !bewertet(o);
			}).length;
		},

		/**
		 * Bereitet eine Beurteilung für die Anzeige auf und entfernt, was die angemeldete Person nicht sehen darf.
		 * @param {object} oBeurteilung Beurteilung
		 * @param {Array<object>} aPunkte Punkte der Beurteilung
		 * @param {boolean} bEigene gehört der angemeldeten Person
		 * @returns {{verborgen: boolean, rueckblick: string, ziele: Array<object>, kompetenzen: Array<object>, offen: number, gesamt: number}}
		 *   verborgen = Selbsteinschätzung und Rückblick werden nicht gezeigt (fremder Entwurf)
		 */
		ansicht: function (oBeurteilung, aPunkte, bEigene) {
			var bVerborgen = !bEigene && !(oBeurteilung && oBeurteilung.Abgegeben);
			var aSortiert = (aPunkte || []).slice().sort(function (x, y) {
				return Number(x.PunktNr) - Number(y.PunktNr);
			});
			var aAlle = aSortiert.map(function (o) {
				var iWert = !bVerborgen && bewertet(o) ? Number(o.Einschaetzung) : 0;
				return Object.assign({}, o, {
					Einschaetzung: iWert,
					index: iWert - 1, // für die Auswahl: -1 = nichts gewählt
					fortschritt: Math.max(0, Math.min(100, Number(o.FortschrittProz) || 0))
				});
			});
			return {
				verborgen: bVerborgen,
				rueckblick: bVerborgen ? "" : String((oBeurteilung && oBeurteilung.Rueckblick) || ""),
				ziele: aAlle.filter(function (o) { return o.Typ === TYP.ZIEL; }),
				kompetenzen: aAlle.filter(function (o) { return o.Typ === TYP.KOMPETENZ; }),
				offen: bVerborgen ? 0 : Leistung.offen(aAlle),
				gesamt: aAlle.length
			};
		},

		/**
		 * Einschätzung aus der Auswahl (Index 0–3, -1 = nichts) als Wert 0–4.
		 * @param {number} iIndex Index der Auswahl
		 * @returns {number} Einschätzung
		 */
		ausIndex: function (iIndex) {
			var i = Number(iIndex);
			return i >= 0 && i < SKALA.length ? SKALA[i] : 0;
		},

		/**
		 * Prüft vor der Abgabe: alle Punkte bewertet, Rückblick ausgefüllt.
		 * @param {Array<object>} aPunkte Punkte mit Einschaetzung
		 * @param {string} sRueckblick Rückblick
		 * @returns {Array<{feld: string, key: string, args: Array}>} Fehler (leer = in Ordnung); key = i18n-Schlüssel
		 */
		pruefenAbgabe: function (aPunkte, sRueckblick) {
			var aFehler = [];
			var iOffen = Leistung.offen(aPunkte);
			if (iOffen > 0) {
				aFehler.push({ feld: "punkte", key: iOffen === 1 ? "lbFehlerOffen1" : "lbFehlerOffen", args: [iOffen] });
			}
			if (!String(sRueckblick || "").trim()) {
				aFehler.push({ feld: "rueckblick", key: "lbFehlerRueckblick", args: [] });
			}
			if (String(sRueckblick || "").length > 2000) {
				aFehler.push({ feld: "rueckblick", key: "lbFehlerRueckblickLang", args: [2000] });
			}
			return aFehler;
		},

		/**
		 * Gewichtete Summe der Ziele (für die Prüfung der Testdaten und als Hinweis): sollte 100 % sein.
		 * @param {Array<object>} aZiele Ziele
		 * @returns {number} Summe in Prozent
		 */
		gewichtung: function (aZiele) {
			return (aZiele || []).reduce(function (i, o) {
				return i + (Number(o.GewichtProz) || 0);
			}, 0);
		},

		/**
		 * Initialen für den Avatar: "Paul Probe" → "PP".
		 * @param {string} sName Name
		 * @returns {string} Initialen
		 */
		initialen: function (sName) {
			return String(sName || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (s) {
				return s.charAt(0).toUpperCase();
			}).join("");
		}
	};

	return Leistung;
});
