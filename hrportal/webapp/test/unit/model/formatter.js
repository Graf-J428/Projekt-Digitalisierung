/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/formatter"
], function (formatter) {
	"use strict";

	QUnit.module("Formatter");

	QUnit.test("Datum deutsch anzeigen", function (assert) {
		assert.strictEqual(formatter.date("2026-01-01"), "01.01.2026", "JSON-Testdaten (ISO)");
		assert.strictEqual(formatter.date("1980-02-29"), "29.02.1980", "Schalttag bleibt erhalten");
		assert.strictEqual(formatter.date("/Date(1767225600000)/"), "01.01.2026", "OData V2");
		assert.strictEqual(formatter.date(new Date(Date.UTC(2026, 11, 31))), "31.12.2026", "Date-Objekt");
		assert.strictEqual(formatter.date(""), "", "leer");
		assert.strictEqual(formatter.date(null), "", "null");
		assert.strictEqual(formatter.date("kein Datum"), "", "ungültig");
	});

	QUnit.test("IBAN maskiert anzeigen", function (assert) {
		assert.strictEqual(formatter.maskIban("DE89370400440532013000"), "DE•• •••• •••• •••• ••30 00", "wie im Entwurf");
		assert.strictEqual(formatter.maskIban("de89 3704 0044 0532 0130 00"), "DE•• •••• •••• •••• ••30 00", "mit Leerzeichen und klein");
		assert.notOk(/3704|0532/.test(formatter.maskIban("DE89370400440532013000")), "mittlere Stellen nicht sichtbar");
		assert.strictEqual(formatter.maskIban(""), "", "leer");
		assert.strictEqual(formatter.maskIban("DE12"), "", "zu kurz");
	});

	QUnit.test("Initialen und Straße", function (assert) {
		assert.strictEqual(formatter.initials("Max", "Mustermann"), "MM");
		assert.strictEqual(formatter.initials(" erika ", "beispiel"), "EB");
		assert.strictEqual(formatter.initials("", ""), "");
		assert.strictEqual(formatter.street("Musterstraße", "12"), "Musterstraße 12");
		assert.strictEqual(formatter.street("Musterstraße", ""), "Musterstraße");
	});
});
