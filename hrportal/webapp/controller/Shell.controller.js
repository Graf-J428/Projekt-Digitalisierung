/**
 * Controller des Seitenrahmens (Kopfzeile + linke Navigation).
 * Baut die Navigation aus model/navigation.json auf – nur mit den Einträgen,
 * für die der angemeldete Benutzer laut permissions.json berechtigt ist –
 * und markiert immer den Eintrag der aktuell geöffneten Seite.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/tnt/NavigationListItem",
	"sap/tnt/NavigationListGroup"
], function (Controller, JSONModel, NavigationListItem, NavigationListGroup) {
	"use strict";

	return Controller.extend("de.hsrm.hrportal.controller.Shell", {

		onInit: function () {
			this.getView().setModel(new JSONModel({ showAssistant: false }), "shellView");
			this._sBuiltFor = null; // für welchen Benutzer die Navigation zuletzt gebaut wurde
			this.getOwnerComponent().getRouter().attachRouteMatched(this._onRouteMatched, this);
		},

		onExit: function () {
			this.getOwnerComponent().getRouter().detachRouteMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function (oEvent) {
			var oComponent = this.getOwnerComponent();
			var sUser = oComponent.getModel("session").getProperty("/username");
			if (!sUser) {
				this._sBuiltFor = null;
				return;
			}
			var sRoute = oEvent.getParameter("name");
			oComponent.getModel("navigation").dataLoaded().then(function () {
				if (this._sBuiltFor !== sUser) {
					this._buildNavigation();
					this._sBuiltFor = sUser;
				}
				// Seiten ohne eigenen Menüpunkt (z. B. Teamkalender) markieren ihren "navKey"
				var oItem = oComponent.getNavItem(sRoute);
				this.byId("sideNavigation").setSelectedKey(oItem && oItem.navKey || sRoute);
			}.bind(this));
		},

		/**
		 * Erzeugt die Menüpunkte. Gruppen ohne Titel werden als einzelne Einträge angezeigt,
		 * Gruppen mit Titel (z. B. "Personal") als Überschrift mit Einträgen darunter.
		 */
		_buildNavigation: function () {
			var oComponent = this.getOwnerComponent();
			var oBundle = oComponent.getModel("i18n").getResourceBundle();
			var oNav = oComponent.getModel("navigation").getData();
			var oList = this.byId("navList");

			var fnAllowed = function (oItem) {
				return oComponent.hasPermission(oItem.permission);
			};
			var fnItem = function (oItem) {
				return new NavigationListItem({
					key: oItem.key,
					text: oBundle.getText(oItem.textKey),
					icon: oItem.icon
				});
			};

			oList.destroyItems();
			(oNav.sections || []).forEach(function (oSection) {
				var aItems = (oSection.items || []).filter(fnAllowed);
				if (!aItems.length) {
					return;
				}
				if (oSection.titleKey) {
					oList.addItem(new NavigationListGroup({
						text: oBundle.getText(oSection.titleKey),
						items: aItems.map(fnItem)
					}));
				} else {
					aItems.forEach(function (oItem) {
						oList.addItem(fnItem(oItem));
					});
				}
			});

			var oAssistant = oComponent.getNavItem("assistent");
			this.getView().getModel("shellView").setProperty("/showAssistant", !!oAssistant && fnAllowed(oAssistant));
		},

		onItemSelect: function (oEvent) {
			var sKey = oEvent.getParameter("item").getKey();
			if (sKey) {
				this.getOwnerComponent().getRouter().navTo(sKey);
			}
		},

		onSideNavToggle: function () {
			var oToolPage = this.byId("toolPage");
			oToolPage.setSideExpanded(!oToolPage.getSideExpanded());
		},

		onAssistantPress: function () {
			this.getOwnerComponent().getRouter().navTo("assistent");
		},

		onThemeToggle: function () {
			var oComponent = this.getOwnerComponent();
			oComponent.setDarkMode(!oComponent.getModel("ui").getProperty("/dark"));
		},

		onLogout: function () {
			this.getOwnerComponent().logout(false);
		},

		/**
		 * "Max Mustermann" → "MM" (für den Avatar).
		 * @param {string} sName vollständiger Name
		 * @returns {string} Initialen
		 */
		formatInitials: function (sName) {
			return (sName || "").split(/\s+/).filter(Boolean)
				.map(function (s) { return s.charAt(0); })
				.slice(0, 2).join("").toUpperCase();
		}
	});
});
