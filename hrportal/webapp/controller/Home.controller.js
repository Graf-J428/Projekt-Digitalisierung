/**
 * Controller der Startseite.
 * Zeigt nur die Kacheln an, für die der angemeldete Benutzer laut
 * Berechtigungsmatrix (model/permissions.json) freigegeben ist.
 * Login- und Rollenprüfung erfolgen zentral in Component.js (_onRouteMatched).
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/format/DateFormat",
	"sap/m/MessageToast"
], function (Controller, JSONModel, DateFormat, MessageToast) {
	"use strict";

	return Controller.extend("de.hsrm.hrportal.controller.Home", {

		onInit: function () {
			this.getView().setModel(new JSONModel({ selfTiles: [], managerTiles: [], adminTiles: [] }), "homeView");
			// Modell für den gemeinsamen Seitenkopf (view/fragments/PageHeader)
			this.getView().setModel(new JSONModel({ title: "", eyebrow: "" }), "view");
			this.getOwnerComponent().getRouter().getRoute("home")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		/**
		 * Wird bei jedem Aufruf der Startseite ausgeführt.
		 */
		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			var oSession = oComponent.getModel("session");

			// Ohne Login nichts aufbauen – die Component leitet bereits zum Login um
			if (!oSession.getProperty("/loggedIn")) {
				return;
			}

			// Seitenkopf: Datum und persönliche Begrüßung (Entwurf portal/02-startseite)
			this.getView().getModel("view").setData({
				eyebrow: DateFormat.getDateInstance({ pattern: "EEEE, d. MMMM yyyy" }).format(new Date()),
				title: this._text("homeWelcome", [oSession.getProperty("/name")])
			});

			// Kacheln nach Berechtigung filtern
			var aAllowed = (oComponent.getModel("tiles").getProperty("/tiles") || [])
				.filter(function (oTile) {
					return oComponent.hasPermission(oTile.permission);
				});
			var fnArea = function (sArea) {
				return aAllowed.filter(function (t) { return t.area === sArea; });
			};

			this.getView().getModel("homeView").setData({
				selfTiles: fnArea("self"),
				managerTiles: fnArea("manager"),
				adminTiles: fnArea("admin")
			});
		},

		/**
		 * Klick auf eine Kachel: zur Seite der Kachel (Feld "route" in tiles.json).
		 * Kacheln ohne Route zeigen einen Hinweis, dass die Funktion später folgt.
		 */
		onTilePress: function (oEvent) {
			var oTile = oEvent.getSource().getBindingContext("homeView").getObject();
			if (oTile.route) {
				this.getOwnerComponent().getRouter().navTo(oTile.route);
				return;
			}
			MessageToast.show(this._text("tileNotYet", [oTile.title]));
		},

		/**
		 * Logout (KAN-25). Der Button sitzt jetzt in der Shell; die Methode bleibt für Tests erhalten.
		 */
		onLogout: function () {
			this.getOwnerComponent().logout(false);
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
