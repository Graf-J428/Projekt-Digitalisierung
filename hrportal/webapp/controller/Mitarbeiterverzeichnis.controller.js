/**
 * Controller des Mitarbeiterverzeichnisses (KAN-74).
 * Lädt alle Einträge einmal und filtert im Browser (kleines Verzeichnis).
 * Regeln in model/Verzeichnis.js, Daten über model/VerzeichnisService.js.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/m/library",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/Verzeichnis",
	"de/hsrm/hrportal/model/VerzeichnisService"
], function (Controller, JSONModel, mobileLibrary, formatter, Verzeichnis, VerzeichnisService) {
	"use strict";

	var mStatusState = { A: "Success", H: "Information", X: "None" };
	var mStatusIcon = { A: "sap-icon://sys-enter-2", H: "sap-icon://home", X: "sap-icon://away" };

	return Controller.extend("de.hsrm.hrportal.controller.Mitarbeiterverzeichnis", {

		formatter: formatter,

		onInit: function () {
			this.getView().setModel(new JSONModel({
				title: "", subtitle: "", busy: false, error: "",
				suche: "", org: "", status: "", orgs: [], countText: ""
			}), "view");
			// "vz": alle Einträge und die aktuellen Treffer
			this.getView().setModel(new JSONModel({ alle: [], treffer: [] }), "vz");
			// "sel": gewählte Person (Detailkarte)
			this.getView().setModel(new JSONModel({}), "sel");

			this.getOwnerComponent().getRouter().getRoute("mitarbeiterverzeichnis")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			if (!this.getOwnerComponent().getModel("session").getProperty("/loggedIn")) {
				return;
			}
			var oView = this._model("view");
			oView.setProperty("/title", this._text("navMitarbeiterverzeichnis"));
			oView.setProperty("/subtitle", this._text("vzSubtitle"));
			this._load();
		},

		_load: function () {
			var oView = this._model("view");
			oView.setProperty("/busy", true);
			oView.setProperty("/error", "");
			VerzeichnisService.getEintraege(this.getOwnerComponent().getModel()).then(function (aEintraege) {
				this._model("vz").setProperty("/alle", aEintraege);
				oView.setProperty("/orgs", [{ key: "", text: this._text("vzAlle") }].concat(
					Verzeichnis.organisationseinheiten(aEintraege).map(function (s) { return { key: s, text: s }; })));
				this.onFilter();
			}.bind(this), function () {
				oView.setProperty("/error", this._text("vzErrorLoad"));
			}.bind(this)).finally(function () {
				oView.setProperty("/busy", false);
			});
		},

		/**
		 * Suche oder Filter geändert: Treffer neu berechnen, erste Person auswählen.
		 */
		onFilter: function (oEvent) {
			var oView = this._model("view");
			// Beim Tippen steht der neue Suchtext nur im Ereignis, noch nicht im Modell
			if (oEvent && oEvent.getParameter && oEvent.getParameter("newValue") !== undefined) {
				oView.setProperty("/suche", oEvent.getParameter("newValue"));
			}
			var aAlle = this._model("vz").getProperty("/alle");
			var aTreffer = Verzeichnis.filtern(aAlle, {
				suche: oView.getProperty("/suche"),
				org: oView.getProperty("/org"),
				status: oView.getProperty("/status")
			});
			this._model("vz").setProperty("/treffer", aTreffer);
			oView.setProperty("/countText", this._text("vzCount", [aTreffer.length, aAlle.length]));

			var oTable = this.byId("directoryTable");
			var oFirst = oTable.getItems()[0];
			if (oFirst) {
				oTable.setSelectedItem(oFirst);
				this._showDetails(oFirst.getBindingContext("vz").getObject());
			} else {
				this._model("sel").setData({});
			}
		},

		onSelect: function (oEvent) {
			this._showDetails(oEvent.getParameter("listItem").getBindingContext("vz").getObject());
		},

		/** Detailkarte füllen; Links für Telefon und E-Mail vorbereiten. */
		_showDetails: function (oEintrag) {
			this._model("sel").setData(Object.assign({}, oEintrag, {
				telHref: oEintrag.Telnr ? "tel:" + oEintrag.Telnr.replace(/[^0-9+]/g, "") : "",
				mailHref: oEintrag.Email ? "mailto:" + oEintrag.Email : ""
			}));
		},

		onMail: function () {
			var sEmail = this._model("sel").getProperty("/Email");
			if (sEmail) {
				mobileLibrary.URLHelper.triggerEmail(sEmail);
			}
		},

		/* ===================== Formatter ===================== */

		/** "Anwesend", "Home-Office" oder "Abwesend bis 11.12." – ohne Grund (Datensparsamkeit). */
		formatStatus: function (sStatus, vBis) {
			if (sStatus === Verzeichnis.STATUS.ABWESEND && vBis) {
				return this._text("vzStatusXBis", [formatter.date(vBis).slice(0, 6)]);
			}
			return sStatus ? this._text("vzStatus" + sStatus) : "";
		},

		formatStatusState: function (sStatus) {
			return mStatusState[sStatus] || "None";
		},

		formatStatusIcon: function (sStatus) {
			return mStatusIcon[sStatus] || "";
		},

		_model: function (sName) {
			return this.getView().getModel(sName);
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
