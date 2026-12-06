sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/actions/EnterText",
	"sap/ui/test/actions/Press",
	"sap/ui/test/matchers/PropertyStrictEquals"
], function (Opa5, EnterText, Press, PropertyStrictEquals) {
	"use strict";
	var sViewName = "Abwesenheiten";

	/** Findet die Tabellenzeile des Antrags, der an diesem Tag beginnt ("JJJJ-MM-TT"). */
	function rowStartingOn(sIsoDate) {
		return function (oItem) {
			var oContext = oItem.getBindingContext("abw");
			var oBegda = oContext && oContext.getProperty("Begda");
			return !!oBegda && oBegda.toISOString().slice(0, 10) === sIsoDate;
		};
	}

	Opa5.createPageObjects({
		onTheAbwesenheitenPage: {

			actions: {

				/**
				 * Zeitraum eintragen, z. B. ("01.02.2027", "05.02.2027").
				 */
				iEnterPeriod: function (sVon, sBis) {
					this.waitFor({
						id: "vonPicker",
						viewName: sViewName,
						actions: new EnterText({ text: sVon }),
						errorMessage: "Feld 'Von' nicht gefunden"
					});
					return this.waitFor({
						id: "bisPicker",
						viewName: sViewName,
						actions: new EnterText({ text: sBis }),
						errorMessage: "Feld 'Bis' nicht gefunden"
					});
				},

				iSubmitTheRequest: function () {
					return this.waitFor({
						id: "submitButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Button 'Antrag senden' nicht gefunden"
					});
				},

				/** Klick auf "Ansehen" in der Zeile des Antrags, der an diesem Tag beginnt. */
				iShowTheRequestStartingOn: function (sIsoDate) {
					return this.waitFor({
						controlType: "sap.m.ColumnListItem",
						viewName: sViewName,
						matchers: rowStartingOn(sIsoDate),
						success: function (aItems) {
							var oLink = aItems[0].getCells()[5];
							new Press().executeOn(oLink);
						},
						errorMessage: "Antrag ab " + sIsoDate + " nicht gefunden"
					});
				},

				iWithdrawAndConfirm: function () {
					this.waitFor({
						id: "withdrawButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Button 'Antrag zurückziehen' nicht gefunden"
					});
					return this.waitFor({
						searchOpenDialogs: true,
						controlType: "sap.m.Button",
						matchers: new PropertyStrictEquals({ name: "text", value: "Zurückziehen" }),
						actions: new Press(),
						errorMessage: "Bestätigung 'Zurückziehen' nicht gefunden"
					});
				},

				iSelectEmployee: function (sPernr) {
					return this.waitFor({
						id: "employeeSelect",
						viewName: sViewName,
						success: function (oSelect) {
							oSelect.setSelectedKey(sPernr);
							oSelect.fireChange({ selectedItem: oSelect.getSelectedItem() });
						},
						errorMessage: "Personenauswahl nicht gefunden"
					});
				}
			},

			assertions: {

				/** Es gibt einen Antrag ab diesem Tag mit diesem Status (B, G, A, Z). */
				iShouldSeeARequest: function (sIsoDate, sStatus) {
					return this.waitFor({
						controlType: "sap.m.ColumnListItem",
						viewName: sViewName,
						matchers: [rowStartingOn(sIsoDate), function (oItem) {
							return oItem.getBindingContext("abw").getProperty("Status") === sStatus;
						}],
						success: function () {
							Opa5.assert.ok(true, "Antrag ab " + sIsoDate + " mit Status " + sStatus + " ist in der Liste");
						},
						errorMessage: "Kein Antrag ab " + sIsoDate + " mit Status " + sStatus
					});
				},

				iShouldSeeTheForm: function (bVisible) {
					return this.waitFor({
						id: "newRequestCard",
						viewName: sViewName,
						visible: false,
						success: function (oCard) {
							Opa5.assert.strictEqual(oCard.getVisible(), bVisible,
								bVisible ? "Formular 'Neuer Antrag' ist sichtbar" : "Formular 'Neuer Antrag' ist nicht sichtbar");
						},
						errorMessage: "Formular nicht gefunden"
					});
				},

				iShouldSeeTheEmployeeSelect: function (bVisible) {
					return this.waitFor({
						id: "employeeSelectBar",
						viewName: sViewName,
						visible: false,
						success: function (oBar) {
							Opa5.assert.strictEqual(oBar.getVisible(), bVisible,
								bVisible ? "Personenauswahl ist sichtbar" : "Personenauswahl ist nicht sichtbar");
						},
						errorMessage: "Leiste der Personenauswahl nicht gefunden"
					});
				},

				/** Das Feld "Bis" ist rot markiert (z. B. zu wenig Resturlaub) und der Fehlerhinweis erscheint. */
				iShouldSeeAnErrorOnBis: function () {
					this.waitFor({
						id: "bisPicker",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "valueState", value: "Error" }),
						success: function () {
							Opa5.assert.ok(true, "Feld 'Bis' ist als fehlerhaft markiert");
						},
						errorMessage: "Feld 'Bis' ist nicht als fehlerhaft markiert"
					});
					return this.waitFor({
						id: "formError",
						viewName: sViewName,
						success: function (oStrip) {
							Opa5.assert.ok(oStrip.getText().length > 0, "Fehlerhinweis: " + oStrip.getText());
						},
						errorMessage: "Fehlerhinweis fehlt"
					});
				}
			}
		}
	});
});
