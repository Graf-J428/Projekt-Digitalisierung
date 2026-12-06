/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Urlaubsplan"
], function (Urlaubsplan) {
	"use strict";

	function d(iYear, iMonth, iDay) {
		return new Date(Date.UTC(iYear, iMonth - 1, iDay));
	}

	var aAntraege = [
		{ AntragId: "1", Pernr: "00001116", Ename: "Max Mustermann", Art: "URLAUB", Status: "G", Begda: d(2026, 12, 29), Endda: d(2026, 12, 30), Tage: "2.0", Bemerkung: "privat" },
		{ AntragId: "2", Pernr: "00001117", Ename: "Erika Beispiel", Art: "URLAUB", Status: "B", Begda: d(2026, 12, 28), Endda: d(2026, 12, 31), Tage: "4.0" },
		{ AntragId: "3", Pernr: "00001116", Ename: "Max Mustermann", Art: "HOMEOFFICE", Status: "G", Begda: d(2026, 12, 28), Endda: d(2026, 12, 28), Tage: "1.0" },
		{ AntragId: "4", Pernr: "00001112", Ename: "Paul Probe", Art: "URLAUB", Status: "Z", Begda: d(2026, 12, 28), Endda: d(2026, 12, 31), Tage: "4.0" },
		{ AntragId: "5", Pernr: "00001112", Ename: "Paul Probe", Art: "FORTBILDUNG", Status: "A", Begda: d(2026, 12, 29), Endda: d(2026, 12, 29), Tage: "1.0" }
	];

	QUnit.module("Urlaubsplan");

	QUnit.test("Kalendereintrag und Datensparsamkeit", function (assert) {
		var oEigen = Urlaubsplan.eintrag(aAntraege[0], true);
		assert.strictEqual(oEigen.bemerkung, "privat", "eigene Bemerkung sichtbar");
		assert.strictEqual(oEigen.start.getDate(), 29, "Start am ersten Tag (Ortszeit)");
		assert.strictEqual(oEigen.end.getDate(), 30, "Ende am letzten Tag");
		assert.strictEqual(oEigen.end.getHours(), 23, "bis Tagesende");
		assert.strictEqual(Urlaubsplan.eintrag(aAntraege[0], false).bemerkung, "", "fremde Bemerkung wird nicht gezeigt");
		assert.strictEqual(Urlaubsplan.eintrag(aAntraege[2], false), null, "Home-Office anderer wird nicht gezeigt");
		assert.strictEqual(Urlaubsplan.eintrag(aAntraege[2], true).kategorie, "sonstige", "eigenes Home-Office schon");
		assert.strictEqual(Urlaubsplan.eintrag(aAntraege[3], true), null, "zurückgezogen erscheint nicht");
		assert.strictEqual(Urlaubsplan.eintrag(aAntraege[4], true), null, "abgelehnt erscheint nicht");
	});

	QUnit.test("Engpässe", function (assert) {
		var aEngpaesse = Urlaubsplan.engpaesse(aAntraege, d(2026, 12, 1), d(2026, 12, 31), 2);
		assert.deepEqual(aEngpaesse.map(function (e) { return e.tag.toISOString().slice(0, 10); }), ["2026-12-29", "2026-12-30"],
			"nur Tage, an denen 2 Personen abwesend sind (Home-Office und Zurückgezogenes zählen nicht)");
		assert.deepEqual(aEngpaesse[0].namen, ["Erika Beispiel", "Max Mustermann"], "mit Namen");
		assert.strictEqual(Urlaubsplan.engpaesse(aAntraege, d(2026, 12, 1), d(2026, 12, 31), 3).length, 0, "Schwelle 3");
	});

	QUnit.test("Abwesende Personen und Woche", function (assert) {
		assert.strictEqual(Urlaubsplan.abwesendePersonen(aAntraege, d(2026, 12, 28), d(2027, 1, 3)), 2);
		assert.strictEqual(Urlaubsplan.abwesendePersonen(aAntraege, d(2026, 12, 21), d(2026, 12, 27)), 0);
		var oWoche = Urlaubsplan.woche(d(2026, 12, 6));
		assert.strictEqual(oWoche.von.toISOString().slice(0, 10), "2026-11-30", "Sonntag gehört zur Woche ab Montag");
		assert.strictEqual(oWoche.bis.toISOString().slice(0, 10), "2026-12-06");
	});

	QUnit.test("Kennzahlen", function (assert) {
		var oKpi = Urlaubsplan.kennzahlen([aAntraege[0], aAntraege[2]], { Rest: "18.0", Anspruch: "30.0" }, 2026);
		assert.strictEqual(oKpi.rest, 18);
		assert.strictEqual(oKpi.anspruch, 30);
		assert.strictEqual(oKpi.genehmigt, 2, "nur Urlaub, kein Home-Office");
		assert.strictEqual(oKpi.offenAnzahl, 0);
		assert.strictEqual(Urlaubsplan.kennzahlen([], null, 2026).rest, null, "ohne Kontingent");
	});
});
