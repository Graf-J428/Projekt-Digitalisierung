sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/actions/Press",
	"sap/ui/test/actions/EnterText",
	"sap/ui/test/matchers/I18NText",
	"sap/ui/test/matchers/PropertyStrictEquals"
], function (Opa5, Press, EnterText, I18NText, PropertyStrictEquals) {
	"use strict";
	var sViewName = "Leistungsbeurteilungen";

	/** Seite fertig geladen: Route verarbeitet, nichts lädt mehr, Beurteilung da. */
	function geladen(oPage) {
		var oView = oPage.getModel("view");
		return !!oView.getProperty("/ownPernr") && !oView.getProperty("/busy") && !oView.getProperty("/saving") &&
			!!oPage.getModel("lb").getProperty("/BeurteilungId");
	}

	function controller(fnSuccess) {
		return {
			id: "page",
			viewName: sViewName,
			check: geladen,
			success: function (oPage) {
				fnSuccess(oPage.getParent().getController());
			},
			errorMessage: "Seite Leistungsbeurteilungen nicht geladen"
		};
	}

	/** Auswahl (RadioButtonGroup) eines Ziels oder einer Kompetenz. */
	function auswahl(sTitel, bSichtbar) {
		return function (oGroup) {
			var oContext = oGroup.getBindingContext("lb");
			return !!oContext && oContext.getProperty("Titel") === sTitel && oGroup.getVisible() === bSichtbar;
		};
	}

	Opa5.createPageObjects({
		onTheLeistungPage: {

			actions: {

				iSelectThePerson: function (sPernr) {
					return this.waitFor({
						id: "personSelect",
						viewName: sViewName,
						check: function (oSelect) {
							return oSelect.getItems().some(function (o) { return o.getKey() === sPernr; });
						},
						success: function (oSelect) {
							oSelect.setSelectedKey(sPernr);
							oSelect.fireChange({ selectedItem: oSelect.getSelectedItem() });
						},
						errorMessage: "Person " + sPernr + " nicht in der Auswahl"
					});
				},

				/** Ziel oder Kompetenz einschätzen: iStufe 1 nicht erfüllt … 4 übertroffen. */
				iRate: function (sTitel, iStufe) {
					this.waitFor(controller(function () {}));
					return this.waitFor({
						controlType: "sap.m.RadioButton",
						viewName: sViewName,
						matchers: [
							new I18NText({ propertyName: "text", key: "lbSkala" + iStufe }),
							function (oButton) {
								var oContext = oButton.getParent().getBindingContext("lb");
								return !!oContext && oContext.getProperty("Titel") === sTitel;
							}
						],
						actions: new Press(),
						errorMessage: "Keine Einschätzung " + iStufe + " für '" + sTitel + "'"
					});
				},

				iEnterTheReview: function (sText) {
					return this.waitFor({
						id: "reviewText",
						viewName: sViewName,
						actions: new EnterText({ text: sText }),
						errorMessage: "Feld Rückblick nicht gefunden"
					});
				},

				iSaveTheDraft: function () {
					return this.waitFor({
						id: "draftButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Knopf 'Entwurf speichern' nicht gefunden"
					});
				},

				iSubmit: function () {
					return this.waitFor({
						id: "submitButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Knopf 'Selbsteinschätzung abgeben' nicht gefunden"
					});
				},

				/** Rückfrage vor der Abgabe bestätigen. */
				iConfirmTheSubmission: function () {
					return this.waitFor({
						controlType: "sap.m.Button",
						searchOpenDialogs: true,
						// MessageBox liegt außerhalb der App und hat kein i18n-Modell → Text direkt (lbAbgebenJa)
						matchers: new PropertyStrictEquals({ name: "text", value: "Abgeben" }),
						actions: new Press(),
						errorMessage: "Rückfrage 'Abgeben' nicht gefunden"
					});
				},

				iCatchTheDownload: function () {
					return this.waitFor(controller(function (oController) {
						var oCtx = Opa5.getContext();
						oCtx.download = null;
						oController._download = function (oBlob, sName) {
							var oReader = new FileReader();
							oReader.onload = function () {
								oCtx.download = { name: sName, size: oBlob.size, start: oReader.result };
							};
							oReader.readAsText(oBlob.slice(0, 8));
						};
					}));
				},

				iDownloadThePdfOf: function (sJahr) {
					return this.waitFor({
						controlType: "sap.m.Button",
						viewName: sViewName,
						matchers: [
							new I18NText({ propertyName: "text", key: "lbPdf" }),
							function (oButton) {
								var oContext = oButton.getBindingContext("lb");
								return !!oContext && oContext.getProperty("Jahr") === sJahr;
							}
						],
						actions: new Press(),
						errorMessage: "Kein PDF-Knopf für " + sJahr
					});
				}
			},

			assertions: {

				iShouldSeeTheAssessmentOf: function (sJahr, sPernr) {
					var sZustand = "Seite nicht gefunden";
					return this.waitFor({
						id: "page",
						viewName: sViewName,
						check: function (oPage) {
							var oView = oPage.getModel("view"), oLb = oPage.getModel("lb");
							// Zustand merken, damit eine Zeitüberschreitung zeigt, woran es hing
							sZustand = JSON.stringify({
								ownPernr: oView.getProperty("/ownPernr"), selectedPernr: oView.getProperty("/selectedPernr"),
								busy: oView.getProperty("/busy"), saving: oView.getProperty("/saving"), error: oView.getProperty("/error"),
								BeurteilungId: oLb.getProperty("/BeurteilungId"), Jahr: oLb.getProperty("/Jahr")
							});
							return geladen(oPage) && oLb.getProperty("/Jahr") === sJahr &&
								oView.getProperty("/selectedPernr") === sPernr;
						},
						success: function () {
							Opa5.assert.ok(true, "Beurteilung " + sJahr + " von " + sPernr);
						},
						error: function () {
							Opa5.assert.ok(false, "Zustand der Seite: " + sZustand);
						},
						errorMessage: "Beurteilung " + sJahr + " von " + sPernr + " nicht angezeigt"
					});
				},

				iShouldSeeTheOpenCount: function (iOffen, iGesamt) {
					return this.waitFor({
						id: "openText",
						viewName: sViewName,
						matchers: new I18NText({ propertyName: "text", key: "lbOffen", parameters: [iOffen, iGesamt] }),
						success: function () {
							Opa5.assert.ok(true, iOffen + " von " + iGesamt + " Punkten offen");
						},
						errorMessage: "Anzahl offener Punkte ist nicht " + iOffen + " von " + iGesamt
					});
				},

				/** Gewählte Stufe (1–4) eines Ziels oder einer Kompetenz. */
				iShouldSeeTheRating: function (sTitel, iStufe) {
					return this.waitFor({
						controlType: "sap.m.RadioButtonGroup",
						viewName: sViewName,
						matchers: auswahl(sTitel, true),
						check: function (aGroups) {
							return aGroups.length === 1 && aGroups[0].getSelectedIndex() === iStufe - 1;
						},
						success: function () {
							Opa5.assert.ok(true, "'" + sTitel + "' eingeschätzt mit Stufe " + iStufe);
						},
						errorMessage: "'" + sTitel + "' hat nicht Stufe " + iStufe
					});
				},

				iShouldBeAbleToEdit: function () {
					return this.waitFor({
						id: "submitButton",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Selbsteinschätzung kann bearbeitet und abgegeben werden");
						},
						errorMessage: "Knopf 'Selbsteinschätzung abgeben' fehlt"
					});
				},

				/** Nur lesen: kein Abgeben/Entwurf, keine Auswahl änderbar. */
				iShouldSeeTheReadOnlyView: function () {
					this.waitFor({
						id: "submitButton",
						viewName: sViewName,
						visible: false,
						check: function (oButton) {
							return !oButton.getVisible() || !oButton.getParent().getVisible();
						},
						success: function () {
							Opa5.assert.ok(true, "Kein 'Abgeben'");
						},
						errorMessage: "'Abgeben' wird angeboten"
					});
					return this.waitFor({
						controlType: "sap.m.RadioButtonGroup",
						viewName: sViewName,
						visible: false,
						check: function (aGroups) {
							return aGroups.length > 0 && aGroups.every(function (o) { return !o.getEditable(); });
						},
						success: function () {
							Opa5.assert.ok(true, "Einschätzungen nicht änderbar");
						},
						errorMessage: "Einschätzungen sind änderbar"
					});
				},

				iShouldSeeTheOtherPersonInfo: function () {
					return this.waitFor({
						id: "otherPersonInfo",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Hinweis 'andere Person' sichtbar");
						},
						errorMessage: "Hinweis 'andere Person' fehlt"
					});
				},

				/** Fremder Entwurf: Hinweis, keine Einschätzungen, kein Rückblick. */
				iShouldNotSeeTheSelfAssessment: function () {
					this.waitFor({
						id: "hiddenInfo",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Hinweis 'erst nach Abgabe sichtbar'");
						},
						errorMessage: "Hinweis 'erst nach Abgabe sichtbar' fehlt"
					});
					this.waitFor({
						id: "reviewCard",
						viewName: sViewName,
						visible: false,
						check: function (oCard) {
							return !oCard.getVisible();
						},
						success: function () {
							Opa5.assert.ok(true, "Rückblick nicht sichtbar");
						},
						errorMessage: "Rückblick eines Entwurfs wird angezeigt"
					});
					return this.waitFor({
						controlType: "sap.m.RadioButtonGroup",
						viewName: sViewName,
						visible: false,
						check: function (aGroups) {
							return aGroups.length > 0 && aGroups.every(function (o) {
								return !o.getVisible() && o.getSelectedIndex() === -1;
							});
						},
						success: function () {
							Opa5.assert.ok(true, "Keine Einschätzungen sichtbar oder geladen");
						},
						errorMessage: "Einschätzungen eines Entwurfs werden angezeigt"
					});
				},

				iShouldSeeTheReview: function (sAnfang) {
					return this.waitFor({
						id: "reviewText",
						viewName: sViewName,
						check: function (oArea) {
							return oArea.getValue().indexOf(sAnfang) === 0;
						},
						success: function () {
							Opa5.assert.ok(true, "Rückblick sichtbar: " + sAnfang + " …");
						},
						errorMessage: "Rückblick beginnt nicht mit '" + sAnfang + "'"
					});
				},

				iShouldSeeTheSubmitError: function () {
					return this.waitFor({
						id: "submitError",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Fehlermeldung vor der Abgabe");
						},
						errorMessage: "Keine Fehlermeldung vor der Abgabe"
					});
				},

				iShouldSeeItSubmitted: function () {
					return this.waitFor({
						id: "submittedInfo",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Selbsteinschätzung abgegeben");
						},
						errorMessage: "Hinweis 'abgegeben' fehlt"
					});
				},

				iShouldSeeTheMeeting: function (sText) {
					return this.waitFor({
						id: "meetingDate",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sText }),
						success: function () {
							Opa5.assert.ok(true, sText);
						},
						errorMessage: "Gesprächstermin ist nicht '" + sText + "'"
					});
				},

				iShouldNotSeeThePersonSelect: function () {
					return this.waitFor({
						id: "personSelectBar",
						viewName: sViewName,
						visible: false,
						check: function (oBar) {
							return !oBar.getVisible();
						},
						success: function () {
							Opa5.assert.ok(true, "Keine Personenauswahl (nur eigene Beurteilung)");
						},
						errorMessage: "Personenauswahl wird angezeigt"
					});
				},

				iShouldNotFindThePerson: function (sPernr) {
					return this.waitFor({
						id: "personSelect",
						viewName: sViewName,
						check: function (oSelect) {
							return oSelect.getItems().length > 1;
						},
						success: function (oSelect) {
							Opa5.assert.ok(!oSelect.getItems().some(function (o) { return o.getKey() === sPernr; }),
								sPernr + " ist nicht auswählbar");
						},
						errorMessage: "Personenauswahl nicht geladen"
					});
				},

				iShouldHaveDownloadedAPdf: function (sName) {
					return this.waitFor({
						id: "page",
						viewName: sViewName,
						check: function () {
							return !!Opa5.getContext().download;
						},
						success: function () {
							var o = Opa5.getContext().download;
							Opa5.assert.strictEqual(o.name, sName, "Dateiname " + sName);
							Opa5.assert.ok(o.start.indexOf("%PDF-") === 0 && o.size > 1000, "Inhalt ist ein PDF (" + o.size + " Bytes)");
						},
						errorMessage: "Kein PDF heruntergeladen"
					});
				}
			}
		}
	});
});
