sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/core/routing/HashChanger"
], function (Opa5, HashChanger) {
	"use strict";
	var sViewName = "App";
	
	Opa5.createPageObjects({
		onTheAppPage: {

			actions: {

				/**
				 * Ruft eine Adresse direkt auf, als hätte man sie in die Adresszeile getippt.
				 * @param {string} sHash z. B. "profil" für #/profil
				 */
				iNavigateTo: function (sHash) {
					return this.waitFor({
						id: "app",
						viewName: "App",
						success: function () {
							HashChanger.getInstance().setHash(sHash);
						}
					});
				}
			},

			assertions: {

				iShouldSeeTheNotAuthorizedPage: function () {
					return this.waitFor({
						id: "notAuthorizedPage",
						viewName: "NotAuthorized",
						success: function () {
							Opa5.assert.ok(true, "Die Seite 'Keine Berechtigung' wird angezeigt");
						},
						errorMessage: "Die Seite 'Keine Berechtigung' wurde nicht angezeigt"
					});
				},

				iShouldSeeTheApp: function () {
					return this.waitFor({
						id: "app",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "The " + sViewName + " view is displayed");
						},
						errorMessage: "Did not find the " + sViewName + " view"
					});
				}
			}
		}
	});

});
