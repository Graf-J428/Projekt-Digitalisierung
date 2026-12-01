/**
 * Controller der Platzhalter-Seite.
 * Dieselbe View wird für mehrere Routen verwendet; welche Seite gemeint ist,
 * ergibt sich aus der View-ID (= Target-ID in manifest.json = Schlüssel in navigation.json).
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel"
], function (Controller, JSONModel) {
	"use strict";

	return Controller.extend("de.hsrm.hrportal.controller.Placeholder", {

		onInit: function () {
			var oComponent = this.getOwnerComponent();
			var oModel = new JSONModel({ title: "", mockup: "", ticket: "" });
			this.getView().setModel(oModel, "view");

			var sKey = oComponent.getLocalId(this.getView().getId());
			oComponent.getModel("navigation").dataLoaded().then(function () {
				var oItem = oComponent.getNavItem(sKey) || {};
				var oBundle = oComponent.getModel("i18n").getResourceBundle();
				oModel.setData({
					title: oItem.textKey ? oBundle.getText(oItem.textKey) : sKey,
					mockup: oItem.mockup || "",
					ticket: oItem.ticket || oBundle.getText("placeholderNoTicket")
				});
			});
		}
	});
});
