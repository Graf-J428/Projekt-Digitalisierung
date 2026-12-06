/**
 * Controller der Seite "Abwesenheiten" (KAN-72).
 * Regeln (Arbeitstage, Resturlaub, Überschneidung) stehen in model/Abwesenheit.js,
 * der Datenzugriff in model/AbwesenheitService.js – hier nur das Zusammenspiel mit der Oberfläche.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/core/format/DateFormat",
	"sap/m/MessageToast",
	"sap/m/MessageBox",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/Abwesenheit",
	"de/hsrm/hrportal/model/AbwesenheitService",
	"de/hsrm/hrportal/model/StammdatenService"
], function (Controller, JSONModel, Filter, FilterOperator, DateFormat, MessageToast, MessageBox,
	formatter, Abwesenheit, AbwesenheitService, StammdatenService) {
	"use strict";

	var oDateTimeFormat = DateFormat.getDateTimeInstance({ pattern: "dd.MM.yyyy, HH:mm" });

	function emptyForm() {
		return {
			Art: "URLAUB",
			Von: null,
			Bis: null,
			HalberTag: false,
			Bemerkung: "",
			calcText: "",
			error: "",
			vonState: "None",
			vonStateText: "",
			bisState: "None",
			bisStateText: ""
		};
	}

	return Controller.extend("de.hsrm.hrportal.controller.Abwesenheiten", {

		formatter: formatter,

		onInit: function () {
			var oToday = new Date();
			oToday.setHours(0, 0, 0, 0);
			this.getView().setModel(new JSONModel({
				title: "",
				subtitle: "",
				busy: false,
				error: "",
				isOwn: true,
				selectedPernr: "",
				selectedName: "",
				employees: [],
				genehmiger: "",
				genehmigerPernr: "",
				restText: "",
				listTitle: "",
				statusFilter: "",
				minDate: oToday
			}), "view");
			this.getView().setModel(new JSONModel(emptyForm()), "form");
			// "abw": geladene Anträge und Kontingente der angezeigten Person
			this.getView().setModel(new JSONModel({ antraege: [], kontingente: {} }), "abw");
			// "sel": ausgewählter Antrag für den Genehmigungsablauf
			this.getView().setModel(new JSONModel({}), "sel");

			this.getOwnerComponent().getRouter().getRoute("abwesenheiten")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			var oSession = oComponent.getModel("session");
			if (!oSession.getProperty("/loggedIn")) {
				return;
			}
			var oView = this._model("view");
			oView.setProperty("/title", this._text("navAbwesenheiten"));
			oView.setProperty("/subtitle", this._text("abwSubtitle"));

			var sOwnPernr = oSession.getProperty("/pernr");
			if (!sOwnPernr) {
				oView.setProperty("/error", this._text("profilErrorNoPernr"));
				return;
			}
			oView.setProperty("/error", "");
			this._model("form").setData(emptyForm());

			var oModel = oComponent.getModel();
			// Genehmigende Führungskraft der angemeldeten Person (aus der Organisationsstruktur)
			StammdatenService.getStammdaten(oModel, sOwnPernr).then(function (oData) {
				oView.setProperty("/genehmiger", oData.Org.Fuehrungskraft || "");
				oView.setProperty("/genehmigerPernr", oData.Org.FuehrungskraftPernr || "");
			}, function () {
				oView.setProperty("/genehmiger", "");
				oView.setProperty("/genehmigerPernr", "");
			});

			if (oComponent.hasPermission("urlaub.alle")) {
				StammdatenService.getMitarbeiterListe(oModel).then(function (aList) {
					oView.setProperty("/employees", aList);
				}, function () {
					oView.setProperty("/employees", []);
				});
			}

			this._load(sOwnPernr, oSession.getProperty("/name"));
		},

		/* ===================== Laden und Anzeigen ===================== */

		/**
		 * Lädt Anträge und Kontingente (dieses und nächstes Jahr) einer Person.
		 * @param {string} sPernr Personalnummer
		 * @param {string} sName Name für die Überschrift
		 * @param {string} [sSelectId] diesen Antrag danach im Genehmigungsablauf zeigen
		 * @returns {Promise} erfüllt nach dem Laden
		 */
		_load: function (sPernr, sName, sSelectId) {
			var oView = this._model("view");
			var oModel = this.getOwnerComponent().getModel();
			var sOwnPernr = this.getOwnerComponent().getModel("session").getProperty("/pernr");
			var iJahr = new Date().getFullYear();
			var bOwn = sPernr === sOwnPernr;

			oView.setProperty("/busy", true);
			oView.setProperty("/selectedPernr", sPernr);
			oView.setProperty("/selectedName", sName || "");
			oView.setProperty("/isOwn", bOwn);
			oView.setProperty("/listTitle", bOwn ? this._text("abwListTitleOwn") : this._text("abwListTitleOther", [sName]));

			return Promise.all([
				AbwesenheitService.getAntraege(oModel, sPernr),
				AbwesenheitService.getKontingent(oModel, sPernr, iJahr),
				AbwesenheitService.getKontingent(oModel, sPernr, iJahr + 1)
			]).then(function (aResults) {
				var mKontingente = {};
				mKontingente[iJahr] = aResults[1];
				mKontingente[iJahr + 1] = aResults[2];
				this._model("abw").setData({ antraege: aResults[0], kontingente: mKontingente });
				this._applyStatusFilter();

				// Im Genehmigungsablauf: gewünschten, sonst den neuesten offenen, sonst den neuesten Antrag zeigen
				var aAntraege = aResults[0];
				var oSelect = aAntraege.find(function (o) { return o.AntragId === sSelectId; }) ||
					aAntraege.find(function (o) { return o.Status === Abwesenheit.STATUS.BEANTRAGT; }) ||
					aAntraege[0];
				this._select(oSelect);
				this._updateCalculation();
			}.bind(this), function () {
				oView.setProperty("/error", this._text("abwErrorLoad"));
			}.bind(this)).finally(function () {
				oView.setProperty("/busy", false);
			});
		},

		/**
		 * Füllt den Genehmigungsablauf für einen Antrag (Entwurf: Eingereicht → Prüfung → Entscheidung → SAP).
		 * @param {object} [oAntrag] Antrag oder nichts
		 */
		_select: function (oAntrag) {
			var oSel = this._model("sel");
			if (!oAntrag) {
				oSel.setData({});
				return;
			}
			var S = Abwesenheit.STATUS;
			var bOwn = this._model("view").getProperty("/isOwn");
			var sDecided = oAntrag.EntschiedenAm ? oDateTimeFormat.format(oAntrag.EntschiedenAm) : "";
			var sGenehmiger = oAntrag.Genehmiger || "–";
			var aSteps = [{
				title: this._text("abwStepEingereicht"),
				sub: (oAntrag.EingereichtAm ? oDateTimeFormat.format(oAntrag.EingereichtAm) + " · " : "") +
					(bOwn ? this._text("abwStepVonIhnen") : this._model("view").getProperty("/selectedName")),
				icon: "sap-icon://sys-enter-2",
				color: "Positive"
			}];

			if (oAntrag.Status === S.ZURUECKGEZOGEN) {
				aSteps.push({ title: this._text("abwStepZurueckgezogen"), sub: "", icon: "sap-icon://undo", color: "Neutral" });
			} else {
				var bOpen = oAntrag.Status === S.BEANTRAGT;
				aSteps.push({
					title: this._text(bOpen ? "abwStepPruefungAktuell" : "abwStepPruefung"),
					sub: sGenehmiger,
					icon: bOpen ? "sap-icon://pending" : "sap-icon://sys-enter-2",
					color: bOpen ? "Default" : "Positive"
				});
				if (oAntrag.Status === S.ABGELEHNT) {
					aSteps.push({
						title: this._text("abwStepAbgelehnt"),
						sub: [sDecided, oAntrag.Begruendung ? this._text("abwStepBegruendung", [oAntrag.Begruendung]) : ""].filter(Boolean).join(" · "),
						icon: "sap-icon://error",
						color: "Negative"
					});
				} else {
					aSteps.push({
						title: this._text(oAntrag.Status === S.GENEHMIGT ? "abwStepGenehmigt" : "abwStepEntscheidung"),
						sub: oAntrag.Status === S.GENEHMIGT ? sDecided : this._text("abwStepEntscheidungHint"),
						icon: oAntrag.Status === S.GENEHMIGT ? "sap-icon://sys-enter-2" : "sap-icon://circle-task",
						color: oAntrag.Status === S.GENEHMIGT ? "Positive" : "NonInteractive"
					});
					aSteps.push({
						title: this._text("abwStepSap"),
						sub: this._text("abwStepSapHint"),
						icon: oAntrag.Status === S.GENEHMIGT ? "sap-icon://sys-enter-2" : "sap-icon://circle-task",
						color: oAntrag.Status === S.GENEHMIGT ? "Positive" : "NonInteractive"
					});
				}
			}

			oSel.setData({
				AntragId: oAntrag.AntragId,
				Status: oAntrag.Status,
				summary: this._text("abwProcessSummary", [
					this.formatArt(oAntrag.Art),
					formatter.dateRange(oAntrag.Begda, oAntrag.Endda),
					formatter.days(oAntrag.Tage)
				]),
				steps: aSteps
			});
		},

		onShowRequest: function (oEvent) {
			this._select(oEvent.getSource().getBindingContext("abw").getObject());
		},

		onStatusFilter: function () {
			this._applyStatusFilter();
		},

		_applyStatusFilter: function () {
			var sStatus = this._model("view").getProperty("/statusFilter");
			var oBinding = this.byId("requestTable").getBinding("items");
			if (oBinding) {
				oBinding.filter(sStatus ? [new Filter("Status", FilterOperator.EQ, sStatus)] : []);
			}
		},

		/**
		 * Personalabteilung: Anträge einer anderen Person ansehen (nur lesen).
		 */
		onEmployeeChange: function (oEvent) {
			if (!this.getOwnerComponent().hasPermission("urlaub.alle")) {
				return;
			}
			var oItem = oEvent.getParameter("selectedItem");
			var oEmployee = oItem.getBindingContext("view").getObject();
			this._load(oEmployee.Pernr, oEmployee.Name);
		},

		/* ===================== Neuer Antrag ===================== */

		onFormChange: function () {
			var oForm = this._model("form");
			oForm.setProperty("/error", "");
			["von", "bis"].forEach(function (s) {
				oForm.setProperty("/" + s + "State", "None");
				oForm.setProperty("/" + s + "StateText", "");
			});
			this._updateCalculation();
		},

		/**
		 * Rechnet Arbeitstage und Resturlaub neu und schreibt die Hinweise unter dem Zeitraum.
		 */
		_updateCalculation: function () {
			var oForm = this._model("form").getData();
			var oView = this._model("view");
			var aAntraege = this._model("abw").getProperty("/antraege");
			var oVon = Abwesenheit.toUtcDay(oForm.Von);
			var iJahr = oVon ? oVon.getUTCFullYear() : new Date().getFullYear();
			var oKontingent = this._model("abw").getProperty("/kontingente/" + iJahr);
			var fVerfuegbar = Abwesenheit.verfuegbarerUrlaub(oKontingent, aAntraege);
			var fTage = Abwesenheit.workdays(oForm.Von, oForm.Bis, oForm.HalberTag);

			if (oKontingent) {
				var fOffen = (parseFloat(oKontingent.Rest) || 0) - fVerfuegbar;
				oView.setProperty("/restText", this._text("abwRestText", [String(iJahr), formatter.days(oKontingent.Rest), formatter.days(fOffen)]));
			} else {
				oView.setProperty("/restText", this._text("abwRestUnbekannt", [String(iJahr)]));
			}

			var sCalc = "";
			if (fTage > 0) {
				sCalc = this._text(fTage === 1 ? "abwCalcEinTag" : "abwCalcTage", [formatter.days(fTage)]);
				if (oForm.Art === "URLAUB" && oKontingent) {
					sCalc += " · " + this._text("abwCalcRestDanach", [formatter.days(fVerfuegbar - fTage)]);
				}
			}
			this._model("form").setProperty("/calcText", sCalc);
		},

		onSubmit: function () {
			var oComponent = this.getOwnerComponent();
			if (!oComponent.hasPermission("urlaub.beantragen") || !this._model("view").getProperty("/isOwn")) {
				return;
			}
			var oFormModel = this._model("form");
			var oForm = oFormModel.getData();
			var aAntraege = this._model("abw").getProperty("/antraege");
			var oVon = Abwesenheit.toUtcDay(oForm.Von);
			var oKontingent = oVon ? this._model("abw").getProperty("/kontingente/" + oVon.getUTCFullYear()) : null;

			var oResult = Abwesenheit.pruefen(oForm, oKontingent, aAntraege);
			if (oResult.fehler.length) {
				var oFirst = oResult.fehler[0];
				var sText = this._text(oFirst.key, (oFirst.args || []).map(function (v) {
					return typeof v === "number" ? formatter.days(v) : v;
				}));
				oFormModel.setProperty("/" + oFirst.feld + "State", "Error");
				oFormModel.setProperty("/" + oFirst.feld + "StateText", sText);
				oFormModel.setProperty("/error", sText);
				return;
			}

			var oSession = oComponent.getModel("session");
			var oView = this._model("view");
			oView.setProperty("/busy", true);
			AbwesenheitService.einreichen(oComponent.getModel(), {
				Pernr: oSession.getProperty("/pernr"),
				Ename: oSession.getProperty("/name"),
				Art: oForm.Art,
				Von: oForm.Von,
				Bis: oForm.Bis,
				HalberTag: oForm.HalberTag,
				Tage: oResult.tage,
				Bemerkung: oForm.Bemerkung,
				Genehmiger: oView.getProperty("/genehmiger"),
				GenehmigerPernr: oView.getProperty("/genehmigerPernr")
			}).then(function (oCreated) {
				MessageToast.show(this._text("abwSubmitted", [oView.getProperty("/genehmiger") || "–"]));
				oFormModel.setData(emptyForm());
				return this._load(oSession.getProperty("/pernr"), oSession.getProperty("/name"), oCreated && oCreated.AntragId);
			}.bind(this), function () {
				oView.setProperty("/busy", false);
				oFormModel.setProperty("/error", this._text("abwErrorSubmit"));
			}.bind(this));
		},

		/* ===================== Zurückziehen ===================== */

		onWithdraw: function () {
			var oSel = this._model("sel").getData();
			if (oSel.Status !== Abwesenheit.STATUS.BEANTRAGT || !this._model("view").getProperty("/isOwn")) {
				return;
			}
			var sConfirm = this._text("abwWithdrawConfirmButton");
			MessageBox.confirm(this._text("abwWithdrawConfirm", [oSel.summary]), {
				title: this._text("abwWithdraw"),
				actions: [sConfirm, MessageBox.Action.CANCEL],
				emphasizedAction: sConfirm,
				onClose: function (sAction) {
					if (sAction === sConfirm) {
						this._withdraw(oSel.AntragId);
					}
				}.bind(this)
			});
		},

		_withdraw: function (sAntragId) {
			var oSession = this.getOwnerComponent().getModel("session");
			var oView = this._model("view");
			oView.setProperty("/busy", true);
			AbwesenheitService.zurueckziehen(this.getOwnerComponent().getModel(), sAntragId).then(function () {
				MessageToast.show(this._text("abwWithdrawn"));
				return this._load(oSession.getProperty("/pernr"), oSession.getProperty("/name"), sAntragId);
			}.bind(this), function () {
				oView.setProperty("/busy", false);
				MessageBox.error(this._text("abwErrorWithdraw"));
			}.bind(this));
		},

		/* ===================== Formatter mit Texten ===================== */

		formatArt: function (sArt) {
			return sArt ? this._text("abwArt" + sArt) : "";
		},

		formatStatus: function (sStatus) {
			return sStatus ? this._text("abwStatus" + sStatus) : "";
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
