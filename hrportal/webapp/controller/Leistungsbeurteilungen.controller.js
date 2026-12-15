/**
 * Controller der Leistungsbeurteilungen (KAN-108).
 * Regeln in model/Leistung.js, Daten über model/LeistungService.js, PDF über model/Beurteilungsbericht.js.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/format/DateFormat",
	"sap/m/MessageToast",
	"sap/m/MessageBox",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/Leistung",
	"de/hsrm/hrportal/model/LeistungService",
	"de/hsrm/hrportal/model/Beurteilungsbericht"
], function (Controller, JSONModel, DateFormat, MessageToast, MessageBox, formatter, Leistung, LeistungService, Beurteilungsbericht) {
	"use strict";

	var STATUS = Leistung.STATUS;
	var ICON = { erledigt: "sap-icon://sys-enter-2", aktuell: "sap-icon://circle-task-2", offen: "sap-icon://circle-task" };
	// Gesprächstermine sind Zeitpunkte (UTC wie im Backend); ohne Umrechnung anzeigen
	var oTerminFormat = DateFormat.getDateTimeInstance({ pattern: "dd.MM.yyyy, HH:mm", UTC: true });

	return Controller.extend("de.hsrm.hrportal.controller.Leistungsbeurteilungen", {

		formatter: formatter,

		onInit: function () {
			this.getView().setModel(new JSONModel({
				title: "", subtitle: "", busy: false, saving: false, error: "", fehler: "",
				ownPernr: "", selectedPernr: "", selectedName: "", isOwn: true, canEdit: false,
				fremdText: "", verborgenText: "", personen: [],
				rueckblickState: "None", rueckblickStateText: ""
			}), "view");
			// "lb": angezeigte Beurteilung (aufbereitet), Schritte, Punkte, frühere Beurteilungen
			this.getView().setModel(new JSONModel({}), "lb");
			this._aBeurteilungen = [];
			this.getOwnerComponent().getRouter().getRoute("leistungsbeurteilungen")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			var oSession = oComponent.getModel("session");
			if (!oSession.getProperty("/loggedIn")) {
				return;
			}
			var oView = this._model("view");
			oView.setProperty("/title", this._text("navLeistungsbeurteilungen"));
			oView.setProperty("/subtitle", "");
			var sOwnPernr = oSession.getProperty("/pernr");
			if (!sOwnPernr) {
				oView.setProperty("/error", this._text("profilErrorNoPernr"));
				return;
			}
			oView.setProperty("/error", "");
			oView.setProperty("/ownPernr", sOwnPernr);
			var aEigene = [{ Pernr: sOwnPernr, Name: this._text("lbMeine") }];
			oView.setProperty("/personen", aEigene);

			var bAlle = oComponent.hasPermission("leistung.alle");
			if (bAlle || oComponent.hasPermission("leistung.team")) {
				LeistungService.getPersonen(oComponent.getModel(), sOwnPernr, bAlle).then(function (aListe) {
					oView.setProperty("/personen", aEigene.concat(aListe));
				}, function () {
					oView.setProperty("/personen", aEigene);
				});
			}
			this.showPerson(sOwnPernr, oSession.getProperty("/name"));
		},

		/* ===================== Laden und Anzeigen ===================== */

		/**
		 * Lädt die Beurteilungen einer Person und zeigt die aktuelle an (öffentlich für Tests).
		 * @param {string} sPernr Personalnummer
		 * @param {string} sName Name
		 * @returns {Promise} erfüllt nach dem Laden
		 */
		showPerson: function (sPernr, sName) {
			var oView = this._model("view");
			var oModel = this.getOwnerComponent().getModel();
			var bOwn = sPernr === oView.getProperty("/ownPernr");
			// Jeder Ladevorgang bekommt eine Nummer: Antworten älterer Vorgänge werden verworfen (Personenwechsel)
			var iLauf = this._iLauf = (this._iLauf || 0) + 1;
			var fnAktuell = function () {
				return iLauf === this._iLauf;
			}.bind(this);
			oView.setProperty("/selectedPernr", sPernr);
			oView.setProperty("/selectedName", sName || "");
			oView.setProperty("/isOwn", bOwn);
			oView.setProperty("/fremdText", bOwn ? "" : this._text("lbFremdInfo", [sName]));
			oView.setProperty("/verborgenText", this._text("lbVerborgenInfo", [sName]));
			oView.setProperty("/canEdit", false);
			oView.setProperty("/busy", true);
			this._resetFehler();
			this._model("lb").setData({});

			return LeistungService.getBeurteilungen(oModel, sPernr).then(function (aBeurteilungen) {
				var oAktuelle = Leistung.aktuelle(aBeurteilungen);
				var pPunkte = oAktuelle ? LeistungService.getPunkte(oModel, oAktuelle.BeurteilungId) : Promise.resolve([]);
				return pPunkte.then(function (aPunkte) {
					if (!fnAktuell()) {
						return; // inzwischen andere Person gewählt
					}
					oView.setProperty("/error", "");
					this._aBeurteilungen = aBeurteilungen;
					this._render(oAktuelle, aPunkte, bOwn);
				}.bind(this));
			}.bind(this)).catch(function () {
				if (fnAktuell()) {
					oView.setProperty("/error", this._text("lbErrorLoad"));
				}
			}.bind(this)).finally(function () {
				if (fnAktuell()) {
					oView.setProperty("/busy", false);
				}
			});
		},

		/** Beurteilung ins Modell "lb" schreiben – nur, was die angemeldete Person sehen darf. */
		_render: function (oB, aPunkte, bOwn) {
			var oView = this._model("view");
			var oLb = this._model("lb");
			var aFrueher = Leistung.fruehere(this._aBeurteilungen, oB).map(function (o) {
				return Object.assign({}, o, {
					sub: this._text("lbFrueherSub", [formatter.date(o.AbgeschlossenAm)]),
					tooltip: this._text("lbPdfTooltip", [o.Jahr])
				});
			}, this);
			if (!oB) {
				oView.setProperty("/title", this._text("navLeistungsbeurteilungen"));
				oLb.setData({ frueher: aFrueher, ziele: [], kompetenzen: [] });
				return;
			}
			var oAnsicht = Leistung.ansicht(oB, aPunkte, bOwn);
			oView.setProperty("/title", this._text("lbTitel", [oB.Jahr]));
			oView.setProperty("/subtitle", bOwn ? "" : oB.Ename);
			oView.setProperty("/canEdit", Leistung.kannBearbeiten(oB, bOwn, this.getOwnerComponent().hasPermission("leistung.bearbeiten")));

			oLb.setData({
				BeurteilungId: oB.BeurteilungId,
				Jahr: oB.Jahr,
				Status: oB.Status,
				Abgegeben: !!oB.Abgegeben,
				abgegebenText: oB.Abgegeben ? this._text("lbAbgegebenInfo", [formatter.date(oB.AbgegebenAm)]) : "",
				Rueckblick: oAnsicht.rueckblick,
				verborgen: oAnsicht.verborgen,
				schritte: this._schritte(oB),
				zieleTitel: this._text("lbZiele", [oB.Jahr]),
				ziele: oAnsicht.ziele.map(function (o) {
					return Object.assign(o, {
						gewichtText: this._text("lbGewichtung", [o.GewichtProz || 0]),
						fortschrittText: this._text("lbFortschritt", [o.fortschritt])
					});
				}, this),
				kompetenzen: oAnsicht.kompetenzen,
				gesamt: oAnsicht.gesamt,
				offenText: "",
				Fuehrungskraft: oB.Fuehrungskraft || "",
				FuehrungskraftPlstx: oB.FuehrungskraftPlstx || "",
				fkInitialen: Leistung.initialen(oB.Fuehrungskraft),
				terminText: oB.GespraechAm
					? this._text("lbGespraechTermin", [oB.GespraechOrt
						? this._text("lbGespraechOrt", [oTerminFormat.format(oB.GespraechAm), oB.GespraechOrt])
						: oTerminFormat.format(oB.GespraechAm)])
					: this._text("lbGespraechOffen"),
				frueher: aFrueher
			});
			this._updateOffen();
		},

		/** Ablauf mit Texten und Symbolen. */
		_schritte: function (oB) {
			return Leistung.schritte(oB).map(function (s) {
				var sSub;
				switch (s.status) {
					case STATUS.ZIELE:
						sSub = s.zustand === "erledigt" ? this._text("lbSubZErledigt", [formatter.date(oB.ZieleAm)]) : this._text("lbSubZOffen");
						break;
					case STATUS.SELBST:
						if (s.zustand === "erledigt" || oB.Abgegeben) {
							sSub = this._text("lbSubSErledigt", [formatter.date(oB.AbgegebenAm)]);
						} else {
							sSub = s.zustand === "aktuell" ? this._text("lbSubSAktuell", [formatter.date(oB.FaelligAm)]) : this._text("lbSubSOffen");
						}
						break;
					case STATUS.GESPRAECH:
						sSub = oB.GespraechAm ? this._text("lbSubG", [oTerminFormat.format(oB.GespraechAm)]) : this._text("lbSubGOffen");
						break;
					default:
						sSub = s.zustand === "erledigt" ? this._text("lbSubAErledigt", [formatter.date(oB.AbgeschlossenAm)]) : this._text("lbSubAOffen");
				}
				var sTitel = this._text("lbSchritt" + s.status);
				return {
					status: s.status,
					zustand: s.zustand,
					icon: ICON[s.zustand],
					titel: s.zustand === "aktuell" ? sTitel + " " + this._text("lbAktuell") : sTitel,
					zustandText: sTitel,
					sub: sSub
				};
			}, this);
		},

		/** Text "x von y Punkten noch nicht bewertet" nach jeder Auswahl neu. */
		_updateOffen: function () {
			var oLb = this._model("lb");
			var iGesamt = oLb.getProperty("/gesamt") || 0;
			var iOffen = Leistung.offen(this._punkte());
			oLb.setProperty("/offenText", iOffen
				? this._text("lbOffen", [iOffen, iGesamt])
				: this._text("lbAlleBewertet", [iGesamt]));
		},

		/** Aktuelle Auswahl als Punkte { PunktId, Einschaetzung }. */
		_punkte: function () {
			var oLb = this._model("lb");
			return (oLb.getProperty("/ziele") || []).concat(oLb.getProperty("/kompetenzen") || []).map(function (o) {
				return { PunktId: o.PunktId, Einschaetzung: Leistung.ausIndex(o.index) };
			});
		},

		onPersonChange: function (oEvent) {
			var oComponent = this.getOwnerComponent();
			var oItem = oEvent.getParameter("selectedItem");
			if (!oItem) {
				return;
			}
			var oPerson = oItem.getBindingContext("view").getObject();
			var bOwn = oPerson.Pernr === this._model("view").getProperty("/ownPernr");
			if (!bOwn && !oComponent.hasPermission("leistung.team") && !oComponent.hasPermission("leistung.alle")) {
				return;
			}
			this.showPerson(oPerson.Pernr, bOwn ? oComponent.getModel("session").getProperty("/name") : oPerson.Name);
		},

		/* ===================== Selbsteinschätzung ===================== */

		onRate: function () {
			this._resetFehler();
			this._updateOffen();
		},

		onReviewChange: function () {
			this._resetFehler();
		},

		onEntwurf: function () {
			this._speichern(false);
		},

		onAbgeben: function () {
			if (!this._model("view").getProperty("/canEdit")) {
				return;
			}
			this._resetFehler();
			var aFehler = Leistung.pruefenAbgabe(this._punkte(), this._model("lb").getProperty("/Rueckblick"));
			if (aFehler.length) {
				var oView = this._model("view");
				oView.setProperty("/fehler", aFehler.map(function (o) {
					return this._text(o.key, o.args);
				}, this).join(" "));
				var oRueckblick = aFehler.find(function (o) { return o.feld === "rueckblick"; });
				if (oRueckblick) {
					oView.setProperty("/rueckblickState", "Error");
					oView.setProperty("/rueckblickStateText", this._text(oRueckblick.key, oRueckblick.args));
				}
				return;
			}
			var sJa = this._text("lbAbgebenJa");
			MessageBox.confirm(this._text("lbAbgebenFrage"), {
				title: this._text("lbAbgebenTitel"),
				actions: [sJa, MessageBox.Action.CANCEL],
				emphasizedAction: sJa,
				onClose: function (sAction) {
					if (sAction === sJa) {
						this._speichern(true);
					}
				}.bind(this)
			});
		},

		/**
		 * Speichert Einschätzungen und Rückblick (Entwurf oder Abgabe) und lädt danach neu.
		 * @param {boolean} bAbgeben abgeben
		 * @returns {Promise} erfüllt nach dem Speichern
		 */
		_speichern: function (bAbgeben) {
			var oView = this._model("view");
			if (!oView.getProperty("/canEdit")) {
				return Promise.resolve();
			}
			var oLb = this._model("lb");
			oView.setProperty("/saving", true);
			return LeistungService.speichern(this.getOwnerComponent().getModel(), oLb.getProperty("/BeurteilungId"),
				this._punkte(), oLb.getProperty("/Rueckblick"), bAbgeben).then(function () {
				MessageToast.show(this._text(bAbgeben ? "lbAbgegebenToast" : "lbEntwurfGespeichert"));
				return this.showPerson(oView.getProperty("/selectedPernr"), oView.getProperty("/selectedName"));
			}.bind(this), function () {
				MessageToast.show(this._text("lbErrorSave"));
			}.bind(this)).finally(function () {
				oView.setProperty("/saving", false);
			});
		},

		_resetFehler: function () {
			var oView = this._model("view");
			oView.setProperty("/fehler", "");
			oView.setProperty("/rueckblickState", "None");
			oView.setProperty("/rueckblickStateText", "");
		},

		/* ===================== Frühere Beurteilungen ===================== */

		onPdf: function (oEvent) {
			var oB = oEvent.getSource().getBindingContext("lb").getObject();
			var bMock = !!this.getOwnerComponent().getModel("ui").getProperty("/mock");
			return LeistungService.getPunkte(this.getOwnerComponent().getModel(), oB.BeurteilungId).then(function (aPunkte) {
				var oPdf = Beurteilungsbericht.erstellen({
					beurteilung: oB,
					punkte: aPunkte,
					quelle: this._text(bMock ? "zeitPdfQuelleMock" : "zeitPdfQuelleSap"),
					erstellt: new Date(),
					text: this._text.bind(this)
				});
				this._download(new Blob([oPdf.toBytes()], { type: "application/pdf" }), Beurteilungsbericht.dateiname(oB.Jahr, oB.Pernr));
			}.bind(this)).catch(function () {
				MessageToast.show(this._text("lbPdfError"));
			}.bind(this));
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

		/* ===================== Hilfsfunktionen ===================== */

		_model: function (sName) {
			return this.getView().getModel(sName);
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
