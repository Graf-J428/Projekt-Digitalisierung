/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Zeit"
], function (Zeit) {
	"use strict";

	function tag(iMonat, iTag) {
		return new Date(Date.UTC(2026, iMonat - 1, iTag));
	}

	// Woche aus dem Entwurf (KW 46, Max Mustermann)
	var aBuchungen = [
		{ Datum: tag(11, 9), Kommen: "07:52", Gehen: "16:31", PauseMin: 45, SollMin: 480, Hinweis: "" },
		{ Datum: tag(11, 10), Kommen: "08:05", Gehen: "17:10", PauseMin: 30, SollMin: 480, Hinweis: "" },
		{ Datum: tag(11, 11), Kommen: "07:45", Gehen: "16:00", PauseMin: 45, SollMin: 480, Hinweis: "" },
		{ Datum: tag(11, 12), Kommen: "08:00", Gehen: "16:45", PauseMin: 45, SollMin: 480, Hinweis: "" },
		{ Datum: tag(11, 13), Kommen: "07:30", Gehen: "13:30", PauseMin: 0, SollMin: 480, Hinweis: "Gleitzeit-Abbau" },
		{ Datum: tag(11, 4), Kommen: "", Gehen: "", PauseMin: 0, SollMin: 0, Hinweis: "Urlaub" }
	];
	var aKorrekturen = [
		{ AntragId: "K1", Datum: tag(11, 11), Status: "B", KommenAlt: "07:45", GehenAlt: "16:00", PauseAltMin: 45,
			KommenNeu: "07:45", GehenNeu: "17:15", PauseNeuMin: 45 },
		{ AntragId: "K2", Datum: tag(11, 6), Status: "G" }
	];
	var oHeute = tag(12, 7);

	QUnit.module("Zeit – Umrechnung");

	QUnit.test("Uhrzeiten, Dauer und Saldo", function (assert) {
		assert.strictEqual(Zeit.toMin("07:52"), 472);
		assert.strictEqual(Zeit.toMin("7:05"), 425, "einstellige Stunde");
		assert.strictEqual(Zeit.toMin("24:00"), null, "ungültig");
		assert.strictEqual(Zeit.toMin(""), null, "leer");
		assert.strictEqual(Zeit.fromMin(425), "07:05");
		assert.strictEqual(Zeit.dauer(474), "7:54");
		assert.strictEqual(Zeit.dauer(2279), "37:59", "mehr als 24 Stunden");
		assert.strictEqual(Zeit.saldo(35), "+0:35");
		assert.strictEqual(Zeit.saldo(-121), "−2:01", "echtes Minuszeichen");
		assert.strictEqual(Zeit.saldo(0), "±0:00");
		assert.strictEqual(Zeit.istMin("07:52", "16:31", 45), 474);
		assert.strictEqual(Zeit.istMin("", "16:31", 45), null);
	});

	QUnit.test("Kalenderwoche und Montag", function (assert) {
		assert.strictEqual(Zeit.kw(tag(11, 11)), 46);
		assert.strictEqual(Zeit.kw(new Date(Date.UTC(2027, 0, 3))), 53, "3.1.2027 gehört noch zu KW 53/2026");
		assert.strictEqual(Zeit.kw(new Date(Date.UTC(2027, 0, 4))), 1);
		assert.strictEqual(Zeit.iso(Zeit.montag(tag(11, 15))), "2026-11-09", "Sonntag → Montag davor");
		assert.strictEqual(Zeit.iso(Zeit.montag(tag(11, 9))), "2026-11-09");
	});

	QUnit.module("Zeit – Woche und Monat");

	QUnit.test("Woche wie im Entwurf (KW 46)", function (assert) {
		var oWoche = Zeit.woche(aBuchungen, tag(11, 12), aKorrekturen, oHeute);
		assert.strictEqual(oWoche.kw, 46);
		assert.strictEqual(oWoche.tage.length, 7, "Montag bis Sonntag");
		assert.strictEqual(Zeit.dauer(oWoche.summe.istMin), "37:59", "Ist");
		assert.strictEqual(Zeit.dauer(oWoche.summe.pauseMin), "2:45", "Pause");
		assert.strictEqual(Zeit.dauer(oWoche.summe.sollMin), "40:00", "Soll");
		assert.strictEqual(Zeit.saldo(oWoche.summe.saldoMin), "−2:01", "Saldo");
		assert.ok(oWoche.tage[2].korrekturOffen, "Mittwoch: Korrektur in Prüfung");
		assert.notOk(oWoche.tage[2].korrigierbar, "… dann nicht noch einmal korrigierbar");
		assert.ok(oWoche.tage[0].korrigierbar, "Montag korrigierbar");
		assert.notOk(oWoche.tage[5].korrigierbar, "Samstag ohne Buchung nicht korrigierbar");
		assert.strictEqual(oWoche.tage[5].saldoMin, null, "Wochenende ohne Saldo");
	});

	QUnit.test("Zukunft und Urlaub", function (assert) {
		var oWoche = Zeit.woche([], tag(12, 9), [], oHeute);
		assert.ok(oWoche.tage[0].korrigierbar, "heute (Montag) korrigierbar");
		assert.notOk(oWoche.tage[1].korrigierbar, "morgen nicht");
		assert.strictEqual(oWoche.tage[1].saldoMin, null, "Zukunft ohne Saldo");
		var oUrlaub = Zeit.woche(aBuchungen, tag(11, 4), [], oHeute).tage[2];
		assert.strictEqual(oUrlaub.hinweis, "Urlaub");
		assert.strictEqual(oUrlaub.saldoMin, null, "Urlaub: kein Minus");
	});

	QUnit.test("Kennzahlen", function (assert) {
		var oWoche = Zeit.woche(aBuchungen, tag(11, 9), aKorrekturen, oHeute);
		var k = Zeit.kennzahlen(oWoche, { GleitzeitMin: 750 }, aKorrekturen);
		assert.strictEqual(k.gleitzeitMin, 750);
		assert.strictEqual(k.offen, 1, "nur beantragte Korrekturen zählen");
		assert.strictEqual(Zeit.kennzahlen(oWoche, null, []).gleitzeitMin, null, "ohne Konto");
	});

	QUnit.test("Monat mit Saldenentwicklung je Kalenderwoche", function (assert) {
		var oMonat = Zeit.monat(aBuchungen, 2026, 11, oHeute);
		assert.strictEqual(oMonat.tage.length, 30, "November hat 30 Tage");
		assert.deepEqual(oMonat.wochen.map(function (w) { return w.kw; }), [44, 45, 46, 47, 48, 49]);
		var oKw46 = oMonat.wochen[2];
		assert.strictEqual(Zeit.saldo(oKw46.saldoMin), "−2:01");
		assert.strictEqual(oMonat.wochen[oMonat.wochen.length - 1].kumuliertMin, oMonat.summe.saldoMin, "kumuliert = Monatssaldo");
	});

	QUnit.module("Zeit – Prüfung einer Korrektur");

	var oBisher = { Kommen: "07:48", Gehen: "16:23", PauseMin: 30 };
	function pruefe(oAenderung) {
		var oKorr = Object.assign({ datum: tag(11, 16), kommen: "07:48", gehen: "17:00", pauseMin: 30, bemerkung: "Meeting" }, oAenderung);
		return Zeit.pruefen(oKorr, oBisher, aKorrekturen, oHeute).fehler.map(function (o) { return o.key; });
	}

	QUnit.test("Gültige Korrektur", function (assert) {
		assert.deepEqual(pruefe({}), []);
		assert.strictEqual(Zeit.pruefen({ datum: tag(11, 16), kommen: "07:48", gehen: "17:00", pauseMin: 30, bemerkung: "x" }, oBisher, [], oHeute).istMin, 522);
	});

	QUnit.test("Regeln", function (assert) {
		assert.deepEqual(pruefe({ datum: tag(12, 8) }), ["zeitErrorZukunft"], "nicht in der Zukunft");
		assert.deepEqual(pruefe({ datum: tag(11, 11) }), ["zeitErrorSchonOffen"], "nicht doppelt");
		assert.deepEqual(pruefe({ datum: null }), ["zeitErrorDatumFehlt"]);
		assert.deepEqual(pruefe({ gehen: "07:00" }), ["zeitErrorGehenVorKommen"]);
		assert.deepEqual(pruefe({ kommen: "25:00" }), ["zeitErrorZeitFehlt"]);
		assert.deepEqual(pruefe({ gehen: "16:23" }), ["zeitErrorUnveraendert"], "wie bisher");
		assert.deepEqual(pruefe({ bemerkung: "  " }), ["zeitErrorBegruendungFehlt"], "Begründung Pflicht");
	});

	QUnit.test("Arbeitszeitgesetz", function (assert) {
		assert.deepEqual(pruefe({ pauseMin: 15 }), ["zeitErrorPause"], "über 6 h: 30 Minuten Pause");
		assert.deepEqual(pruefe({ gehen: "17:45" }), ["zeitErrorPause"], "über 9 h: 45 Minuten Pause");
		assert.deepEqual(pruefe({ gehen: "17:45", pauseMin: 45 }), [], "über 9 h mit 45 Minuten Pause");
		assert.deepEqual(pruefe({ gehen: "19:00", pauseMin: 45 }), ["zeitErrorMax10h"], "höchstens 10 h");
		assert.deepEqual(pruefe({ kommen: "08:00", gehen: "14:00", pauseMin: 0 }), [], "genau 6 h ohne Pause");
	});

	QUnit.module("Zeit – Genehmigungen");

	QUnit.test("Vergleich bisher/neu und Antragsform", function (assert) {
		var aZeilen = Zeit.vergleich(aKorrekturen[0]);
		assert.deepEqual(aZeilen.map(function (z) { return z.feld; }), ["kommen", "gehen", "pause", "ist"]);
		assert.strictEqual(aZeilen[1].alt + " → " + aZeilen[1].neu, "16:00 → 17:15");
		assert.notOk(aZeilen[0].geaendert, "Kommen unverändert");
		assert.ok(aZeilen[3].geaendert, "Ist geändert");
		assert.strictEqual(aZeilen[3].neu, "8:45");

		var oAntrag = Zeit.alsAntrag(Object.assign({ Pernr: "00001116", GenehmigerPernr: "00001112" }, aKorrekturen[0]));
		assert.strictEqual(oAntrag.Art, "ZEITKORREKTUR");
		assert.strictEqual(oAntrag.Begda, oAntrag.Endda, "ein Tag");
		assert.strictEqual(oAntrag.GenehmigerPernr, "00001112", "geht an die Führungskraft");
	});
});
