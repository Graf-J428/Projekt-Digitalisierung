sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/matchers/PropertyStrictEquals"
], function (Opa5, PropertyStrictEquals) {
	"use strict";
	var sViewName = "MeineDaten";

	Opa5.createPageObjects({
		onTheMeineDatenPage: {

			actions: {

				/**
				 * Personalabteilung: andere Person in der Auswahl wählen.
				 * @param {string} sPernr Personalnummer
				 */
				iSelectEmployee: function (sPernr) {
					return this.waitFor({
						id: "employeeSelect",
						viewName: sViewName,
						success: function (oSelect) {
							oSelect.setSelectedKey(sPernr);
							oSelect.fireChange({ selectedItem: oSelect.getSelectedItem() });
						},
						errorMessage: "Die Mitarbeiterauswahl wurde nicht gefunden"
					});
				}
			},

			assertions: {

				/**
				 * Prüft, dass die Daten der Person mit diesem Vornamen und dieser Personalnummer angezeigt werden.
				 */
				iShouldSeeDataOf: function (sVorname, sPernr) {
					this.waitFor({
						id: "valueVorname",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sVorname }),
						success: function () {
							Opa5.assert.ok(true, "Vorname " + sVorname + " wird angezeigt");
						},
						errorMessage: "Vorname " + sVorname + " wird nicht angezeigt"
					});
					return this.waitFor({
						id: "profilePernr",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sPernr }),
						success: function () {
							Opa5.assert.ok(true, "Personalnummer " + sPernr + " wird angezeigt");
						},
						errorMessage: "Personalnummer " + sPernr + " wird nicht angezeigt"
					});
				},

				iShouldSeeAMaskedIban: function () {
					return this.waitFor({
						id: "valueIban",
						viewName: sViewName,
						visible: false, // liegt auf dem dritten Reiter, ist also nicht sichtbar
						success: function (oText) {
							var sText = oText.getText();
							Opa5.assert.ok(/^[A-Z]{2}•• /.test(sText) && sText.indexOf("•") !== -1, "IBAN ist maskiert: " + sText);
						},
						errorMessage: "Die IBAN wurde nicht gefunden"
					});
				},

				iShouldSeeTheEmployeeSelect: function (bVisible) {
					return this.waitFor({
						id: "employeeSelectBar",
						viewName: sViewName,
						visible: false, // auch unsichtbare Controls finden, damit beide Fälle prüfbar sind
						success: function (oBar) {
							Opa5.assert.strictEqual(oBar.getVisible(), bVisible,
								bVisible ? "Mitarbeiterauswahl ist sichtbar" : "Mitarbeiterauswahl ist nicht sichtbar");
						},
						errorMessage: "Die Leiste der Mitarbeiterauswahl wurde nicht gefunden"
					});
				},

				iShouldSeeTheOtherPersonHint: function () {
					return this.waitFor({
						id: "otherPersonInfo",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Hinweis 'andere Person' wird angezeigt");
						},
						errorMessage: "Hinweis 'andere Person' fehlt"
					});
				}
			}
		}
	});
});
