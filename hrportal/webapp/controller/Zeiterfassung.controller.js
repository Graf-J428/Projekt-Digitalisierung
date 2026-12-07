/**
 * Controller der Zeiterfassung (KAN-76).
 * Regeln in model/Zeit.js, Daten über model/ZeitService.js, PDF über model/Zeitauswertung.js.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/format/DateFormat",
	"sap/m/MessageToast",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/Abwesenheit",
	"de/hsrm/hrportal/model/Zeit",
	"de/hsrm/hrportal/model/ZeitService",
	"de/hsrm/hrportal/model/Zeitauswertung",
	"de/hsrm/hrportal/model/AbwesenheitService",
	"de/hsrm/hrportal/model/StammdatenService"
], function (Controller, JSONModel, DateFormat, MessageToast, formatter, Abwesenheit, Zeit, ZeitService,
	Zeitauswertung, AbwesenheitService, StammdatenService) {
	"use strict";

	var DAY_MS = 24 * 60 * 60 * 1000;
	var STATUS = Abwesenheit.STATUS;
	var DASH = "–";

	/** Status für Salden: Farbe zusätzlich zum Vorzeichen. */
	function saldoState(iMin) {
		if (typeof iMin !== "number" || iMin === 0) {
			return "None";
		}
		return iMin > 0 ? "Success" : "Error";
	}

	/** UTC-Tag → lokale Mitternacht (für DatePicker) und zurück. */
	function toLocal(oUtcDay) {
		return new Date(oUtcDay.getUTCFullYear(), oUtcDay.getUTCMonth(), oUtcDay.getUTCDate());
	}

	function emptyForm() {
		return {
			datum: null, maxDatum: new Date(), kommen: "", gehen: "", pauseMin: 0, bemerkung: "",
			bisher: null, bisherText: "", istNeuText: "", genehmigerText: "", error: "", busy: false,
			datumState: "None", datumStateText: "", kommenState: "None", kommenStateText: "",
			gehenState: "None", gehenStateText: "", pauseState: "None", pauseStateText: "",
			bemerkungState: "None", bemerkungStateText: ""
		};
	}

	return Controller.extend("de.hsrm.hrportal.controller.Zeiterfassung", {

		formatter: formatter,

		onInit: function () {
			this.getView().setModel(new JSONModel({
				title: "", subtitle: "", busy: false, error: "",
				ownPernr: "", selectedPernr: "", selectedName: "", isOwn: true, canEdit: false,
				employees: [], monate: [],
				genehmiger: "", genehmigerPernr: "",
				export: { monat: "", tage: true, salden: true, abwesenheiten: false, busy: false, error: "" }
			}), "view");
			// "zeit": angezeigte Woche, Summen, Kennzahlen, Korrekturen der Person
			this.getView().setModel(new JSONModel({ tage: [], summe: {}, kpi: {}, korrekturen: [], wocheTitel: "" }), "zeit");
			// "sel": gewählte Zeitkorrektur
			this.getView().setModel(new JSONModel({}), "sel");
			// "form": Dialog Zeitkorrektur
			this.getView().setModel(new JSONModel(emptyForm()), "form");

			this._oMontag = Zeit.montag(new Date());
			this._aBuchungen = [];
			this._aKorrekturen = [];
			this._oKonto = null;

			this.getOwnerComponent().getRouter().getRoute("zeiterfassung")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			var oSession = oComponent.getModel("session");
			if (!oSession.getProperty("/loggedIn")) {
				return;
			}
			var oView = this._model("view");
			var bAlle = oComponent.hasPermission("zeiten.alle");
			oView.setProperty("/title", this._text("navZeiterfassung"));
			oView.setProperty("/subtitle", this._text(bAlle && !oComponent.hasPermission("zeiten.bearbeiten") ? "zeitSubtitleAlle" : "zeitSubtitle"));

			var sOwnPernr = oSession.getProperty("/pernr");
			if (!sOwnPernr) {
				oView.setProperty("/error", this._text("profilErrorNoPernr"));
				return;
			}
			oView.setProperty("/error", "");
			oView.setProperty("/ownPernr", sOwnPernr);
			oView.setProperty("/monate", this._monate());
			oView.setProperty("/export/monat", oView.getProperty("/monate")[0].key);
			oView.setProperty("/export/error", "");
			this._oMontag = Zeit.montag(this._heute());

			var oModel = oComponent.getModel();
			// Führungskraft, an die Korrekturen gehen (aus der Organisationsstruktur; das Backend ermittelt sie selbst)
			StammdatenService.getStammdaten(oModel, sOwnPernr).then(function (oData) {
				oView.setProperty("/genehmiger", oData.Org.Fuehrungskraft || "");
				oView.setProperty("/genehmigerPernr", oData.Org.FuehrungskraftPernr || "");
			}, function () {
				oView.setProperty("/genehmiger", "");
				oView.setProperty("/genehmigerPernr", "");
			});

			if (bAlle) {
				StammdatenService.getMitarbeiterListe(oModel).then(function (aList) {
					oView.setProperty("/employees", aList);
				}, function () {
					oView.setProperty("/employees", []);
				});
			}
			this._loadPerson(sOwnPernr, oSession.getProperty("/name"));
		},

		/* ===================== Laden und Anzeigen ===================== */

		/**
		 * Lädt Konto, Korrekturen und die angezeigte Woche einer Person.
		 * @param {string} sPernr Personalnummer
		 * @param {string} sName Name (für PDF)
		 * @param {string} [sSelectId] danach diese Korrektur zeigen
		 * @returns {Promise} erfüllt nach dem Laden
		 */
		_loadPerson: function (sPernr, sName, sSelectId) {
			var oView = this._model("view");
			var oModel = this.getOwnerComponent().getModel();
			var bOwn = sPernr === oView.getProperty("/ownPernr");
			oView.setProperty("/selectedPernr", sPernr);
			oView.setProperty("/selectedName", sName || "");
			oView.setProperty("/isOwn", bOwn);
			// Bearbeiten nur mit Berechtigung UND nur für die eigenen Zeiten (auch HR nicht für fremde)
			oView.setProperty("/canEdit", bOwn && this.getOwnerComponent().hasPermission("zeiten.bearbeiten"));
			oView.setProperty("/busy", true);

			return Promise.all([
				ZeitService.getKonto(oModel, sPernr),
				ZeitService.getKorrekturen(oModel, sPernr)
			]).then(function (aResults) {
				if (sPernr !== oView.getProperty("/selectedPernr")) {
					return; // inzwischen andere Person gewählt
				}
				this._oKonto = aResults[0];
				this._aKorrekturen = aResults[1];
				this._showKorrekturen(sSelectId);
				return this._loadWeek();
			}.bind(this)).catch(function () {
				oView.setProperty("/error", this._text("zeitErrorLoad"));
				oView.setProperty("/busy", false);
			}.bind(this));
		},

		/**
		 * Lädt die Buchungen der angezeigten Woche und zeigt sie an.
		 * @returns {Promise} erfüllt nach dem Laden
		 */
		_loadWeek: function () {
			var oView = this._model("view");
			var oMontag = this._oMontag;
			var sPernr = oView.getProperty("/selectedPernr");
			oView.setProperty("/busy", true);
			return ZeitService.getBuchungen(this.getOwnerComponent().getModel(), sPernr,
				oMontag, new Date(oMontag.getTime() + 6 * DAY_MS)).then(function (aBuchungen) {
				if (oMontag !== this._oMontag || sPernr !== oView.getProperty("/selectedPernr")) {
					return; // inzwischen andere Woche oder Person gewählt
				}
				this._aBuchungen = aBuchungen;
				this._render();
			}.bind(this), function () {
				oView.setProperty("/error", this._text("zeitErrorLoad"));
			}.bind(this)).finally(function () {
				oView.setProperty("/busy", false);
			});
		},

		/** Woche, Summen und Kennzahlen ins Modell "zeit" schreiben. */
		_render: function () {
			var oWoche = Zeit.woche(this._aBuchungen, this._oMontag, this._aKorrekturen, this._heute());
			var aKurz = this._text("zeitWochentageKurz").split(",");
			var oZeit = this._model("zeit");
			var s = oWoche.summe;

			oZeit.setProperty("/wocheTitel", this._text("zeitKw", [oWoche.kw]) + " · " +
				formatter.dateRange(oWoche.montag, oWoche.sonntag));
			oZeit.setProperty("/istAktuelleWoche", oWoche.montag.getTime() === Zeit.montag(this._heute()).getTime());
			oZeit.setProperty("/tage", oWoche.tage.map(function (t) {
				return {
					datum: t.datum,
					iso: t.iso,
					tagText: aKurz[t.wochentag] + " " + formatter.date(t.datum).slice(0, 6),
					kommen: t.kommen || DASH,
					gehen: t.gehen || DASH,
					pause: t.pauseMin === null ? DASH : Zeit.dauer(t.pauseMin),
					ist: t.istMin === null ? DASH : Zeit.dauer(t.istMin),
					saldo: t.saldoMin === null ? DASH : Zeit.saldo(t.saldoMin),
					saldoState: saldoState(t.saldoMin),
					hinweis: t.hinweis || t.feiertag || (t.wochenende ? this._text("zeitWochenende") : ""),
					offen: !!t.korrekturOffen,
					offenId: t.korrekturOffen ? t.korrekturOffen.AntragId : "",
					korrigierbar: t.korrigierbar,
					tooltip: this._text("zeitKorrigierenTooltip", [aKurz[t.wochentag] + " " + formatter.date(t.datum)])
				};
			}, this));
			oZeit.setProperty("/summe", {
				pause: Zeit.dauer(s.pauseMin),
				ist: Zeit.dauer(s.istMin),
				saldo: Zeit.saldo(s.saldoMin),
				saldoState: saldoState(s.saldoMin)
			});

			var k = Zeit.kennzahlen(oWoche, this._oKonto, this._aKorrekturen);
			oZeit.setProperty("/kpi", {
				istLabel: this._text("zeitKpiIst", [oWoche.kw]),
				ist: Zeit.dauer(k.istMin),
				sollText: this._text("zeitKpiIstVon", [Zeit.dauer(k.sollMin)]),
				saldoLabel: this._text("zeitKpiSaldo", [oWoche.kw]),
				saldo: Zeit.saldo(k.saldoMin),
				saldoState: saldoState(k.saldoMin),
				gleitzeit: k.gleitzeitMin === null ? DASH : Zeit.saldo(k.gleitzeitMin),
				gleitzeitState: saldoState(k.gleitzeitMin),
				gleitzeitStand: this._oKonto && this._oKonto.Stichtag
					? this._text("zeitStunden") + " · " + this._text("zeitKpiGleitzeitStand", [formatter.date(this._oKonto.Stichtag)])
					: "",
				offen: String(k.offen)
			});
		},

		/**
		 * Woche anzeigen (auch für Tests: auf eine feste Woche stellen).
		 * @param {Date} oDatum ein Tag der Woche
		 * @returns {Promise} erfüllt nach dem Laden
		 */
		showWeek: function (oDatum) {
			this._oMontag = Zeit.montag(oDatum);
			return this._loadWeek();
		},

		onPrevWeek: function () {
			this.showWeek(new Date(this._oMontag.getTime() - 7 * DAY_MS));
		},

		onNextWeek: function () {
			this.showWeek(new Date(this._oMontag.getTime() + 7 * DAY_MS));
		},

		onCurrentWeek: function () {
			this.showWeek(this._heute());
		},

		onEmployeeChange: function (oEvent) {
			if (!this.getOwnerComponent().hasPermission("zeiten.alle")) {
				return;
			}
			var oEmployee = oEvent.getParameter("selectedItem").getBindingContext("view").getObject();
			this._loadPerson(oEmployee.Pernr, oEmployee.Name);
		},

		/* ===================== Arbeitszeitänderungen ===================== */

		/**
		 * Liste der Korrekturen füllen und eine auswählen.
		 * @param {string} [sSelectId] diese Korrektur (sonst die offene, sonst die neueste)
		 */
		_showKorrekturen: function (sSelectId) {
			var aLang = this._text("zeitWochentageLang").split(",");
			this._model("zeit").setProperty("/korrekturen", this._aKorrekturen.map(function (o) {
				var oTag = Abwesenheit.toUtcDay(o.Datum);
				var aZeilen = Zeit.vergleich(o);
				return Object.assign({}, o, {
					titel: aLang[oTag.getUTCDay()] + ", " + formatter.date(o.Datum),
					vonBis: aZeilen[0].alt + " – " + aZeilen[1].alt + "  →  " + aZeilen[0].neu + " – " + aZeilen[1].neu,
					statusKurz: this._text("abwStatus" + o.Status)
				});
			}, this));
			var oOffen = this._aKorrekturen.find(function (o) {
				return o.Status === STATUS.BEANTRAGT;
			});
			this._selectKorrektur(sSelectId || (oOffen && oOffen.AntragId) || (this._aKorrekturen[0] && this._aKorrekturen[0].AntragId));
		},

		_selectKorrektur: function (sAntragId) {
			var oList = this.byId("correctionList");
			var oItem = oList.getItems().find(function (o) {
				return o.getBindingContext("zeit").getProperty("AntragId") === sAntragId;
			});
			if (oItem) {
				oList.setSelectedItem(oItem);
				this._showKorrektur(oItem.getBindingContext("zeit").getObject());
			} else {
				oList.removeSelections(true);
				this._model("sel").setData({});
			}
		},

		onKorrekturSelect: function (oEvent) {
			this._showKorrektur(oEvent.getParameter("listItem").getBindingContext("zeit").getObject());
		},

		/** Link "Korrektur in Prüfung" in der Woche → Details der Korrektur zeigen. */
		onOffenPress: function (oEvent) {
			this._selectKorrektur(oEvent.getSource().getBindingContext("zeit").getProperty("offenId"));
			var oCard = this.byId("correctionCard");
			if (oCard.getDomRef()) {
				oCard.getDomRef().scrollIntoView({ behavior: "smooth", block: "nearest" });
			}
		},

		_showKorrektur: function (oKorr) {
			var sName = oKorr.Genehmiger || this._text("zeitStatusOhneName");
			this._model("sel").setData(Object.assign({}, oKorr, {
				untertitel: this._text("zeitKorrekturSub", [oKorr.titel,
					oKorr.EingereichtAm ? formatter.date(oKorr.EingereichtAm) : DASH]),
				statusText: oKorr.Status === STATUS.ZURUECKGEZOGEN ? this._text("zeitStatusZ") : this._text("zeitStatus" + oKorr.Status, [sName]),
				vergleich: Zeit.vergleich(oKorr).map(function (z) {
					return Object.assign(z, { label: this._text("zeitFeld" + z.feld) });
				}, this)
			}));
		},

		onZurueckziehen: function () {
			var oSel = this._model("sel");
			if (!this._model("view").getProperty("/canEdit") || oSel.getProperty("/Status") !== STATUS.BEANTRAGT) {
				return;
			}
			var oView = this._model("view");
			oView.setProperty("/busy", true);
			var sId = oSel.getProperty("/AntragId");
			ZeitService.zurueckziehen(this.getOwnerComponent().getModel(), sId).then(function () {
				MessageToast.show(this._text("zeitWithdrawn"));
				return this._loadPerson(oView.getProperty("/selectedPernr"), oView.getProperty("/selectedName"), sId);
			}.bind(this), function () {
				oView.setProperty("/busy", false);
				MessageToast.show(this._text("zeitErrorSave"));
			}.bind(this));
		},

		/* ===================== Dialog Zeitkorrektur ===================== */

		onKorrekturNeu: function () {
			this._openDialog(this._heute());
		},

		onKorrigieren: function (oEvent) {
			this._openDialog(oEvent.getSource().getBindingContext("zeit").getProperty("datum"));
		},

		_getDialog: function () {
			if (!this._pDialog) {
				this._pDialog = this.loadFragment({ name: "de.hsrm.hrportal.view.fragments.ZeitkorrekturDialog" });
			}
			return this._pDialog;
		},

		/**
		 * Dialog öffnen, vorbelegt mit den bisherigen Zeiten des Tages.
		 * @param {Date} oUtcTag Tag (UTC)
		 * @returns {Promise} erfüllt, wenn der Dialog offen ist
		 */
		_openDialog: function (oUtcTag) {
			if (!this._model("view").getProperty("/canEdit")) {
				return Promise.resolve();
			}
			var oForm = this._model("form");
			var oView = this._model("view");
			oForm.setData(emptyForm());
			oForm.setProperty("/datum", toLocal(oUtcTag));
			oForm.setProperty("/genehmigerText", oView.getProperty("/genehmiger")
				? this._text("zeitDialogGenehmiger", [oView.getProperty("/genehmiger")]) : "");
			return this._getDialog().then(function (oDialog) {
				oDialog.open();
				return this._ladeBisher(true);
			}.bind(this));
		},

		/**
		 * Bisherige Buchung des gewählten Tages holen; neue Zeiten damit vorbelegen.
		 * @param {boolean} bVorbelegen Felder mit den bisherigen Werten füllen
		 */
		_ladeBisher: function (bVorbelegen) {
			var oForm = this._model("form");
			var oTag = Abwesenheit.toUtcDay(oForm.getProperty("/datum"));
			if (!oTag) {
				oForm.setProperty("/bisher", null);
				oForm.setProperty("/bisherText", "");
				return Promise.resolve();
			}
			var sIso = Zeit.iso(oTag);
			var oBekannt = this._aBuchungen.find(function (o) {
				return Zeit.iso(o.Datum) === sIso;
			});
			var pBuchung = oBekannt ? Promise.resolve(oBekannt)
				: ZeitService.getBuchungen(this.getOwnerComponent().getModel(), this._model("view").getProperty("/ownPernr"), oTag, oTag)
					.then(function (a) { return a[0] || null; }, function () { return null; });
			return pBuchung.then(function (oBuchung) {
				var iIst = oBuchung ? Zeit.istMin(oBuchung.Kommen, oBuchung.Gehen, oBuchung.PauseMin) : null;
				oForm.setProperty("/bisher", oBuchung);
				oForm.setProperty("/bisherText", iIst === null ? this._text("zeitDialogBisherKeine")
					: this._text("zeitDialogBisherText", [oBuchung.Kommen, oBuchung.Gehen, Zeit.dauer(oBuchung.PauseMin || 0), Zeit.dauer(iIst)]));
				if (bVorbelegen) {
					oForm.setProperty("/kommen", iIst === null ? "" : oBuchung.Kommen);
					oForm.setProperty("/gehen", iIst === null ? "" : oBuchung.Gehen);
					oForm.setProperty("/pauseMin", iIst === null ? 30 : (oBuchung.PauseMin || 0));
				}
				this._updateIstNeu();
			}.bind(this));
		},

		_updateIstNeu: function () {
			var oForm = this._model("form");
			var iIst = Zeit.istMin(oForm.getProperty("/kommen"), oForm.getProperty("/gehen"), parseInt(oForm.getProperty("/pauseMin"), 10) || 0);
			oForm.setProperty("/istNeuText", iIst === null || iIst < 0 ? "" : this._text("zeitDialogIstNeu", [Zeit.dauer(iIst)]));
		},

		_resetStates: function () {
			var oForm = this._model("form");
			oForm.setProperty("/error", "");
			["datum", "kommen", "gehen", "pause", "bemerkung"].forEach(function (s) {
				oForm.setProperty("/" + s + "State", "None");
				oForm.setProperty("/" + s + "StateText", "");
			});
		},

		onDialogDateChange: function () {
			this._resetStates();
			this._ladeBisher(true);
		},

		onDialogChange: function () {
			this._resetStates();
			this._updateIstNeu();
		},

		onDialogSend: function () {
			var oView = this._model("view");
			if (!oView.getProperty("/canEdit")) {
				return;
			}
			var oForm = this._model("form");
			var f = oForm.getData();
			this._resetStates();
			var oErgebnis = Zeit.pruefen({
				datum: f.datum, kommen: f.kommen, gehen: f.gehen, pauseMin: Number(f.pauseMin), bemerkung: f.bemerkung
			}, f.bisher, this._aKorrekturen, this._heute());
			if (oErgebnis.fehler.length) {
				oErgebnis.fehler.forEach(function (oFehler) {
					oForm.setProperty("/" + oFehler.feld + "State", "Error");
					oForm.setProperty("/" + oFehler.feld + "StateText", this._text(oFehler.key, oFehler.args));
				}, this);
				var oErster = oErgebnis.fehler[0];
				oForm.setProperty("/error", this._text(oErster.key, oErster.args));
				return;
			}

			var oSession = this.getOwnerComponent().getModel("session");
			var oUtcTag = Abwesenheit.toUtcDay(f.datum);
			oForm.setProperty("/busy", true);
			ZeitService.einreichen(this.getOwnerComponent().getModel(), {
				Pernr: oView.getProperty("/ownPernr"),
				Ename: oSession.getProperty("/name"),
				datum: oUtcTag,
				kommen: f.kommen,
				gehen: f.gehen,
				pauseMin: Number(f.pauseMin),
				bemerkung: f.bemerkung,
				bisher: f.bisher,
				Genehmiger: oView.getProperty("/genehmiger"),
				GenehmigerPernr: oView.getProperty("/genehmigerPernr")
			}).then(function (oNeu) {
				MessageToast.show(this._text("zeitSubmitted", [formatter.date(oUtcTag)]));
				this.byId("correctionDialog").close();
				// Woche des korrigierten Tages zeigen, neue Korrektur auswählen
				this._oMontag = Zeit.montag(oUtcTag);
				return this._loadPerson(oView.getProperty("/ownPernr"), oSession.getProperty("/name"), oNeu && oNeu.AntragId);
			}.bind(this), function () {
				oForm.setProperty("/error", this._text("zeitErrorSave"));
			}.bind(this)).finally(function () {
				oForm.setProperty("/busy", false);
			});
		},

		onDialogCancel: function () {
			this.byId("correctionDialog").close();
		},

		onDialogAfterClose: function () {
			this._model("form").setData(emptyForm());
		},

		/* ===================== PDF-Export ===================== */

		onExport: function () {
			var oView = this._model("view");
			var oExport = oView.getProperty("/export");
			if (!oExport.tage && !oExport.salden && !oExport.abwesenheiten) {
				oView.setProperty("/export/error", this._text("zeitExportNothing"));
				return;
			}
			oView.setProperty("/export/error", "");
			oView.setProperty("/export/busy", true);

			var aTeile = oExport.monat.split("-");
			var iJahr = parseInt(aTeile[0], 10), iMonat = parseInt(aTeile[1], 10);
			var oVon = new Date(Date.UTC(iJahr, iMonat - 1, 1)), oBis = new Date(Date.UTC(iJahr, iMonat, 0));
			var sPernr = oView.getProperty("/selectedPernr");
			var oModel = this.getOwnerComponent().getModel();

			Promise.all([
				ZeitService.getBuchungen(oModel, sPernr, oVon, oBis),
				oExport.abwesenheiten ? AbwesenheitService.getAntraege(oModel, sPernr) : Promise.resolve([])
			]).then(function (aResults) {
				var aAbwesenheiten = aResults[1].filter(function (o) {
					return o.Status === STATUS.GENEHMIGT && Abwesenheit.toUtcDay(o.Begda) <= oBis && Abwesenheit.toUtcDay(o.Endda) >= oVon;
				}).sort(function (a, b) {
					return a.Begda - b.Begda;
				}).map(function (o) {
					return { art: this._text("abwArt" + o.Art), von: Abwesenheit.toUtcDay(o.Begda), bis: Abwesenheit.toUtcDay(o.Endda), tage: formatter.days(o.Tage) };
				}, this);
				var oPdf = Zeitauswertung.erstellen({
					person: { name: oView.getProperty("/selectedName") || sPernr, pernr: sPernr },
					jahr: iJahr,
					monat: iMonat,
					daten: Zeit.monat(aResults[0], iJahr, iMonat, this._heute()),
					konto: this._oKonto,
					abwesenheiten: aAbwesenheiten,
					inhalt: { tage: oExport.tage, salden: oExport.salden, abwesenheiten: oExport.abwesenheiten },
					quelle: this._text(this.getOwnerComponent().getModel("ui").getProperty("/mock") ? "zeitPdfQuelleMock" : "zeitPdfQuelleSap"),
					erstellt: new Date(),
					text: this._text.bind(this)
				});
				var sName = Zeitauswertung.dateiname(iJahr, iMonat, sPernr);
				this._download(new Blob([oPdf.toBytes()], { type: "application/pdf" }), sName);
				MessageToast.show(this._text("zeitExportDone", [sName]));
			}.bind(this)).catch(function () {
				oView.setProperty("/export/error", this._text("zeitExportError"));
			}.bind(this)).finally(function () {
				oView.setProperty("/export/busy", false);
			});
		},

		/**
		 * Datei im Browser herunterladen. Eigene Methode, damit Tests sie ersetzen können.
		 * @param {Blob} oBlob Inhalt
		 * @param {string} sName Dateiname
		 */
		_download: function (oBlob, sName) {
			var sUrl = URL.createObjectURL(oBlob);
			var oLink = document.createElement("a");
			oLink.href = sUrl;
			oLink.download = sName;
			document.body.appendChild(oLink);
			oLink.click();
			document.body.removeChild(oLink);
			setTimeout(function () {
				URL.revokeObjectURL(sUrl);
			}, 1000);
		},

		/** Die letzten 12 Monate für den Export, neuester zuerst: { key: "2026-11", text: "November 2026" }. */
		_monate: function () {
			var oHeute = this._heute();
			var aMonate = [];
			for (var i = 0; i < 12; i++) {
				var oTag = new Date(Date.UTC(oHeute.getUTCFullYear(), oHeute.getUTCMonth() - i, 1));
				var iMonat = oTag.getUTCMonth() + 1;
				aMonate.push({
					key: oTag.getUTCFullYear() + "-" + (iMonat < 10 ? "0" : "") + iMonat,
					text: this._text("zeitMonat" + iMonat) + " " + oTag.getUTCFullYear()
				});
			}
			return aMonate;
		},

		/* ===================== Hilfsfunktionen ===================== */

		/** Heute als UTC-Tag. */
		_heute: function () {
			return Abwesenheit.toUtcDay(new Date());
		},

		_model: function (sName) {
			return this.getView().getModel(sName);
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
