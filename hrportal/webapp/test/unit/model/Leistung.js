/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/model/Leistung",
	"de/hsrm/hrportal/model/Pdf",
	"de/hsrm/hrportal/model/Beurteilungsbericht"
], function (Leistung, Pdf, Beurteilungsbericht) {
	"use strict";

	var oEntwurf = { BeurteilungId: "LB2026-00001116", Jahr: "2026", Status: "S", Abgegeben: false, Rueckblick: "Mein Entwurf" };
	var oAbgegeben = { BeurteilungId: "LB2026-00001117", Jahr: "2026", Status: "G", Abgegeben: true, Rueckblick: "Lief gut." };
	var aPunkte = [
		{ PunktId: "P3", PunktNr: 3, Typ: "K", Titel: "Zusammenarbeit", Einschaetzung: 3 },
		{ PunktId: "P1", PunktNr: 1, Typ: "Z", Titel: "Ziel A", GewichtProz: 60, FortschrittProz: 80, Einschaetzung: 4 },
		{ PunktId: "P2", PunktNr: 2, Typ: "Z", Titel: "Ziel B", GewichtProz: 40, FortschrittProz: 130, Einschaetzung: 0 }
	];

	QUnit.module("Leistung");

	QUnit.test("Aktuelle und frühere Beurteilungen", function (assert) {
		var a = [
			{ BeurteilungId: "2024", Jahr: "2024", Status: "A" },
			{ BeurteilungId: "2026", Jahr: "2026", Status: "S" },
			{ BeurteilungId: "2025", Jahr: "2025", Status: "A" }
		];
		assert.strictEqual(Leistung.aktuelle(a).BeurteilungId, "2026", "neueste offene");
		assert.deepEqual(Leistung.fruehere(a, Leistung.aktuelle(a)).map(function (o) { return o.Jahr; }), ["2025", "2024"], "abgeschlossene, neueste zuerst");
		var aAlleFertig = [a[0], a[2]];
		assert.strictEqual(Leistung.aktuelle(aAlleFertig).Jahr, "2025", "alle abgeschlossen → neueste");
		assert.deepEqual(Leistung.fruehere(aAlleFertig, Leistung.aktuelle(aAlleFertig)).map(function (o) { return o.Jahr; }), ["2024"], "aktuelle nicht doppelt");
		assert.strictEqual(Leistung.aktuelle([]), null, "keine");
	});

	QUnit.test("Ablauf", function (assert) {
		function zustaende(sStatus) {
			return Leistung.schritte({ Status: sStatus }).map(function (s) { return s.zustand; });
		}
		assert.deepEqual(zustaende("S"), ["erledigt", "aktuell", "offen", "offen"], "Selbsteinschätzung");
		assert.deepEqual(zustaende("G"), ["erledigt", "erledigt", "aktuell", "offen"], "Gespräch");
		assert.deepEqual(zustaende("A"), ["erledigt", "erledigt", "erledigt", "erledigt"], "abgeschlossen");
		assert.deepEqual(Leistung.schritte({ Status: "S" }).map(function (s) { return s.status; }), ["Z", "S", "G", "A"], "Reihenfolge");
	});

	QUnit.test("Bearbeiten nur eigene, mit Berechtigung, vor der Abgabe", function (assert) {
		assert.ok(Leistung.kannBearbeiten(oEntwurf, true, true), "eigene im Schritt Selbsteinschätzung");
		assert.notOk(Leistung.kannBearbeiten(oEntwurf, false, true), "fremde (Führungskraft/HR) nie");
		assert.notOk(Leistung.kannBearbeiten(oEntwurf, true, false), "ohne leistung.bearbeiten");
		assert.notOk(Leistung.kannBearbeiten(oAbgegeben, true, true), "nach der Abgabe");
		assert.notOk(Leistung.kannBearbeiten(Object.assign({}, oEntwurf, { Abgegeben: true }), true, true), "abgegeben, Status noch S");
		assert.notOk(Leistung.kannBearbeiten(Object.assign({}, oEntwurf, { Status: "Z" }), true, true), "vor der Zielvereinbarung");
		assert.notOk(Leistung.kannBearbeiten(null, true, true), "keine Beurteilung");
	});

	QUnit.test("Ansicht: eigene Beurteilung", function (assert) {
		var o = Leistung.ansicht(oEntwurf, aPunkte, true);
		assert.notOk(o.verborgen, "nichts verborgen");
		assert.strictEqual(o.rueckblick, "Mein Entwurf", "eigener Entwurf sichtbar");
		assert.deepEqual(o.ziele.map(function (p) { return p.PunktId; }), ["P1", "P2"], "Ziele nach PunktNr");
		assert.deepEqual(o.kompetenzen.map(function (p) { return p.PunktId; }), ["P3"], "Kompetenzen");
		assert.deepEqual(o.ziele.map(function (p) { return p.index; }), [3, -1], "Auswahl-Index (-1 = keine)");
		assert.strictEqual(o.ziele[1].fortschritt, 100, "Fortschritt höchstens 100 %");
		assert.strictEqual(o.offen, 1, "ein Punkt offen");
		assert.strictEqual(o.gesamt, 3, "drei Punkte");
		assert.strictEqual(aPunkte[0].PunktId, "P3", "Eingabe nicht verändert");
	});

	QUnit.test("Datenschutz: fremder Entwurf ohne Selbsteinschätzung und Rückblick", function (assert) {
		var o = Leistung.ansicht(oEntwurf, aPunkte, false);
		assert.ok(o.verborgen, "verborgen");
		assert.strictEqual(o.rueckblick, "", "kein Rückblick");
		assert.ok(o.ziele.concat(o.kompetenzen).every(function (p) {
			return p.Einschaetzung === 0 && p.index === -1;
		}), "keine Einschätzung");
		assert.strictEqual(o.ziele[0].Titel, "Ziel A", "vereinbarte Ziele bleiben sichtbar");

		var oNachAbgabe = Leistung.ansicht(oAbgegeben, aPunkte, false);
		assert.notOk(oNachAbgabe.verborgen, "nach der Abgabe sichtbar");
		assert.strictEqual(oNachAbgabe.rueckblick, "Lief gut.", "Rückblick");
		assert.strictEqual(oNachAbgabe.ziele[0].Einschaetzung, 4, "Einschätzung");
	});

	QUnit.test("Prüfung vor der Abgabe", function (assert) {
		function keys(a) {
			return a.map(function (o) { return o.key; });
		}
		var aAlle = [{ Einschaetzung: 1 }, { Einschaetzung: 4 }];
		assert.deepEqual(Leistung.pruefenAbgabe(aAlle, "Rückblick"), [], "vollständig");
		assert.deepEqual(keys(Leistung.pruefenAbgabe([{ Einschaetzung: 0 }, { Einschaetzung: 2 }], "x")), ["lbFehlerOffen1"], "ein Punkt offen");
		assert.deepEqual(Leistung.pruefenAbgabe([{ Einschaetzung: 0 }, { Einschaetzung: 5 }], "x")[0].args, [2], "ungültiger Wert zählt als offen");
		assert.deepEqual(keys(Leistung.pruefenAbgabe(aAlle, "   ")), ["lbFehlerRueckblick"], "Rückblick fehlt");
		assert.deepEqual(keys(Leistung.pruefenAbgabe(aAlle, new Array(2002).join("x"))), ["lbFehlerRueckblickLang"], "Rückblick zu lang");
	});

	QUnit.test("Hilfsfunktionen", function (assert) {
		assert.deepEqual([-1, 0, 3, 4].map(Leistung.ausIndex), [0, 1, 4, 0], "Index → Einschätzung");
		assert.strictEqual(Leistung.gewichtung(aPunkte.filter(function (p) { return p.Typ === "Z"; })), 100, "Gewichtung");
		assert.strictEqual(Leistung.initialen("Paul Probe"), "PP", "Initialen");
		assert.strictEqual(Leistung.initialen(""), "", "ohne Name");
	});

	QUnit.module("Beurteilungsbericht");

	function text(sKey, aArgs) {
		return sKey + (aArgs ? "[" + aArgs.join("|") + "]" : "");
	}

	QUnit.test("Abgeschlossene Beurteilung als PDF", function (assert) {
		var oPdf = Beurteilungsbericht.erstellen({
			beurteilung: {
				BeurteilungId: "LB2025-00001116", Pernr: "00001116", Ename: "Max Mustermann", Jahr: "2025", Status: "A",
				Abgegeben: true, Rueckblick: "Erster Absatz.\nZweiter Absatz.", Fuehrungskraft: "Paul Probe",
				AbgeschlossenAm: new Date(Date.UTC(2025, 11, 12))
			},
			punkte: [
				{ PunktId: "P1", PunktNr: 1, Typ: "Z", Titel: "Umsatz halten", GewichtProz: 100, FortschrittProz: 90, Einschaetzung: 3, Ergebnis: 2 },
				{ PunktId: "P2", PunktNr: 2, Typ: "K", Titel: "Zusammenarbeit", Einschaetzung: 4, Ergebnis: 0 }
			],
			quelle: "Testdaten",
			erstellt: new Date(2026, 11, 9, 10, 0),
			text: text
		});
		var s = oPdf.toString();
		assert.ok(s.indexOf("%PDF-1.4") === 0 && /%%EOF\n$/.test(s), "PDF-Datei");
		assert.ok(s.indexOf("(lbPdfTitel[2025])") !== -1, "Titel mit Jahr");
		assert.ok(s.indexOf("(Umsatz halten)") !== -1, "Ziel");
		assert.ok(s.indexOf("(lbSkala3)") !== -1 && s.indexOf("(lbSkala2)") !== -1, "Selbsteinschätzung und Ergebnis");
		assert.ok(s.indexOf("(Zweiter Absatz.)") !== -1, "Rückblick mit Absätzen");
		assert.ok(s.indexOf("lbPdfStand[12.12.2025|09.12.2026|Testdaten]") !== -1, "Abschluss, Erstellung, Quelle");
		assert.strictEqual(Beurteilungsbericht.dateiname("2025", "00001116"), "Leistungsbeurteilung_2025_00001116.pdf", "Dateiname");
	});

	QUnit.test("Zeilenumbruch", function (assert) {
		var oPdf = new Pdf();
		var aZeilen = Beurteilungsbericht._umbrechen(oPdf, "eins zwei drei vier fünf sechs sieben", 60, { size: 10 });
		assert.ok(aZeilen.length > 1, "bricht um");
		assert.strictEqual(aZeilen.join(" "), "eins zwei drei vier fünf sechs sieben", "kein Wort verloren");
	});
});
