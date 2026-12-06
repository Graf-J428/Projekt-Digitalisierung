sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/actions/EnterText",
	"sap/ui/test/actions/Press"
], function (Opa5, EnterText, Press) {
	"use strict";
	var sViewName = "Genehmigungen";

	/** Listeneintrag des Antrags von Personalnummer sPernr, der an sIsoDate ("JJJJ-MM-TT") beginnt. */
	function requestOf(sPernr, sIsoDate) {
		return function (oItem) {
			var oContext = oItem.getBindingContext("gen");
			if (!oContext) {
				return false;
			}
			var oBegda = oContext.getProperty("Begda");
			return oContext.getProperty("Pernr") === sPernr && !!oBegda && oBegda.toISOString().slice(0, 10) === sIsoDate;
		};
	}

	Opa5.createPageObjects({
		onTheGenehmigungenPage: {

			actions: {

				iSelectTheRequestOf: function (sPernr, sIsoDate) {
					return this.waitFor({
						controlType: "sap.m.CustomListItem",
						viewName: sViewName,
						matchers: requestOf(sPernr, sIsoDate),
						actions: new Press(),
						errorMessage: "Antrag von " + sPernr + " ab " + sIsoDate + " nicht in der Liste"
					});
				},

				iEnterAComment: function (sText) {
					return this.waitFor({
						id: "kommentar",
						viewName: sViewName,
						actions: new EnterText({ text: sText }),
						errorMessage: "Kommentarfeld nicht gefunden"
					});
				},

				iApprove: function () {
					return this.waitFor({
						id: "approveButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Button 'Genehmigen' nicht gefunden"
					});
				},

				iReject: function () {
					return this.waitFor({
						id: "rejectButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Button 'Ablehnen' nicht gefunden"
					});
				}
			},

			assertions: {

				iShouldSeeTheRequestOf: function (sPernr, sIsoDate) {
					return this.waitFor({
						controlType: "sap.m.CustomListItem",
						viewName: sViewName,
						matchers: requestOf(sPernr, sIsoDate),
						success: function () {
							Opa5.assert.ok(true, "Antrag von " + sPernr + " ab " + sIsoDate + " ist in der Liste");
						},
						errorMessage: "Antrag von " + sPernr + " ab " + sIsoDate + " fehlt in der Liste"
					});
				},

				iShouldNotSeeTheRequestOf: function (sPernr, sIsoDate) {
					return this.waitFor({
						id: "requestList",
						viewName: sViewName,
						visible: false,
						success: function (oList) {
							var bFound = oList.getItems().some(requestOf(sPernr, sIsoDate));
							Opa5.assert.notOk(bFound, "Antrag von " + sPernr + " ab " + sIsoDate + " ist nicht in der Liste");
						},
						errorMessage: "Liste nicht gefunden"
					});
				},

				iShouldSeeACommentError: function () {
					return this.waitFor({
						id: "kommentar",
						viewName: sViewName,
						success: function (oTextArea) {
							Opa5.assert.strictEqual(oTextArea.getValueState(), "Error", "Kommentar ist als Pflichtfeld markiert");
						},
						errorMessage: "Kommentarfeld nicht gefunden"
					});
				}
			}
		}
	});
});
