sap.ui.define([
	"sap/ui/test/Opa5"
], function (Opa5) {
	"use strict";
	var sViewName = "Urlaubsplan";

	function rowTitles(oCalendar) {
		return oCalendar.getRows().map(function (oRow) { return oRow.getTitle(); });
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
				}
			},

			assertions: {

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
