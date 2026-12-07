/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Pdf",
	"de/hsrm/hrportal/model/Zeit",
	"de/hsrm/hrportal/model/Zeitauswertung"
], function (Pdf, Zeit, Zeitauswertung) {
	"use strict";

	/** Prüft den Aufbau einer PDF-Datei: Kopf, Ende und dass jeder Eintrag der Querverweistabelle stimmt. */
	function pdfGueltig(sPdf) {
		var iXref = parseInt(/startxref\n(\d+)/.exec(sPdf)[1], 10);
		if (sPdf.slice(iXref, iXref + 4) !== "xref") {
			return false;
		}
		var aOffsets = sPdf.slice(iXref).split("\n").filter(function (s) {
			return / n $/.test(s);
		}).map(function (s) {
			return parseInt(s.slice(0, 10), 10);
		});
		return aOffsets.length > 0 && aOffsets.every(function (iOffset, i) {
			return sPdf.indexOf((i + 1) + " 0 obj", iOffset) === iOffset;
		});
	}

	QUnit.module("Pdf");

	QUnit.test("Aufbau einer PDF-Datei", function (assert) {
		var oPdf = new Pdf({ title: "Test", created: new Date(Date.UTC(2026, 11, 7)) });
		oPdf.text(40, 60, "Arbeitszeit Übersicht – März (ß)", { font: "bold", size: 14 });
		oPdf.line(40, 70, 555, 70);
		oPdf.addPage().text(40, 60, "Seite 2", { font: "mono", align: "right" });
		var s = oPdf.toString();
		assert.ok(s.indexOf("%PDF-1.4") === 0, "Kopf");
		assert.ok(/%%EOF\n$/.test(s), "Ende");
		assert.ok(/^[\x00-\x7f]*$/.test(s), "nur ASCII (Umlaute als Oktal-Escape)");
		assert.ok(pdfGueltig(s), "Querverweistabelle stimmt");
		assert.ok(s.indexOf("/Count 2") !== -1, "zwei Seiten");
		assert.strictEqual(oPdf.toBytes().length, s.length, "Bytes = Zeichen");
	});

	QUnit.test("Text-Kodierung (WinAnsi)", function (assert) {
		assert.strictEqual(Pdf.pdfString("Ä ö ß"), "(\\304 \\366 \\337)", "Umlaute");
		assert.strictEqual(Pdf.pdfString("a (b) \\ c"), "(a \\(b\\) \\\\ c)", "Klammern und Backslash maskiert");
		assert.strictEqual(Pdf.pdfString("– €"), "(\\226 \\200)", "Gedankenstrich und Euro");
		assert.strictEqual(Pdf.pdfString("−2:01"), "(-2:01)", "Minuszeichen → Bindestrich");
	});

	QUnit.module("Zeitauswertung");

	function text(sKey, aArgs) {
		return sKey === "zeitWochentageKurz" ? "So,Mo,Di,Mi,Do,Fr,Sa" : sKey + (aArgs ? "[" + aArgs.join("|") + "]" : "");
	}

	function erstellen(oInhalt) {
		var aBuchungen = [{ Datum: new Date(Date.UTC(2026, 10, 9)), Kommen: "07:52", Gehen: "16:31", PauseMin: 45, SollMin: 480, Hinweis: "" }];
		return Zeitauswertung.erstellen({
			person: { name: "Max Mustermann", pernr: "00001116" },
			jahr: 2026,
			monat: 11,
			daten: Zeit.monat(aBuchungen, 2026, 11, new Date(Date.UTC(2026, 11, 7))),
			konto: { GleitzeitMin: 750, Stichtag: new Date(Date.UTC(2026, 11, 4)) },
			abwesenheiten: [],
			inhalt: oInhalt,
			quelle: "Testdaten",
			erstellt: new Date(2026, 11, 7, 13, 20),
			text: text
		}).toString();
	}

	QUnit.test("Monatsauswertung mit gewähltem Inhalt", function (assert) {
		var sAlles = erstellen({ tage: true, salden: true, abwesenheiten: true });
		assert.ok(pdfGueltig(sAlles), "gültige PDF-Datei");
		assert.ok(sAlles.indexOf("zeitPdfTagesuebersicht") !== -1, "Tagesübersicht");
		assert.ok(sAlles.indexOf("zeitPdfSalden") !== -1, "Saldenentwicklung");
		assert.ok(sAlles.indexOf("zeitPdfKeineAbwesenheiten") !== -1, "Abwesenheiten (keine)");
		assert.ok(sAlles.indexOf("(07:52)") !== -1, "Buchung vom 09.11.");
		assert.ok(sAlles.indexOf("00001116") !== -1, "Personalnummer");

		var sNurSalden = erstellen({ tage: false, salden: true, abwesenheiten: false });
		assert.strictEqual(sNurSalden.indexOf("zeitPdfTagesuebersicht"), -1, "ohne Tagesübersicht");
		assert.strictEqual(sNurSalden.indexOf("zeitPdfAbwesenheiten"), -1, "ohne Abwesenheiten");
		assert.ok(sNurSalden.indexOf("zeitPdfSalden") !== -1, "mit Saldenentwicklung");
	});

	QUnit.test("Dateiname", function (assert) {
		assert.strictEqual(Zeitauswertung.dateiname(2026, 11, "00001116"), "Arbeitszeiten_2026-11_00001116.pdf");
		assert.strictEqual(Zeitauswertung.dateiname(2027, 1, "00001113"), "Arbeitszeiten_2027-01_00001113.pdf");
	});
});
