/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Verzeichnis"
], function (Verzeichnis) {
	"use strict";

	var aEintraege = [
		{ Pernr: "00001116", Vorna: "Max", Nachn: "Mustermann", Plstx: "Sachbearbeiter Vertrieb 1", Orgtx: "Vertrieb", Status: "A" },
		{ Pernr: "00001112", Vorna: "Paul", Nachn: "Probe", Plstx: "Leiter Vertrieb", Orgtx: "Vertrieb", Status: "A" },
		{ Pernr: "00001113", Vorna: "Hanna", Nachn: "Test", Plstx: "Leiterin Personalabteilung", Orgtx: "Personalabteilung", Status: "A" },
		{ Pernr: "00001121", Vorna: "Jonas", Nachn: "Wolf", Plstx: "Sachbearbeiter Entgelt", Orgtx: "Personalabteilung", Status: "H" }
	];

	function namen(a) {
		return a.map(function (o) { return o.Vorna + " " + o.Nachn; });
	}

	QUnit.module("Verzeichnis");

	QUnit.test("Suche und Filter", function (assert) {
		assert.deepEqual(namen(Verzeichnis.filtern(aEintraege, { suche: "probe" })), ["Paul Probe"], "Nachname, ohne Groß-/Kleinschreibung");
		assert.deepEqual(namen(Verzeichnis.filtern(aEintraege, { suche: "max muster" })), ["Max Mustermann"], "mehrere Wörter");
		assert.deepEqual(namen(Verzeichnis.filtern(aEintraege, { suche: "00001113" })), ["Hanna Test"], "Personalnummer");
		assert.deepEqual(namen(Verzeichnis.filtern(aEintraege, { suche: "leiter" })), ["Paul Probe", "Hanna Test"], "Planstelle");
		assert.deepEqual(namen(Verzeichnis.filtern(aEintraege, { org: "Personalabteilung" })), ["Hanna Test", "Jonas Wolf"], "Organisationseinheit");
		assert.deepEqual(namen(Verzeichnis.filtern(aEintraege, { org: "Personalabteilung", status: "H" })), ["Jonas Wolf"], "Einheit und Status");
		assert.strictEqual(Verzeichnis.filtern(aEintraege, {}).length, 4, "ohne Filter alle");
		assert.strictEqual(Verzeichnis.filtern(aEintraege, { suche: "gibtsnicht" }).length, 0, "kein Treffer");
	});

	QUnit.test("Organisationseinheiten für den Filter", function (assert) {
		assert.deepEqual(Verzeichnis.organisationseinheiten(aEintraege), ["Personalabteilung", "Vertrieb"]);
	});

	QUnit.test("Datenschutz: keine privaten Felder im Verzeichnis", function (assert) {
		var aPrivatGeladen = Verzeichnis.FELDER.filter(function (s) {
			return Verzeichnis.PRIVATE_FELDER.indexOf(s) !== -1;
		});
		assert.deepEqual(aPrivatGeladen, [], "Abgefragte Felder enthalten keine Privatanschrift, Bankverbindung oder Daten zur Person");
	});
});
