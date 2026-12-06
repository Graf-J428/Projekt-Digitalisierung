/**
 * Controller der Seite "Meine Daten" (KAN-103/KAN-104).
 * Lädt beim Öffnen die Stammdaten des angemeldeten Benutzers.
 * Mit der Berechtigung "profil.alle" (Personalabteilung) kann eine andere Person gewählt werden.
 * Woher die Daten kommen, regelt model/StammdatenService.js.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/StammdatenService"
], function (Controller, JSONModel, formatter, StammdatenService) {
	"use strict";

	return Controller.extend("de.hsrm.hrportal.controller.MeineDaten", {

		formatter: formatter,

		onInit: function () {
			// "view": Zustand der Seite und Seitenkopf (Fragment PageHeader)
			this.getView().setModel(new JSONModel({
				title: "",
				eyebrow: "",
				busy: false,
				error: "",
				isOwn: true,
				selectedPernr: "",
				employees: []
			}), "view");
			// "stammdaten": angezeigte Person (Org, Person, Anschrift, Bank)
			this.getView().setModel(new JSONModel({}), "stammdaten");

			this.getOwnerComponent().getRouter().getRoute("meineDaten")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			var oSession = oComponent.getModel("session");
			// Ohne Login nichts laden – die Component leitet zum Login um
			if (!oSession.getProperty("/loggedIn")) {
				return;
			}

			// Beim Öffnen immer zuerst die eigenen Daten zeigen
			var sOwnPernr = oSession.getProperty("/pernr");
			if (!sOwnPernr) {
				this._showError(this._text("profilErrorNoPernr"));
				return;
			}

			if (oComponent.hasPermission("profil.alle")) {
				StammdatenService.getMitarbeiterListe(oComponent.getModel()).then(function (aList) {
					this._viewModel().setProperty("/employees", aList);
				}.bind(this), function () {
					this._viewModel().setProperty("/employees", []);
				}.bind(this));
			}

			this._load(sOwnPernr);
		},

		/**
		 * Auswahl einer anderen Person (nur sichtbar mit "profil.alle").
		 */
		onEmployeeChange: function (oEvent) {
			var sPernr = oEvent.getParameter("selectedItem").getKey();
			// Zusätzliche Sicherung im Frontend; die eigentliche Prüfung macht das Backend (KAN-102)
			if (!this.getOwnerComponent().hasPermission("profil.alle")) {
				return;
			}
			this._load(sPernr);
		},

		/**
		 * Lädt die Stammdaten einer Person und passt Titel und Hinweise an.
		 * @param {string} sPernr Personalnummer
		 */
		_load: function (sPernr) {
			var oView = this._viewModel();
			var sOwnPernr = this.getOwnerComponent().getModel("session").getProperty("/pernr");
			var bOwn = sPernr === sOwnPernr;

			oView.setProperty("/busy", true);
			oView.setProperty("/error", "");
			oView.setProperty("/selectedPernr", sPernr);
			oView.setProperty("/isOwn", bOwn);

			return StammdatenService.getStammdaten(this.getOwnerComponent().getModel(), sPernr).then(function (oData) {
				this.getView().getModel("stammdaten").setData(oData);
				var sName = oData.Person.Vorna + " " + oData.Person.Nachn;
				oView.setProperty("/title", bOwn ? this._text("navMeineDaten") : this._text("profilTitleOther", [sName]));
				oView.setProperty("/eyebrow", this._text("profilEyebrow"));
			}.bind(this), function () {
				this.getView().getModel("stammdaten").setData({});
				this._showError(this._text("profilErrorLoad"));
			}.bind(this)).finally(function () {
				oView.setProperty("/busy", false);
			});
		},

		_showError: function (sText) {
			var oView = this._viewModel();
			oView.setProperty("/title", this._text("navMeineDaten"));
			oView.setProperty("/eyebrow", "");
			oView.setProperty("/error", sText);
			oView.setProperty("/busy", false);
		},

		_viewModel: function () {
			return this.getView().getModel("view");
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
