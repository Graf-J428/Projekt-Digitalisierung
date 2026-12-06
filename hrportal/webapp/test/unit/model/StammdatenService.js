/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/StammdatenService"
], function (StammdatenService) {
	"use strict";

	QUnit.module("StammdatenService");

	QUnit.test("Satz aus SAP (flach) wird in die Struktur der Seite umgewandelt", function (assert) {
		var oEintritt = new Date(Date.UTC(2026, 0, 1));
		var oResult = StammdatenService.toViewData({
			Pernr: "00001116",
			Plstx: "Sachbearbeiter Vertrieb 1", Orgtx: "Vertrieb", Eintt: oEintritt, Fuehrungskraft: "Paul Probe",
			Anred: "Herr", Vorna: "Max", Nachn: "Mustermann", Gbdat: oEintritt, Gbort: "Magdeburg", Natio: "deutsch", Famst: "ledig",
			Stras: "Musterstraße", Hsnmr: "12", Pstlz: "39104", Ort01: "Magdeburg", Land1: "Deutschland", AdrBegda: oEintritt,
			Emftx: "Max Mustermann", Iban: "DE89370400440532013000", Banka: "Commerzbank", Zweck: "Hauptbankverbindung", BankBegda: oEintritt
		});

		assert.strictEqual(oResult.Pernr, "00001116", "Personalnummer");
		assert.strictEqual(oResult.Org.Fuehrungskraft, "Paul Probe", "Org: Führungskraft");
		assert.strictEqual(oResult.Org.Eintt, oEintritt, "Org: Eintritt bleibt ein Datum");
		assert.strictEqual(oResult.Person.Vorna, "Max", "Person: Vorname");
		assert.strictEqual(oResult.Anschrift.Ort01, "Magdeburg", "Anschrift: Ort");
		assert.strictEqual(oResult.Anschrift.Begda, oEintritt, "Anschrift: gültig ab aus AdrBegda");
		assert.strictEqual(oResult.Bank.Iban, "DE89370400440532013000", "Bank: IBAN (maskiert wird erst in der Anzeige)");
		assert.strictEqual(oResult.Bank.Begda, oEintritt, "Bank: gültig ab aus BankBegda");
	});
});
