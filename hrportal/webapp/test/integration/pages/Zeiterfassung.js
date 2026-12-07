sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/actions/Press",
	"sap/ui/test/actions/EnterText",
	"sap/ui/test/matchers/I18NText",
	"sap/ui/test/matchers/PropertyStrictEquals"
], function (Opa5, Press, EnterText, I18NText, PropertyStrictEquals) {
	"use strict";
	var sViewName = "Zeiterfassung";

	/** Zeile der Woche für einen Tag ("JJJJ-MM-TT"). */
	function zeile(oTable, sIso) {
		var oItem = oTable.getItems().find(function (o) {
			return o.getBindingContext("zeit").getProperty("iso") === sIso;
		});
		return oItem ? oItem.getBindingContext("zeit").getObject() : null;
	}

	/** Controller der Seite, sobald die Route verarbeitet ist (eigene Personalnummer gesetzt). */
	function controller(fnSuccess) {
		return {
			id: "page",
			viewName: sViewName,
			check: function (oPage) {
				return !!oPage.getModel("view").getProperty("/ownPernr");
			},
			success: function (oPage) {
				fnSuccess(oPage.getParent().getController());
			},
			errorMessage: "Seite Zeiterfassung nicht gefunden"
		};
	}

	Opa5.createPageObjects({
		onTheZeiterfassungPage: {

			actions: {

				/** Woche eines festen Tages zeigen (Testdaten liegen im November 2026). */
				iShowTheWeekOf: function (sIso) {
					var a = sIso.split("-");
					return this.waitFor(controller(function (oController) {
						oController.showWeek(new Date(Date.UTC(+a[0], +a[1] - 1, +a[2])));
					}));
				},

				iPressCorrectFor: function (sIso) {
					return this.waitFor({
						controlType: "sap.m.Button",
						viewName: sViewName,
						matchers: [
							new I18NText({ propertyName: "text", key: "zeitKorrigieren" }),
							function (oButton) {
								var oContext = oButton.getBindingContext("zeit");
								return !!oContext && oContext.getProperty("iso") === sIso;
							}
						],
						actions: new Press(),
						errorMessage: "Kein Knopf 'Korrigieren' am " + sIso
					});
				},

				iEnterTheCorrection: function (sGehen, sBemerkung) {
					this.waitFor({
						id: "dlgGehen",
						viewName: sViewName,
						actions: new EnterText({ text: sGehen }),
						errorMessage: "Feld Gehen im Dialog nicht gefunden"
					});
					return this.waitFor({
						id: "dlgBemerkung",
						viewName: sViewName,
						actions: new EnterText({ text: sBemerkung }),
						errorMessage: "Feld Begründung im Dialog nicht gefunden"
					});
				},

				iSendTheCorrection: function () {
					return this.waitFor({
						id: "dlgSend",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Knopf 'Zur Genehmigung senden' nicht gefunden"
					});
				},

				iCancelTheDialog: function () {
					return this.waitFor({
						id: "dlgCancel",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Knopf 'Abbrechen' nicht gefunden"
					});
				},

				iSelectTheCorrectionOf: function (sIso) {
					return this.waitFor({
						controlType: "sap.m.StandardListItem",
						viewName: sViewName,
						matchers: function (oItem) {
							var oContext = oItem.getBindingContext("zeit");
							return !!oContext && oContext.getProperty("Datum").toISOString().slice(0, 10) === sIso;
						},
						actions: new Press(),
						errorMessage: "Keine Korrektur vom " + sIso + " in der Liste"
					});
				},

				iWithdraw: function () {
					return this.waitFor({
						id: "withdrawButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Knopf 'Zurückziehen' nicht gefunden"
					});
				},

				iSelectTheEmployee: function (sPernr) {
					return this.waitFor({
						id: "employeeSelect",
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

				/** Herunterladen abfangen: Dateiname und Anfang der Datei merken (statt Datei zu speichern). */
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

				iExportTheMonth: function (sMonat) {
					this.waitFor({
						id: "exportMonth",
						viewName: sViewName,
						success: function (oSelect) {
							oSelect.setSelectedKey(sMonat);
							oSelect.fireChange({ selectedItem: oSelect.getSelectedItem() });
						},
						errorMessage: "Auswahl Zeitraum nicht gefunden"
					});
					return this.waitFor({
						id: "exportButton",
						viewName: sViewName,
						actions: new Press(),
						errorMessage: "Knopf 'Als PDF exportieren' nicht gefunden"
					});
				}
			},

			assertions: {

				iShouldSeeTheWeekSum: function (sIst, sSaldo) {
					this.waitFor({
						id: "sumIst",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sIst }),
						success: function () {
							Opa5.assert.ok(true, "Summe Ist " + sIst);
						},
						errorMessage: "Summe Ist ist nicht " + sIst
					});
					return this.waitFor({
						id: "sumSaldo",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sSaldo }),
						success: function () {
							Opa5.assert.ok(true, "Summe Saldo " + sSaldo);
						},
						errorMessage: "Summe Saldo ist nicht " + sSaldo
					});
				},

				iShouldSeeTheFlextime: function (sText) {
					return this.waitFor({
						id: "kpiGleitzeit",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sText }),
						success: function () {
							Opa5.assert.ok(true, "Gleitzeitkonto " + sText);
						},
						errorMessage: "Gleitzeitkonto ist nicht " + sText
					});
				},

				/** Tag mit Kommen/Gehen und ob eine Korrektur in Prüfung ist. */
				iShouldSeeTheDay: function (sIso, sKommen, sGehen, bOffen) {
					return this.waitFor({
						id: "weekTable",
						viewName: sViewName,
						check: function (oTable) {
							var o = zeile(oTable, sIso);
							return !!o && o.kommen === sKommen && o.gehen === sGehen && o.offen === bOffen;
						},
						success: function () {
							Opa5.assert.ok(true, sIso + ": " + sKommen + "–" + sGehen + (bOffen ? ", Korrektur in Prüfung" : ""));
						},
						errorMessage: sIso + " zeigt nicht " + sKommen + "–" + sGehen + (bOffen ? " mit offener Korrektur" : "")
					});
				},

				iShouldSeeADialogError: function () {
					return this.waitFor({
						id: "dlgError",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Fehlermeldung im Dialog");
						},
						errorMessage: "Keine Fehlermeldung im Dialog"
					});
				},

				iShouldSeeTheCorrectionStatus: function (sIso, sStatus) {
					return this.waitFor({
						id: "correctionList",
						viewName: sViewName,
						check: function (oList) {
							return oList.getItems().some(function (oItem) {
								var o = oItem.getBindingContext("zeit").getObject();
								return o.Datum.toISOString().slice(0, 10) === sIso && o.Status === sStatus;
							});
						},
						success: function () {
							Opa5.assert.ok(true, "Korrektur vom " + sIso + " hat Status " + sStatus);
						},
						errorMessage: "Korrektur vom " + sIso + " hat nicht Status " + sStatus
					});
				},

				/** Fremde Zeiten: Hinweis sichtbar, kein Beantragen, kein Korrigieren. */
				iShouldSeeTheReadOnlyView: function () {
					this.waitFor({
						id: "otherPersonInfo",
						viewName: sViewName,
						success: function () {
							Opa5.assert.ok(true, "Hinweis 'andere Person' sichtbar");
						},
						errorMessage: "Hinweis 'andere Person' fehlt"
					});
					return this.waitFor({
						id: "weekTable",
						viewName: sViewName,
						check: function (oTable) {
							// letzte Zelle jeder Zeile = Knopf "Korrigieren"
							return oTable.getItems().length === 7 && oTable.getItems().every(function (oItem) {
								var aCells = oItem.getCells();
								return !aCells[aCells.length - 1].getVisible();
							});
						},
						success: function () {
							Opa5.assert.ok(true, "Kein 'Korrigieren' bei fremden Zeiten");
						},
						errorMessage: "'Korrigieren' wird bei fremden Zeiten angeboten"
					});
				},

				iShouldNotSeeTheEmployeeSelect: function () {
					return this.waitFor({
						id: "employeeSelectBar",
						viewName: sViewName,
						visible: false,
						check: function (oBar) {
							return !oBar.getVisible();
						},
						success: function () {
							Opa5.assert.ok(true, "Keine Personenauswahl (nur eigene Zeiten)");
						},
						errorMessage: "Personenauswahl wird angezeigt"
					});
				},

				iShouldNotSeeTheNewCorrectionButton: function () {
					return this.waitFor({
						id: "newCorrectionButton",
						viewName: sViewName,
						visible: false,
						check: function (oButton) {
							return !oButton.getVisible();
						},
						success: function () {
							Opa5.assert.ok(true, "Kein 'Zeitkorrektur beantragen'");
						},
						errorMessage: "'Zeitkorrektur beantragen' wird angeboten"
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
