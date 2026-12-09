/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/localService/Testdatenzeitraum"
], function (Testdatenzeitraum) {
	"use strict";

	function d(iYear, iMonth, iDay) {
		return new Date(Date.UTC(iYear, iMonth - 1, iDay));
	}

	function od(iYear, iMonth, iDay) {
		return "/Date(" + d(iYear, iMonth, iDay).getTime() + ")/";
	}

	function iso(sOData) {
		return new Date(parseInt(/\((-?\d+)\)/.exec(sOData)[1], 10)).toISOString().slice(0, 10);
	}

	function buchung(sPernr, oDatum) {
		return { Pernr: sPernr, Datum: oDatum, Kommen: "08:00", Gehen: "16:30", PauseMin: 30, SollMin: 480, Hinweis: "" };
	}

	QUnit.module("Testdatenzeitraum: Testdaten in die aktuelle Woche verschieben");

	QUnit.test("Anzahl Wochen bis zur aktuellen Woche", function (assert) {
		assert.strictEqual(Testdatenzeitraum.wochen(d(2026, 12, 7)), 0, "Bezugswoche selbst");
		assert.strictEqual(Testdatenzeitraum.wochen(d(2026, 12, 13)), 0, "Sonntag der Bezugswoche");
		assert.strictEqual(Testdatenzeitraum.wochen(d(2027, 1, 18)), 6, "Montag, 18.01.2027");
		assert.strictEqual(Testdatenzeitraum.wochen(d(2027, 1, 22)), 6, "Freitag, 22.01.2027");
		assert.strictEqual(Testdatenzeitraum.wochen(d(2027, 1, 25)), 7, "Montag, 25.01.2027");
		assert.strictEqual(Testdatenzeitraum.wochen(d(2026, 11, 30)), 0, "vor der Bezugswoche: nicht zurück");
	});

	QUnit.test("Stammdaten bleiben unverschoben", function (assert) {
		assert.notOk(Testdatenzeitraum.FELDER.StammdatenSet, "Geburtstag, Eintritt usw. werden nicht verschoben");
	});

	QUnit.test("Ohne Verschiebung bleibt alles gleich", function (assert) {
		var mSets = { ZeitbuchungSet: [buchung("1", od(2026, 11, 13))] };
		Testdatenzeitraum.verschiebe(mSets, 0);
		assert.strictEqual(iso(mSets.ZeitbuchungSet[0].Datum), "2026-11-13");
	});

	QUnit.test("Zeitbuchungen: gleicher Wochentag, neue Feiertage ohne Buchung", function (assert) {
		var mSets = {
			ZeitbuchungSet: [
				buchung("1", od(2026, 11, 13)), // Fr → 25.12.2026 (1. Weihnachtstag)
				buchung("1", od(2026, 11, 16)), // Mo → 28.12.2026
				buchung("2", od(2026, 11, 20)) // Fr → 01.01.2027, dort gibt es eine Zeitkorrektur
			],
			ZeitkorrekturSet: [{ Pernr: "2", Datum: od(2026, 11, 20), EingereichtAm: od(2026, 11, 21), EntschiedenAm: null }],
			ZeitkontoSet: [{ Pernr: "1", GleitzeitMin: 10, Stichtag: od(2026, 12, 4) }]
		};
		Testdatenzeitraum.verschiebe(mSets, 6);
		var a = mSets.ZeitbuchungSet;
		assert.strictEqual(iso(a[0].Datum), "2026-12-25");
		assert.strictEqual(a[0].Kommen, "", "Feiertag: kein Kommen");
		assert.strictEqual(a[0].SollMin, 0, "Feiertag: kein Soll");
		assert.strictEqual(iso(a[1].Datum), "2026-12-28");
		assert.strictEqual(a[1].Kommen, "08:00", "normaler Tag bleibt");
		assert.strictEqual(a[2].Kommen, "08:00", "Tag mit Zeitkorrektur bleibt");
		assert.strictEqual(iso(mSets.ZeitkorrekturSet[0].Datum), "2027-01-01");
		assert.strictEqual(mSets.ZeitkorrekturSet[0].EntschiedenAm, null, "leere Werte bleiben leer");
		assert.strictEqual(iso(mSets.ZeitkontoSet[0].Stichtag), "2027-01-15");
	});

	QUnit.test("Anträge: Tage neu gezählt, genehmigter Urlaub wechselt das Kontingent-Jahr", function (assert) {
		var mSets = {
			AntragSet: [
				{ Pernr: "1", Art: "URLAUB", Status: "G", Begda: od(2026, 12, 29), Endda: od(2026, 12, 30), HalberTag: false, Tage: "2.0" },
				{ Pernr: "2", Art: "URLAUB", Status: "B", Begda: od(2026, 12, 28), Endda: od(2027, 1, 1), HalberTag: false, Tage: "4.0" }
			],
			KontingentSet: [
				{ Pernr: "1", Jahr: "2026", Anspruch: "30.0", Genommen: "12.0", Rest: "18.0" },
				{ Pernr: "1", Jahr: "2027", Anspruch: "30.0", Genommen: "0.0", Rest: "30.0" }
			]
		};
		Testdatenzeitraum.verschiebe(mSets, 6);
		var a = mSets.AntragSet, k = mSets.KontingentSet;
		assert.strictEqual(iso(a[0].Begda), "2027-02-09");
		assert.strictEqual(iso(a[0].Endda), "2027-02-10");
		assert.strictEqual(a[0].Tage, "2.0");
		assert.strictEqual(a[1].Tage, "5.0", "verschoben ohne Neujahr → 5 Arbeitstage");
		assert.deepEqual([k[0].Genommen, k[0].Rest], ["10.0", "20.0"], "2026: genehmigter Urlaub zurückgebucht");
		assert.deepEqual([k[1].Genommen, k[1].Rest], ["2.0", "28.0"], "2027: genehmigter Urlaub abgezogen");
	});
});
