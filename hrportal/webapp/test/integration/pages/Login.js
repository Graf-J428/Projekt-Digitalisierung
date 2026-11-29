sap.ui.define([
	"sap/ui/test/Opa5"
], function (Opa5) {
	"use strict";
	var sViewName = "Login";

	Opa5.createPageObjects({
		onTheLoginPage: {

			actions: {},

			assertions: {

				iShouldSeeTheLoginPage: function () {
					return this.waitFor({
						id: "loginPage",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Die Login-Seite wird angezeigt");
						},
						errorMessage: "Die Login-Seite wurde nicht gefunden"
					});
				}
			}
		}
	});

});
