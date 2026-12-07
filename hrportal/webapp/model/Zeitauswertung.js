/**
 * Monatsauswertung der Arbeitszeiten als PDF (KAN-76).
 * Baut aus den Daten der Seite ein Dokument mit model/Pdf.js – ohne UI5-Oberfläche, dadurch testbar.
 * Texte kommen über fnText aus der i18n-Datei (Schlüssel zeitPdf…).
 *
 * Aussehen ändern: Abstände, Spalten und Farben stehen gesammelt in LAYOUT.
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Pdf",
	"de/hsrm/hrportal/model/Zeit"
], function (Pdf, Zeit) {
	"use strict";

	var LAYOUT = {
		rand: 40,
		oben: 50,
		unten: 70,          // ab hier neue Seite (Platz für die Fußzeile)
		zeile: 14,
		schrift: 9,
		farbeText: [0.08, 0.13, 0.17],
		farbeGrau: [0.29, 0.36, 0.41],
		farbeKopf: [0.9, 0.94, 0.98],
		farbePrimaer: [0.04, 0.43, 0.82],
		// Tagesübersicht: x = linker Rand (Text) bzw. rechter Rand (Zahlen, rechtsbündig)
		tage: [
			{ key: "tag", x: 40 },
			{ key: "kommen", x: 150, rechts: true },
			{ key: "gehen", x: 198, rechts: true },
			{ key: "pause", x: 244, rechts: true },
			{ key: "ist", x: 292, rechts: true },
			{ key: "soll", x: 340, rechts: true },
			{ key: "saldo", x: 392, rechts: true },
			{ key: "hinweis", x: 408, breite: 147 }
		],
		wochen: [
			{ key: "kw", x: 40 },
			{ key: "zeitraum", x: 90 },
			{ key: "soll", x: 290, rechts: true },
			{ key: "ist", x: 350, rechts: true },
			{ key: "saldo", x: 420, rechts: true },
			{ key: "kumuliert", x: 500, rechts: true }
		],
		abwesenheiten: [
			{ key: "art", x: 40 },
			{ key: "zeitraum", x: 200 },
			{ key: "tage", x: 420, rechts: true }
		]
	};

	function p2(i) {
		return (i < 10 ? "0" : "") + i;
	}

	/** "dd.MM.yyyy" eines UTC-Tages. */
	function datum(oDate) {
		return oDate ? p2(oDate.getUTCDate()) + "." + p2(oDate.getUTCMonth() + 1) + "." + oDate.getUTCFullYear() : "";
	}

	/** "dd.MM." eines UTC-Tages. */
	function tagMonat(oDate) {
		return p2(oDate.getUTCDate()) + "." + p2(oDate.getUTCMonth() + 1) + ".";
	}

	/** Text kürzen, bis er (geschätzt) in die Breite passt. */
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
	 * Zeichnet eine Tabelle mit Kopfzeile; bricht bei Bedarf auf neue Seiten um (Kopf wird wiederholt).
	 * @returns {number} y nach der Tabelle
	 */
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
				var oOptions = {
					font: oZeile.fett ? "bold" : (s.rechts ? "mono" : "regular"),
					size: LAYOUT.schrift,
					align: s.rechts ? "right" : "left",
					color: oZeile.grau ? LAYOUT.farbeGrau : LAYOUT.farbeText
				};
				if (oZeile.fett && s.rechts) {
					oOptions.font = "mono";
				}
				oPdf.text(s.x, y, kuerzen(oPdf, oZeile[s.key], s.breite, oOptions), oOptions);
			});
			if (oZeile.linieDarueber) {
				oPdf.line(LAYOUT.rand, y - 10, oPdf.width - LAYOUT.rand, y - 10, { width: 0.8, color: LAYOUT.farbeGrau });
			}
			y += LAYOUT.zeile;
		});
		return y;
	}

	function ueberschrift(oPdf, y, sText) {
		if (y > oPdf.height - LAYOUT.unten - 3 * LAYOUT.zeile) {
			oPdf.addPage();
			y = LAYOUT.oben;
		}
		oPdf.text(LAYOUT.rand, y, sText, { font: "bold", size: 12, color: LAYOUT.farbeText });
		return y + 18;
	}

	var Zeitauswertung = {

		LAYOUT: LAYOUT,

		/**
		 * Dateiname: Arbeitszeiten_2026-11_00001116.pdf
		 */
		dateiname: function (iJahr, iMonat, sPernr) {
			return "Arbeitszeiten_" + iJahr + "-" + p2(iMonat) + "_" + sPernr + ".pdf";
		},

		/**
		 * Erstellt das PDF.
		 * @param {object} o Angaben
		 * @param {{name: string, pernr: string}} o.person Person
		 * @param {number} o.jahr Jahr
		 * @param {number} o.monat Monat 1–12
		 * @param {object} o.daten Ergebnis von Zeit.monat()
		 * @param {object|null} o.konto Zeitkonto { GleitzeitMin, Stichtag }
		 * @param {Array<{art: string, von: Date, bis: Date, tage: string}>} o.abwesenheiten genehmigte Abwesenheiten im Monat
		 * @param {{tage: boolean, salden: boolean, abwesenheiten: boolean}} o.inhalt gewählter Inhalt
		 * @param {string} o.quelle Datenquelle (SAP oder Testdaten)
		 * @param {Date} o.erstellt Zeitpunkt
		 * @param {function(string, Array=): string} o.text i18n-Texte
		 * @returns {Pdf} Dokument
		 */
		erstellen: function (o) {
			var t = o.text;
			var aWochentage = t("zeitWochentageKurz").split(",");
			var sMonat = t("zeitMonat" + o.monat) + " " + o.jahr;
			var sTitel = t("zeitPdfTitel", [sMonat]);
			var oPdf = new Pdf({ title: sTitel, author: o.person.name, created: o.erstellt });
			var R = LAYOUT.rand;
			var y = LAYOUT.oben;

			// Kopf
			oPdf.text(R, y, t("zeitPdfApp"), { font: "bold", size: 9, color: LAYOUT.farbePrimaer });
			y += 22;
			oPdf.text(R, y, sTitel, { font: "bold", size: 18, color: LAYOUT.farbeText });
			y += 18;
			oPdf.text(R, y, t("zeitPdfPerson", [o.person.name, o.person.pernr]), { size: 10, color: LAYOUT.farbeText });
			y += 14;
			var e = o.erstellt;
			oPdf.text(R, y, t("zeitPdfErstellt", [datum(new Date(Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()))) +
				", " + p2(e.getHours()) + ":" + p2(e.getMinutes()), o.quelle]), { size: 9, color: LAYOUT.farbeGrau });
			y += 10;
			oPdf.line(R, y, oPdf.width - R, y, { width: 1, color: LAYOUT.farbePrimaer });
			y += 22;

			// Zusammenfassung
			var s = o.daten.summe;
			var aFakten = [
				[t("zeitPdfIst"), Zeit.dauer(s.istMin) + " h"],
				[t("zeitPdfSoll"), Zeit.dauer(s.sollMin) + " h"],
				[t("zeitPdfSaldoMonat"), Zeit.saldo(s.saldoMin) + " h"]
			];
			if (o.konto && typeof o.konto.GleitzeitMin === "number") {
				aFakten.push([t("zeitPdfGleitzeit", [datum(o.konto.Stichtag)]), Zeit.saldo(o.konto.GleitzeitMin) + " h"]);
			}
			aFakten.forEach(function (a, i) {
				var x = R + i * 130;
				oPdf.text(x, y, a[0], { size: 8, color: LAYOUT.farbeGrau });
				oPdf.text(x, y + 15, a[1], { font: "mono", size: 12, color: LAYOUT.farbeText });
			});
			y += 40;

			if (o.inhalt.tage) {
				y = ueberschrift(oPdf, y, t("zeitPdfTagesuebersicht"));
				var aTage = o.daten.tage.map(function (d) {
					var bFrei = d.wochenende || !!d.feiertag;
					return {
						tag: aWochentage[d.wochentag] + " " + tagMonat(d.datum),
						kommen: d.kommen || "–",
						gehen: d.gehen || "–",
						pause: d.pauseMin === null ? "–" : Zeit.dauer(d.pauseMin),
						ist: d.istMin === null ? "–" : Zeit.dauer(d.istMin),
						soll: d.sollMin ? Zeit.dauer(d.sollMin) : "–",
						saldo: d.saldoMin === null ? "–" : Zeit.saldo(d.saldoMin),
						hinweis: d.hinweis || d.feiertag || (d.wochenende ? t("zeitWochenende") : ""),
						grau: bFrei && d.istMin === null
					};
				});
				aTage.push({
					tag: t("zeitSumme"), kommen: "", gehen: "", pause: Zeit.dauer(s.pauseMin), ist: Zeit.dauer(s.istMin),
					soll: Zeit.dauer(s.sollMin), saldo: Zeit.saldo(s.saldoMin), hinweis: "", fett: true, linieDarueber: true
				});
				y = tabelle(oPdf, y, LAYOUT.tage, {
					tag: t("zeitColTag"), kommen: t("zeitColKommen"), gehen: t("zeitColGehen"), pause: t("zeitColPause"),
					ist: t("zeitColIst"), soll: t("zeitColSoll"), saldo: t("zeitColSaldo"), hinweis: t("zeitColHinweis")
				}, aTage) + 16;
			}

			if (o.inhalt.salden) {
				y = ueberschrift(oPdf, y, t("zeitPdfSalden"));
				y = tabelle(oPdf, y, LAYOUT.wochen, {
					kw: t("zeitPdfKw"), zeitraum: t("zeitPdfZeitraum"), soll: t("zeitColSoll"), ist: t("zeitColIst"),
					saldo: t("zeitColSaldo"), kumuliert: t("zeitPdfKumuliert")
				}, o.daten.wochen.map(function (w) {
					return {
						kw: String(w.kw),
						zeitraum: tagMonat(w.von) + " – " + tagMonat(w.bis),
						soll: Zeit.dauer(w.sollMin), ist: Zeit.dauer(w.istMin),
						saldo: Zeit.saldo(w.saldoMin), kumuliert: Zeit.saldo(w.kumuliertMin)
					};
				})) + 16;
			}

			if (o.inhalt.abwesenheiten) {
				y = ueberschrift(oPdf, y, t("zeitPdfAbwesenheiten"));
				if (!o.abwesenheiten.length) {
					oPdf.text(R, y, t("zeitPdfKeineAbwesenheiten"), { size: LAYOUT.schrift, color: LAYOUT.farbeGrau });
					y += LAYOUT.zeile + 16;
				} else {
					y = tabelle(oPdf, y, LAYOUT.abwesenheiten, {
						art: t("zeitPdfArt"), zeitraum: t("zeitPdfZeitraum"), tage: t("zeitPdfArbeitstage")
					}, o.abwesenheiten.map(function (a) {
						return { art: a.art, zeitraum: datum(a.von) + " – " + datum(a.bis), tage: a.tage };
					})) + 16;
				}
			}

			// Fußzeile auf jeder Seite
			var iSeiten = oPdf.pageCount();
			for (var i = 1; i <= iSeiten; i++) {
				oPdf.setPage(i);
				var yFuss = oPdf.height - 36;
				oPdf.line(R, yFuss - 12, oPdf.width - R, yFuss - 12);
				oPdf.text(R, yFuss, t("zeitPdfFuss", [o.person.name, o.person.pernr]), { size: 8, color: LAYOUT.farbeGrau });
				oPdf.text(oPdf.width - R, yFuss, t("zeitPdfSeite", [i, iSeiten]), { font: "mono", size: 8, align: "right", color: LAYOUT.farbeGrau });
			}
			return oPdf;
		}
	};

	return Zeitauswertung;
});
