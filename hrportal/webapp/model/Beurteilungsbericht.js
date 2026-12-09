/**
 * Abgeschlossene Leistungsbeurteilung als PDF (KAN-108, "Frühere Beurteilungen").
 * Baut das Dokument mit model/Pdf.js – ohne UI5-Oberfläche, dadurch testbar. Texte über fnText (Schlüssel lbPdf…).
 *
 * Aussehen ändern: Abstände, Spalten und Farben stehen gesammelt in LAYOUT.
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Pdf",
	"de/hsrm/hrportal/model/Leistung"
], function (Pdf, Leistung) {
	"use strict";

	var LAYOUT = {
		rand: 40,
		oben: 50,
		unten: 70,
		zeile: 14,
		schrift: 9,
		farbeText: [0.08, 0.13, 0.17],
		farbeGrau: [0.29, 0.36, 0.41],
		farbeKopf: [0.9, 0.94, 0.98],
		farbePrimaer: [0.04, 0.43, 0.82],
		ziele: [
			{ key: "titel", x: 40, breite: 210 },
			{ key: "gewicht", x: 290, rechts: true },
			{ key: "fortschritt", x: 354, rechts: true },
			{ key: "selbst", x: 368, breite: 90 },
			{ key: "ergebnis", x: 464, breite: 91 }
		],
		kompetenzen: [
			{ key: "titel", x: 40, breite: 318 },
			{ key: "selbst", x: 368, breite: 90 },
			{ key: "ergebnis", x: 464, breite: 91 }
		]
	};

	function p2(i) {
		return (i < 10 ? "0" : "") + i;
	}

	function datum(oDate) {
		return oDate instanceof Date ? p2(oDate.getUTCDate()) + "." + p2(oDate.getUTCMonth() + 1) + "." + oDate.getUTCFullYear() : "";
	}

	function kuerzen(oPdf, sText, fBreite, oOptions) {
		var s = String(sText || "");
		if (!fBreite || oPdf.textWidth(s, oOptions) <= fBreite) {
			return s;
		}
		while (s.length > 1 && oPdf.textWidth(s + "…", oOptions) > fBreite) {
			s = s.slice(0, -1);
		}
		return s + "…";
	}

	/**
	 * Text in Zeilen umbrechen, die in die Breite passen (Absätze bleiben erhalten).
	 * @returns {Array<string>} Zeilen
	 */
	function umbrechen(oPdf, sText, fBreite, oOptions) {
		var aZeilen = [];
		String(sText || "").split(/\r?\n/).forEach(function (sAbsatz) {
			var sZeile = "";
			sAbsatz.split(/\s+/).filter(Boolean).forEach(function (sWort) {
				var sNeu = sZeile ? sZeile + " " + sWort : sWort;
				if (sZeile && oPdf.textWidth(sNeu, oOptions) > fBreite) {
					aZeilen.push(sZeile);
					sZeile = sWort;
				} else {
					sZeile = sNeu;
				}
			});
			aZeilen.push(sZeile);
		});
		return aZeilen;
	}

	function neueSeiteBei(oPdf, y, fPlatz) {
		if (y > oPdf.height - LAYOUT.unten - (fPlatz || 0)) {
			oPdf.addPage();
			return LAYOUT.oben;
		}
		return y;
	}

	function tabelle(oPdf, y, aSpalten, mKopf, aZeilen) {
		function kopf() {
			oPdf.rect(LAYOUT.rand, y - 10, oPdf.width - 2 * LAYOUT.rand, LAYOUT.zeile, { color: LAYOUT.farbeKopf });
			aSpalten.forEach(function (s) {
				oPdf.text(s.x, y, mKopf[s.key], { font: "bold", size: LAYOUT.schrift, align: s.rechts ? "right" : "left", color: LAYOUT.farbeText });
			});
			y += LAYOUT.zeile;
		}
		kopf();
		aZeilen.forEach(function (oZeile) {
			if (y > oPdf.height - LAYOUT.unten) {
				oPdf.addPage();
				y = LAYOUT.oben;
				kopf();
			}
			aSpalten.forEach(function (s) {
				var oOptions = { font: s.rechts ? "mono" : "regular", size: LAYOUT.schrift, align: s.rechts ? "right" : "left", color: LAYOUT.farbeText };
				oPdf.text(s.x, y, kuerzen(oPdf, oZeile[s.key], s.breite, oOptions), oOptions);
			});
			y += LAYOUT.zeile;
		});
		return y;
	}

	function ueberschrift(oPdf, y, sText) {
		y = neueSeiteBei(oPdf, y, 3 * LAYOUT.zeile);
		oPdf.text(LAYOUT.rand, y, sText, { font: "bold", size: 12, color: LAYOUT.farbeText });
		return y + 18;
	}

	var Beurteilungsbericht = {

		LAYOUT: LAYOUT,

		/**
		 * Dateiname: Leistungsbeurteilung_2025_00001116.pdf
		 */
		dateiname: function (sJahr, sPernr) {
			return "Leistungsbeurteilung_" + sJahr + "_" + sPernr + ".pdf";
		},

		/**
		 * Erstellt das PDF.
		 * @param {object} o Angaben
		 * @param {object} o.beurteilung Beurteilung (BeurteilungSet)
		 * @param {Array<object>} o.punkte Punkte (BeurteilungPunktSet)
		 * @param {string} o.quelle Datenquelle (SAP oder Testdaten)
		 * @param {Date} o.erstellt Zeitpunkt
		 * @param {function(string, Array=): string} o.text i18n-Texte
		 * @returns {Pdf} Dokument
		 */
		erstellen: function (o) {
			var t = o.text;
			var b = o.beurteilung;
			var sTitel = t("lbPdfTitel", [b.Jahr]);
			var oPdf = new Pdf({ title: sTitel, author: b.Ename, created: o.erstellt });
			var R = LAYOUT.rand;
			var y = LAYOUT.oben;

			function skala(i) {
				return Leistung.SKALA.indexOf(Number(i)) === -1 ? "–" : t("lbSkala" + i);
			}

			oPdf.text(R, y, t("zeitPdfApp"), { font: "bold", size: 9, color: LAYOUT.farbePrimaer });
			y += 22;
			oPdf.text(R, y, sTitel, { font: "bold", size: 18, color: LAYOUT.farbeText });
			y += 18;
			oPdf.text(R, y, t("zeitPdfPerson", [b.Ename, b.Pernr]), { size: 10, color: LAYOUT.farbeText });
			y += 14;
			oPdf.text(R, y, t("lbPdfFuehrungskraft", [b.Fuehrungskraft || "–"]), { size: 10, color: LAYOUT.farbeText });
			y += 14;
			var e = o.erstellt;
			oPdf.text(R, y, t("lbPdfStand", [datum(b.AbgeschlossenAm) || "–",
				datum(new Date(Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()))), o.quelle]), { size: 9, color: LAYOUT.farbeGrau });
			y += 10;
			oPdf.line(R, y, oPdf.width - R, y, { width: 1, color: LAYOUT.farbePrimaer });
			y += 26;

			var oAnsicht = Leistung.ansicht(b, o.punkte, true);
			var mErgebnis = {};
			(o.punkte || []).forEach(function (p) {
				mErgebnis[p.PunktId] = p.Ergebnis;
			});

			y = ueberschrift(oPdf, y, t("lbPdfZiele"));
			y = tabelle(oPdf, y, LAYOUT.ziele, {
				titel: t("lbPdfZiel"), gewicht: t("lbPdfGewicht"), fortschritt: t("lbPdfFortschritt"),
				selbst: t("lbPdfSelbst"), ergebnis: t("lbPdfErgebnis")
			}, oAnsicht.ziele.map(function (p) {
				return {
					titel: p.Titel, gewicht: p.GewichtProz + " %", fortschritt: p.fortschritt + " %",
					selbst: skala(p.Einschaetzung), ergebnis: skala(mErgebnis[p.PunktId])
				};
			})) + 16;

			y = ueberschrift(oPdf, y, t("lbPdfKompetenzen"));
			y = tabelle(oPdf, y, LAYOUT.kompetenzen, {
				titel: t("lbPdfKompetenz"), selbst: t("lbPdfSelbst"), ergebnis: t("lbPdfErgebnis")
			}, oAnsicht.kompetenzen.map(function (p) {
				return { titel: p.Titel, selbst: skala(p.Einschaetzung), ergebnis: skala(mErgebnis[p.PunktId]) };
			})) + 16;

			y = ueberschrift(oPdf, y, t("lbPdfRueckblick"));
			var oText = { size: LAYOUT.schrift + 1, color: LAYOUT.farbeText };
			var aZeilen = umbrechen(oPdf, oAnsicht.rueckblick || "–", oPdf.width - 2 * R, oText);
			aZeilen.forEach(function (sZeile) {
				y = neueSeiteBei(oPdf, y);
				oPdf.text(R, y, sZeile, oText);
				y += LAYOUT.zeile;
			});

			var iSeiten = oPdf.pageCount();
			for (var i = 1; i <= iSeiten; i++) {
				oPdf.setPage(i);
				var yFuss = oPdf.height - 36;
				oPdf.line(R, yFuss - 12, oPdf.width - R, yFuss - 12);
				oPdf.text(R, yFuss, t("lbPdfFuss", [b.Ename, b.Pernr]), { size: 8, color: LAYOUT.farbeGrau });
				oPdf.text(oPdf.width - R, yFuss, t("zeitPdfSeite", [i, iSeiten]), { font: "mono", size: 8, align: "right", color: LAYOUT.farbeGrau });
			}
			return oPdf;
		},

		/** Nur für Tests. */
		_umbrechen: umbrechen
	};

	return Beurteilungsbericht;
});
