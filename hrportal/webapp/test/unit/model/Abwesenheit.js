/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Abwesenheit",
	"de/hsrm/hrportal/model/formatter"
], function (Abwesenheit, formatter) {
	"use strict";

	function d(iYear, iMonth, iDay) {
		return new Date(Date.UTC(iYear, iMonth - 1, iDay));
	}

	QUnit.module("Abwesenheit: Feiertage und Arbeitstage");

	QUnit.test("Ostersonntag", function (assert) {
		assert.strictEqual(Abwesenheit.easterSunday(2026).toISOString().slice(0, 10), "2026-04-05");
		assert.strictEqual(Abwesenheit.easterSunday(2027).toISOString().slice(0, 10), "2027-03-28");
	});

	QUnit.test("Feiertage in Sachsen-Anhalt", function (assert) {
		assert.strictEqual(Abwesenheit.holidayName(d(2027, 1, 6)), "Heilige Drei Könige");
		assert.strictEqual(Abwesenheit.holidayName(d(2027, 3, 26)), "Karfreitag", "beweglich, von Ostern abhängig");
		assert.strictEqual(Abwesenheit.holidayName(d(2026, 10, 31)), "Reformationstag");
		assert.strictEqual(Abwesenheit.holidayName(d(2026, 12, 25)), "1. Weihnachtstag");
		assert.strictEqual(Abwesenheit.holidayName(d(2026, 11, 18)), null, "normaler Mittwoch");
	});

	QUnit.test("Arbeitstage zählen", function (assert) {
		assert.strictEqual(Abwesenheit.workdays(d(2026, 11, 18), d(2026, 11, 20)), 3, "Mi–Fr wie im Entwurf");
		assert.strictEqual(Abwesenheit.workdays(d(2027, 2, 1), d(2027, 2, 5)), 5, "eine Arbeitswoche");
		assert.strictEqual(Abwesenheit.workdays(d(2026, 12, 21), d(2026, 12, 31)), 8, "Weihnachten und Wochenenden zählen nicht");
		assert.strictEqual(Abwesenheit.workdays(d(2027, 1, 4), d(2027, 1, 8)), 4, "6.1. ist Feiertag");
		assert.strictEqual(Abwesenheit.workdays(d(2027, 2, 1), d(2027, 2, 5), true), 4.5, "halber Tag");
		assert.strictEqual(Abwesenheit.workdays(d(2026, 12, 5), d(2026, 12, 6)), 0, "nur Wochenende");
		assert.strictEqual(Abwesenheit.workdays(d(2027, 2, 5), d(2027, 2, 1)), 0, "Bis vor Von");
		assert.strictEqual(Abwesenheit.workdays(null, d(2027, 2, 1)), 0, "Von fehlt");
		assert.strictEqual(Abwesenheit.workdays(new Date(2027, 1, 1), new Date(2027, 1, 5)), 5, "Werte aus dem DatePicker (Ortszeit)");
	});

	QUnit.module("Abwesenheit: Resturlaub und Prüfung");

	var aAntraege = [
		{ Art: "URLAUB", Status: "B", Tage: "2.0", Begda: d(2026, 12, 22), Endda: d(2026, 12, 23) },
		{ Art: "URLAUB", Status: "G", Tage: "3.0", Begda: d(2026, 11, 2), Endda: d(2026, 11, 4) },
		{ Art: "HOMEOFFICE", Status: "B", Tage: "1.0", Begda: d(2026, 12, 18), Endda: d(2026, 12, 18) },
		{ Art: "URLAUB", Status: "Z", Tage: "5.0", Begda: d(2027, 2, 1), Endda: d(2027, 2, 5) }
	];

	QUnit.test("Verfügbarer Urlaub", function (assert) {
		assert.strictEqual(Abwesenheit.verfuegbarerUrlaub({ Rest: "18.0" }, aAntraege), 16,
			"Rest minus offene Urlaubsanträge; genehmigte, zurückgezogene und Home-Office zählen nicht");
		assert.strictEqual(Abwesenheit.verfuegbarerUrlaub(null, aAntraege), -2, "ohne Kontingent");
	});

	QUnit.test("Überschneidung", function (assert) {
		assert.ok(Abwesenheit.ueberschneidung(aAntraege, d(2026, 12, 23), d(2026, 12, 28)), "mit offenem Antrag");
		assert.ok(Abwesenheit.ueberschneidung(aAntraege, d(2026, 11, 4), d(2026, 11, 4)), "mit genehmigtem Antrag");
		assert.notOk(Abwesenheit.ueberschneidung(aAntraege, d(2027, 2, 2), d(2027, 2, 3)), "zurückgezogener Antrag blockiert nicht");
		assert.notOk(Abwesenheit.ueberschneidung(aAntraege, d(2027, 3, 1), d(2027, 3, 5)), "freier Zeitraum");
	});

	QUnit.test("Antrag prüfen", function (assert) {
		var oKontingent = { Rest: "18.0" };
		var fnKeys = function (o) { return o.fehler.map(function (f) { return f.key; }); };

		var oOk = Abwesenheit.pruefen({ Art: "URLAUB", Von: d(2027, 3, 1), Bis: d(2027, 3, 5) }, oKontingent, aAntraege);
		assert.deepEqual(fnKeys(oOk), [], "gültiger Antrag");
		assert.strictEqual(oOk.tage, 5, "5 Arbeitstage");

		assert.deepEqual(fnKeys(Abwesenheit.pruefen({ Art: "URLAUB" }, oKontingent, [])),
			["abwErrorVonFehlt", "abwErrorBisFehlt"], "Zeitraum fehlt");
		assert.deepEqual(fnKeys(Abwesenheit.pruefen({ Art: "URLAUB", Von: d(2027, 3, 5), Bis: d(2027, 3, 1) }, oKontingent, [])),
			["abwErrorBisVorVon"], "Bis vor Von");
		assert.deepEqual(fnKeys(Abwesenheit.pruefen({ Art: "URLAUB", Von: d(2027, 3, 6), Bis: d(2027, 3, 7) }, oKontingent, [])),
			["abwErrorKeineArbeitstage"], "nur Wochenende");
		assert.deepEqual(fnKeys(Abwesenheit.pruefen({ Art: "URLAUB", Von: d(2026, 12, 22), Bis: d(2026, 12, 22) }, oKontingent, aAntraege)),
			["abwErrorUeberschneidung"], "Überschneidung");

		var oZuViel = Abwesenheit.pruefen({ Art: "URLAUB", Von: d(2027, 4, 1), Bis: d(2027, 6, 30) }, oKontingent, aAntraege);
		assert.deepEqual(fnKeys(oZuViel), ["abwErrorZuWenigUrlaub"], "mehr als der Resturlaub wird abgelehnt");
		assert.strictEqual(oZuViel.fehler[0].args[1], 16, "nennt die verfügbaren Tage");

		assert.deepEqual(fnKeys(Abwesenheit.pruefen({ Art: "HOMEOFFICE", Von: d(2027, 4, 1), Bis: d(2027, 6, 30) }, oKontingent, aAntraege)),
			[], "Home-Office zählt nicht gegen den Urlaub");
		assert.deepEqual(fnKeys(Abwesenheit.pruefen({ Art: "URLAUB", Von: d(2028, 3, 1), Bis: d(2028, 3, 3) }, null, [])),
			["abwErrorKeinKontingent"], "kein Kontingent für das Jahr");
	});

	QUnit.module("Formatter für Abwesenheiten");

	QUnit.test("Zeitraum, Tage, Status", function (assert) {
		assert.strictEqual(formatter.dateRange(d(2026, 11, 18), d(2026, 11, 20)), "18.11. – 20.11.2026");
		assert.strictEqual(formatter.dateRange(d(2026, 11, 26), d(2026, 11, 26)), "26.11.2026", "ein Tag");
		assert.strictEqual(formatter.dateRange(d(2026, 12, 28), d(2027, 1, 2)), "28.12.2026 – 02.01.2027", "über den Jahreswechsel");
		assert.strictEqual(formatter.days("3.0"), "3");
		assert.strictEqual(formatter.days(2.5), "2,5");
		assert.strictEqual(formatter.days(""), "");
		assert.strictEqual(formatter.statusState("G"), "Success");
		assert.strictEqual(formatter.statusState("A"), "Error");
		assert.strictEqual(formatter.statusIcon("B"), "sap-icon://pending");
	});
});
