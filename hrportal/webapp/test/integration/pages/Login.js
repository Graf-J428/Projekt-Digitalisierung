sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/actions/EnterText",
	"sap/ui/test/actions/Press"
], function (Opa5, EnterText, Press) {
	"use strict";
	var sViewName = "Login";

	Opa5.createPageObjects({
		onTheLoginPage: {

			actions: {

				/**
				 * Meldet einen Testbenutzer an (Passwort laut model/users.json).
				 * @param {string} sUser z. B. "TEST_MA01"
				 * @param {string} [sPassword="test"] Passwort
				 */
				iLogInAs: function (sUser, sPassword) {
					this.waitFor({
						id: "userInput",
						viewName: sViewName,
						actions: new EnterText({ text: sUser }),
						errorMessage: "Benutzerfeld nicht gefunden"
					});
					this.waitFor({
						id: "passwordInput",
						viewName: sViewName,
						actions: new EnterText({ text: sPassword || "test" }),
						errorMessage: "Passwortfeld nicht gefunden"
					});
					return this.waitFor({
						id: "loginButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Anmelden-Button nicht gefunden"
					});
				}
			},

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
