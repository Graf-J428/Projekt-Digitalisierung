/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Genehmigung"
], function (Genehmigung) {
	"use strict";

	var aAntraege = [
		{ AntragId: "1", Pernr: "00001116", Status: "B", GenehmigerPernr: "00001112", Art: "URLAUB", Tage: "2.0" },
		{ AntragId: "2", Pernr: "00001117", Status: "B", GenehmigerPernr: "00001112", Art: "URLAUB", Tage: "4.0" },
		{ AntragId: "3", Pernr: "00001112", Status: "B", GenehmigerPernr: "", Art: "URLAUB", Tage: "4.0" },
		{ AntragId: "4", Pernr: "00001116", Status: "G", GenehmigerPernr: "00001112", Art: "URLAUB", Tage: "3.0" },
		{ AntragId: "5", Pernr: "00001113", Status: "B", GenehmigerPernr: "", Art: "URLAUB", Tage: "5.0" }
	];

	function ids(a) {
		return a.map(function (o) { return o.AntragId; });
	}

	QUnit.module("Genehmigung");

	QUnit.test("Welche Anträge darf wer entscheiden?", function (assert) {
		assert.deepEqual(ids(Genehmigung.offeneFuer(aAntraege, "00001112", false)), ["1", "2"],
			"Führungskraft: nur offene Anträge der direkt Unterstellten, nicht der eigene");
		assert.deepEqual(ids(Genehmigung.offeneFuer(aAntraege, "00001113", true)), ["1", "2", "3"],
			"Personalabteilung: alle offenen, aber nicht der eigene (Vier-Augen-Prinzip)");
		assert.deepEqual(ids(Genehmigung.offeneFuer(aAntraege, "00001116", false)), [],
			"Mitarbeiter ohne Team: nichts");
	});

	QUnit.test("Entscheidung prüfen", function (assert) {
		assert.deepEqual(Genehmigung.pruefen(aAntraege[0], true, "", "00001112"), [], "Genehmigen ohne Kommentar ist erlaubt");
		assert.deepEqual(Genehmigung.pruefen(aAntraege[0], false, "Teamtermin", "00001112"), [], "Ablehnen mit Kommentar");
		assert.deepEqual(Genehmigung.pruefen(aAntraege[0], false, "   ", "00001112"), ["genErrorBegruendungFehlt"],
			"Ablehnen ohne Kommentar wird verhindert");
		assert.deepEqual(Genehmigung.pruefen(aAntraege[2], true, "", "00001112"), ["genErrorEigenerAntrag"],
			"eigener Antrag kann nicht selbst genehmigt werden");
		assert.deepEqual(Genehmigung.pruefen(aAntraege[3], true, "", "00001112"), ["genErrorNichtOffen"],
			"bereits entschiedener Antrag");
		assert.deepEqual(Genehmigung.pruefen(null, true, "", "00001112"), ["genErrorKeinAntrag"], "kein Antrag gewählt");
	});

	QUnit.test("Resturlaub danach", function (assert) {
		assert.strictEqual(Genehmigung.restDanach({ Rest: "18.0" }, [aAntraege[0]]), 16, "offener Antrag ist schon abgezogen");
		assert.strictEqual(Genehmigung.restDanach(null, [aAntraege[0]]), null, "ohne Kontingent");
	});
});
