/**
 * Controller von Urlaubsplan / Teamkalender (KAN-75).
 * Dieselbe View hängt an zwei Routen ("urlaubsplan", "teamKalender"); welche gemeint ist,
 * ergibt sich aus der View-ID (= Target-ID in manifest.json).
 * Regeln in model/Urlaubsplan.js, Daten über AbwesenheitService (eigene) und UrlaubsplanService (Team).
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/format/DateFormat",
	"sap/m/library",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/Abwesenheit",
	"de/hsrm/hrportal/model/Urlaubsplan",
	"de/hsrm/hrportal/model/AbwesenheitService",
	"de/hsrm/hrportal/model/UrlaubsplanService"
], function (Controller, JSONModel, DateFormat, mobileLibrary, formatter, Abwesenheit, Urlaubsplan,
	AbwesenheitService, UrlaubsplanService) {
	"use strict";

	var BuiltInView = mobileLibrary.PlanningCalendarBuiltInView;
	/** Ab so vielen gleichzeitig abwesenden Personen gilt ein Tag als Engpass. */
	var MIN_ENGPASS = 2;
	var oDayMonthFormat = DateFormat.getDateInstance({ pattern: "dd.MM.", UTC: true });

	return Controller.extend("de.hsrm.hrportal.controller.Urlaubsplan", {

		formatter: formatter,

		onInit: function () {
			var oToday = new Date();
			this.getView().setModel(new JSONModel({
				title: "", subtitle: "", busy: false, error: "", team: false, engpass: "",
				kpi: { restLabel: "", rest: "–", genehmigtLabel: "", genehmigt: "–", offen: "–", team: "–" }
			}), "view");
			// "detail": Inhalt des Detailfensters zu einem Kalendereintrag
			this.getView().setModel(new JSONModel({}), "detail");
			this.getView().setModel(new JSONModel({
				rows: [],
				startDate: new Date(oToday.getFullYear(), oToday.getMonth(), 1)
			}), "plan");
			this._aAlle = []; // eigene und Team-Anträge für Engpässe

			var oCalendar = this.byId("calendar");
			oCalendar.setBuiltInViews([BuiltInView.OneMonth, BuiltInView.Week]);
			oCalendar.setViewKey(BuiltInView.OneMonth);

			// Welche Route gehört zu dieser View-Instanz? ("urlaubsplan" oder "teamKalender")
			this._sRoute = this.getOwnerComponent().getLocalId(this.getView().getId());
			this.getOwnerComponent().getRouter().getRoute(this._sRoute)
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			var oSession = oComponent.getModel("session");
			if (!oSession.getProperty("/loggedIn")) {
				return;
			}
			var bTeam = oComponent.hasPermission("teamKalender");
			var oView = this._model("view");
			oView.setProperty("/team", bTeam);
			oView.setProperty("/title", this._text(this._sRoute === "teamKalender" ? "navTeamKalender" : "navUrlaubsplan"));
			oView.setProperty("/subtitle", this._text(bTeam ? "upSubtitleTeam" : "upSubtitleOwn"));

			var sPernr = oSession.getProperty("/pernr");
			if (!sPernr) {
				oView.setProperty("/error", this._text("profilErrorNoPernr"));
				return;
			}
			this._load(sPernr, oSession.getProperty("/name"), bTeam, oComponent.hasPermission("teamKalender.alle"));
		},

		/**
		 * Lädt eigene Anträge, Kontingent und – mit Berechtigung – die Abwesenheiten des Teams.
		 */
		_load: function (sPernr, sName, bTeam, bAlle) {
			var oModel = this.getOwnerComponent().getModel();
			var oView = this._model("view");
			var iJahr = new Date().getFullYear();
			oView.setProperty("/busy", true);
			oView.setProperty("/error", "");

			Promise.all([
				AbwesenheitService.getAntraege(oModel, sPernr),
				AbwesenheitService.getKontingent(oModel, sPernr, iJahr),
				bTeam ? UrlaubsplanService.getTeamAntraege(oModel, sPernr, bAlle) : Promise.resolve([])
			]).then(function (aResults) {
				var aEigene = aResults[0], oKontingent = aResults[1], aTeam = aResults[2];
				this._buildRows(sPernr, sName, aEigene, aTeam);
				this._aAlle = aEigene.map(function (o) { return Object.assign({ Ename: sName }, o); }).concat(aTeam);
				this._updateKpis(aEigene, oKontingent, aTeam, iJahr, bTeam);
				this._updateEngpass();
			}.bind(this), function () {
				oView.setProperty("/error", this._text("upErrorLoad"));
			}.bind(this)).finally(function () {
				oView.setProperty("/busy", false);
			});
		},

		/**
		 * Eine Kalenderzeile je Person: zuerst man selbst, dann das Team nach Namen.
		 */
		_buildRows: function (sPernr, sName, aEigene, aTeam) {
			var aRows = [{
				pernr: sPernr,
				title: this._text("upRowOwn", [sName]),
				text: "",
				appointments: this._appointments(aEigene, true, sName)
			}];
			var mTeam = {};
			aTeam.forEach(function (o) {
				(mTeam[o.Pernr] = mTeam[o.Pernr] || { name: o.Ename || o.Pernr, antraege: [] }).antraege.push(o);
			});
			Object.keys(mTeam).sort(function (a, b) {
				return mTeam[a].name.localeCompare(mTeam[b].name, "de");
			}).forEach(function (sTeamPernr) {
				aRows.push({
					pernr: sTeamPernr,
					title: mTeam[sTeamPernr].name,
					text: "",
					appointments: this._appointments(mTeam[sTeamPernr].antraege, false, mTeam[sTeamPernr].name)
				});
			}, this);
			this._model("plan").setProperty("/rows", aRows);
		},

		/**
		 * Kalendereinträge einer Person. Beantragt = gestrichelt (tentative) + Symbol, genehmigt = gefüllt.
		 */
		_appointments: function (aAntraege, bEigene, sPerson) {
			return aAntraege.map(function (o) {
				return Urlaubsplan.eintrag(o, bEigene);
			}).filter(Boolean).map(function (e) {
				var bOffen = e.status === Abwesenheit.STATUS.BEANTRAGT;
				// Bei anderen nur "Urlaub" oder "Abwesend" (Datensparsamkeit), bei sich selbst die Art
				var sArt = bEigene ? this._text("abwArt" + e.art) : this._text(e.kategorie === "urlaub" ? "abwArtURLAUB" : "upAbwesend");
				return {
					key: e.key,
					start: e.start,
					end: e.end,
					title: bOffen ? this._text("upBeantragt", [sArt]) : sArt,
					text: [this._text(e.tage === "1.0" || e.tage === 1 ? "abwCalcEinTag" : "abwCalcTage", [formatter.days(e.tage)]), e.bemerkung]
						.filter(Boolean).join(" · "),
					type: e.kategorie === "urlaub" ? "Type06" : "Type10",
					icon: bOffen ? "sap-icon://pending" : "sap-icon://sys-enter-2",
					tentative: bOffen,
					// für das Detailfenster
					detail: {
						own: bEigene,
						person: sPerson,
						title: sArt,
						zeitraum: formatter.dateRange(e.von, e.bis),
						tage: formatter.days(e.tage),
						status: e.status,
						statusText: this._text("abwStatus" + e.status),
						bemerkung: e.bemerkung
					}
				};
			}, this);
		},

		_updateKpis: function (aEigene, oKontingent, aTeam, iJahr, bTeam) {
			var oKpi = Urlaubsplan.kennzahlen(aEigene, oKontingent, iJahr);
			var oView = this._model("view");
			oView.setProperty("/kpi/restLabel", this._text("upKpiRest", [String(iJahr)]));
			oView.setProperty("/kpi/rest", oKpi.rest === null ? "–"
				: this._text("upKpiRestValue", [formatter.days(oKpi.rest), formatter.days(oKpi.anspruch)]));
			oView.setProperty("/kpi/genehmigtLabel", this._text("upKpiGenehmigt", [String(iJahr)]));
			oView.setProperty("/kpi/genehmigt", this._text("abwCalcTage", [formatter.days(oKpi.genehmigt)]));
			oView.setProperty("/kpi/offen", this._text("upKpiOffenValue", [oKpi.offenAnzahl, formatter.days(oKpi.offenTage)]));
			if (bTeam) {
				var oWoche = Urlaubsplan.woche(new Date());
				var iPersonen = 1 + Object.keys(aTeam.reduce(function (m, o) { m[o.Pernr] = true; return m; }, {})).length;
				var iAbwesend = Urlaubsplan.abwesendePersonen(this._aAlle, oWoche.von, oWoche.bis);
				oView.setProperty("/kpi/team", this._text("upKpiTeamValue", [iAbwesend, iPersonen]));
			}
		},

		onRangeChange: function () {
			this._updateEngpass();
		},

		/**
		 * Engpass-Hinweis für den sichtbaren Zeitraum (Monat oder Woche) – nur im Teamkalender.
		 */
		_updateEngpass: function () {
			var oView = this._model("view");
			if (!oView.getProperty("/team")) {
				oView.setProperty("/engpass", "");
				return;
			}
			var oCalendar = this.byId("calendar");
			var oStart = oCalendar.getStartDate() || new Date();
			var oVon, oBis;
			if (oCalendar.getViewKey() === BuiltInView.Week) {
				var oWoche = Urlaubsplan.woche(oStart);
				oVon = oWoche.von;
				oBis = oWoche.bis;
			} else {
				oVon = new Date(Date.UTC(oStart.getFullYear(), oStart.getMonth(), 1));
				oBis = new Date(Date.UTC(oStart.getFullYear(), oStart.getMonth() + 1, 0));
			}
			var aEngpaesse = Urlaubsplan.engpaesse(this._aAlle, oVon, oBis, MIN_ENGPASS);
			if (!aEngpaesse.length) {
				oView.setProperty("/engpass", "");
				return;
			}
			var aTage = aEngpaesse.map(function (e) { return oDayMonthFormat.format(e.tag); });
			var mNamen = {};
			aEngpaesse.forEach(function (e) { e.namen.forEach(function (n) { mNamen[n] = true; }); });
			oView.setProperty("/engpass", this._text("upEngpass", [
				aTage.length > 5 ? aTage.slice(0, 5).join(", ") + " …" : aTage.join(", "),
				MIN_ENGPASS,
				Object.keys(mNamen).sort().join(", ")
			]));
		},

		/**
		 * Klick auf einen Eintrag (genehmigt oder beantragt): Detailfenster am Eintrag öffnen.
		 */
		onAppointmentSelect: function (oEvent) {
			var oAppointment = oEvent.getParameter("appointment");
			if (!oAppointment) {
				return; // Mehrfachauswahl oder Klick ins Leere
			}
			var oContext = oAppointment.getBindingContext("plan");
			if (!oContext) {
				return;
			}
			this._model("detail").setData(Object.assign({}, oContext.getProperty("detail")));
			this._getDetailsPopover().then(function (oPopover) {
				oPopover.openBy(oAppointment);
			});
		},

		_getDetailsPopover: function () {
			if (!this._pDetailsPopover) {
				this._pDetailsPopover = this.loadFragment({
					name: "de.hsrm.hrportal.view.fragments.AppointmentDetails"
				});
			}
			return this._pDetailsPopover;
		},

		onCloseDetails: function () {
			this.byId("appointmentPopover").close();
		},

		onShowMyRequests: function () {
			this.byId("appointmentPopover").close();
			this.getOwnerComponent().getRouter().navTo("abwesenheiten");
		},

		onRequest: function () {
			this.getOwnerComponent().getRouter().navTo("abwesenheiten");
		},

		_model: function (sName) {
			return this.getView().getModel(sName);
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
