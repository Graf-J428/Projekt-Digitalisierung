sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/matchers/PropertyStrictEquals"
], function (Opa5, PropertyStrictEquals) {
	"use strict";
	var sViewName = "Urlaubsplan";

	function rowTitles(oCalendar) {
		return oCalendar.getRows().map(function (oRow) { return oRow.getTitle(); });
	}

	/** Eintrag einer Zeile, der an diesem Tag beginnt (Jahr, Monat, Tag in Ortszeit). */
	function findAppointment(oCalendar, sRowTitle, iYear, iMonth, iDay) {
		var oRow = oCalendar.getRows().find(function (r) { return r.getTitle() === sRowTitle; });
		return oRow && oRow.getAppointments().find(function (a) {
			var oStart = a.getStartDate();
			return oStart.getFullYear() === iYear && oStart.getMonth() === iMonth - 1 && oStart.getDate() === iDay;
		});
	}

	Opa5.createPageObjects({
		onTheUrlaubsplanPage: {

			actions: {

				/** Kalender auf einen Monat stellen (Monatsansicht). */
				iShowMonth: function (iYear, iMonth) {
					return this.waitFor({
						id: "calendar",
						viewName: sViewName,
						success: function (oCalendar) {
							oCalendar.setViewKey("One Month");
							oCalendar.setStartDate(new Date(iYear, iMonth - 1, 1));
							oCalendar.fireStartDateChange();
						},
						errorMessage: "Kalender nicht gefunden"
					});
				},

				/**
				 * Klick auf den Eintrag einer Person, der an diesem Tag beginnt (Jahr, Monat, Tag in Ortszeit).
				 */
				iOpenTheEntry: function (sRowTitle, iYear, iMonth, iDay) {
					// In der Monatsansicht zeichnet der Kalender bei schmalem Fenster (z. B. Testseite mit
					// Testliste daneben) statt Zeilen ein Monatsraster und listet nur die Einträge des
					// ausgewählten Tages. Der Eintrag hätte dann kein DOM-Element, an dem sich das
					// Detailfenster (openBy) öffnen kann. Die Wochenansicht ab diesem Tag zeichnet die
					// Einträge immer als Zeile – so hängt der Test nicht von der Fensterbreite ab.
					this.waitFor({
						id: "calendar",
						viewName: sViewName,
						success: function (oCalendar) {
							oCalendar.setViewKey("Week");
							oCalendar.setStartDate(new Date(iYear, iMonth - 1, iDay));
							oCalendar.fireStartDateChange();
						},
						errorMessage: "Kalender nicht gefunden"
					});
					return this.waitFor({
						id: "calendar",
						viewName: sViewName,
						check: function (oCalendar) {
							var oAppointment = findAppointment(oCalendar, sRowTitle, iYear, iMonth, iDay);
							return !!oAppointment && !!oAppointment.getDomRef();
						},
						success: function (oCalendar) {
							var oAppointment = findAppointment(oCalendar, sRowTitle, iYear, iMonth, iDay);
							Opa5.assert.ok(true, "Eintrag von " + sRowTitle + " gefunden");
							oCalendar.fireAppointmentSelect({ appointment: oAppointment, appointments: [oAppointment], multiSelect: false });
						},
						errorMessage: "Eintrag von " + sRowTitle + " am " + iDay + "." + iMonth + "." + iYear + " nicht gefunden oder nicht gezeichnet"
					});
				}
			},

			assertions: {

				/** Das Detailfenster zeigt diesen Zeitraum und Status. */
				iShouldSeeDetails: function (sZeitraum, sStatusText) {
					this.waitFor({
						id: "detailZeitraum",
						viewName: sViewName,
						searchOpenDialogs: true,
						matchers: new PropertyStrictEquals({ name: "text", value: sZeitraum }),
						success: function () {
							Opa5.assert.ok(true, "Detailfenster zeigt Zeitraum " + sZeitraum);
						},
						errorMessage: "Detailfenster mit Zeitraum " + sZeitraum + " nicht gefunden"
					});
					return this.waitFor({
						id: "detailStatus",
						viewName: sViewName,
						searchOpenDialogs: true,
						matchers: new PropertyStrictEquals({ name: "text", value: sStatusText }),
						success: function () {
							Opa5.assert.ok(true, "Status: " + sStatusText);
						},
						errorMessage: "Status " + sStatusText + " nicht im Detailfenster"
					});
				},

				/**
				 * Bemerkung im Detailfenster sichtbar (eigener Eintrag) oder nicht (andere Person).
				 * Ohne searchOpenDialogs: Dort findet OPA nur gezeichnete Controls – ein ausgeblendetes Feld
				 * wäre gar nicht auffindbar. Das Fenster hängt als "dependent" an der View, daher Suche über die View.
				 */
				iShouldSeeTheRemark: function (bVisible, sText) {
					return this.waitFor({
						id: "detailBemerkung",
						viewName: sViewName,
						visible: false,
						// Warten, bis das Detailfenster offen ist und seine Werte hat – sonst kann die Prüfung
						// vor dem Öffnen laufen und einen alten oder leeren Stand sehen.
						check: function (oText) {
							var oPopover = oText.getParent() && oText.getParent().getParent();
							while (oPopover && !oPopover.isOpen) {
								oPopover = oPopover.getParent();
							}
							var bOffen = !!oPopover && oPopover.isOpen();
							return bOffen && (!bVisible || (oText.getVisible() && oText.getText() === sText));
						},
						success: function (oText) {
							if (bVisible) {
								Opa5.assert.ok(oText.getVisible() && oText.getText() === sText, "Bemerkung sichtbar: " + sText);
							} else {
								Opa5.assert.notOk(oText.getVisible() && !!oText.getText(), "keine Bemerkung sichtbar");
							}
						},
						errorMessage: "Feld Bemerkung nicht gefunden"
					});
				},

				/** Genau diese Zeilen (Personen) in dieser Reihenfolge. */
				iShouldSeeExactlyTheRows: function (aTitles) {
					return this.waitFor({
						id: "calendar",
						viewName: sViewName,
						check: function (oCalendar) {
							return oCalendar.getRows().length > 0;
						},
						success: function (oCalendar) {
							Opa5.assert.deepEqual(rowTitles(oCalendar), aTitles, "Zeilen: " + aTitles.join(", "));
						},
						errorMessage: "Kalender ohne Zeilen"
					});
				},

				/** Mindestens diese Zeilen (Personen). */
				iShouldSeeRowsFor: function (aTitles) {
					return this.waitFor({
						id: "calendar",
						viewName: sViewName,
						check: function (oCalendar) {
							var aIst = rowTitles(oCalendar);
							return aTitles.every(function (s) { return aIst.indexOf(s) !== -1; });
						},
						success: function () {
							Opa5.assert.ok(true, "Zeilen vorhanden: " + aTitles.join(", "));
						},
						errorMessage: "Nicht alle Zeilen vorhanden: " + aTitles.join(", ")
					});
				},

				/** Datensparsamkeit: In der Zeile einer anderen Person keine Bemerkung und kein Home-Office. */
				iShouldSeeNoPrivateDetailsFor: function (sTitle, sBemerkung) {
					return this.waitFor({
						id: "calendar",
						viewName: sViewName,
						success: function (oCalendar) {
							var oRow = oCalendar.getRows().find(function (r) { return r.getTitle() === sTitle; });
							var aTexte = oRow.getAppointments().map(function (a) { return a.getTitle() + " " + a.getText(); });
							Opa5.assert.ok(aTexte.length > 0, sTitle + " hat Einträge");
							Opa5.assert.ok(aTexte.every(function (s) { return s.indexOf(sBemerkung) === -1; }), "keine Bemerkung sichtbar");
							Opa5.assert.ok(aTexte.every(function (s) { return s.indexOf("Home-Office") === -1; }), "kein Home-Office sichtbar");
						},
						errorMessage: "Kalender nicht gefunden"
					});
				},

				iShouldSeeTheEngpassHint: function (bVisible) {
					return this.waitFor({
						id: "engpassInfo",
						viewName: sViewName,
						visible: false,
						check: function (oStrip) {
							return oStrip.getVisible() === bVisible;
						},
						success: function (oStrip) {
							Opa5.assert.ok(true, bVisible ? "Engpass-Hinweis: " + oStrip.getText() : "kein Engpass-Hinweis");
						},
						errorMessage: bVisible ? "Engpass-Hinweis fehlt" : "Engpass-Hinweis sollte nicht erscheinen"
					});
				},

				iShouldBeAbleToSwitchMonthAndWeek: function () {
					return this.waitFor({
						id: "calendar",
						viewName: sViewName,
						success: function (oCalendar) {
							var aViews = oCalendar.getBuiltInViews();
							Opa5.assert.ok(aViews.indexOf("One Month") !== -1 && aViews.indexOf("Week") !== -1, "Monats- und Wochenansicht verfügbar");
						},
						errorMessage: "Kalender nicht gefunden"
					});
				}
			}
		}
	});
});
