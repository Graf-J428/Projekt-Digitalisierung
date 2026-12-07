/**
 * Controller der Seite "Genehmigungen" (KAN-73).
 * Regeln (wer was entscheiden darf) stehen in model/Genehmigung.js, Datenzugriff in model/GenehmigungService.js.
 */
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/core/format/DateFormat",
	"sap/m/MessageToast",
	"de/hsrm/hrportal/model/formatter",
	"de/hsrm/hrportal/model/Abwesenheit",
	"de/hsrm/hrportal/model/Genehmigung",
	"de/hsrm/hrportal/model/GenehmigungService",
	"de/hsrm/hrportal/model/AbwesenheitService",
	"de/hsrm/hrportal/model/Zeit"
], function (Controller, JSONModel, Filter, FilterOperator, DateFormat, MessageToast,
	formatter, Abwesenheit, Genehmigung, GenehmigungService, AbwesenheitService, Zeit) {
	"use strict";

	var oDateTimeFormat = DateFormat.getDateTimeInstance({ pattern: "dd.MM.yyyy, HH:mm" });

	return Controller.extend("de.hsrm.hrportal.controller.Genehmigungen", {

		formatter: formatter,

		onInit: function () {
			this.getView().setModel(new JSONModel({
				title: "",
				subtitle: "",
				busy: false,
				error: "",
				count: 0,
				filters: [],
				filterKey: ""
			}), "view");
			// "gen": offene Anträge zur Entscheidung
			this.getView().setModel(new JSONModel({ antraege: [] }), "gen");
			// "sel": ausgewählter Antrag mit Kommentar
			this.getView().setModel(new JSONModel({}), "sel");

			this.getOwnerComponent().getRouter().getRoute("genehmigungen")
				.attachPatternMatched(this._onRouteMatched, this);
		},

		_onRouteMatched: function () {
			var oComponent = this.getOwnerComponent();
			if (!oComponent.getModel("session").getProperty("/loggedIn")) {
				return;
			}
			var bAlle = oComponent.hasPermission("genehmigungen.alle");
			var oView = this._model("view");
			oView.setProperty("/title", this._text("navGenehmigungen"));
			oView.setProperty("/subtitle", this._text(bAlle ? "genSubtitleAlle" : "genSubtitleTeam"));
			oView.setProperty("/filterKey", "");
			this._load();
		},

		/**
		 * Lädt die offenen Anträge, die die angemeldete Person entscheiden darf.
		 * @param {string} [sSelectId] danach diesen Antrag auswählen (sonst den ersten)
		 * @returns {Promise} erfüllt nach dem Laden
		 */
		_load: function (sSelectId) {
			var oComponent = this.getOwnerComponent();
			var sOwnPernr = oComponent.getModel("session").getProperty("/pernr");
			var bAlle = oComponent.hasPermission("genehmigungen.alle");
			var oView = this._model("view");
			oView.setProperty("/busy", true);
			oView.setProperty("/error", "");

			return GenehmigungService.getOffeneAntraege(oComponent.getModel(), sOwnPernr, bAlle).then(function (aAntraege) {
				// Zusätzlich im Frontend: nie eigene, nur offene, ohne ".alle" nur direkt Unterstellte
				var aOffene = Genehmigung.offeneFuer(aAntraege, sOwnPernr, bAlle);
				this._model("gen").setProperty("/antraege", aOffene);
				oView.setProperty("/count", aOffene.length);
				this._buildFilters(aOffene);
				this._applyFilter();
				this._selectById(sSelectId);
			}.bind(this), function () {
				oView.setProperty("/error", this._text("genErrorLoad"));
			}.bind(this)).finally(function () {
				oView.setProperty("/busy", false);
			});
		},

		/**
		 * Filterknöpfe: "Alle offen (n)" und je vorhandener Art "Urlaub (n)" usw.
		 */
		_buildFilters: function (aOffene) {
			var mCount = {};
			aOffene.forEach(function (o) {
				mCount[o.Art] = (mCount[o.Art] || 0) + 1;
			});
			var aFilters = [{ key: "", text: this._text("genFilterAlle", [aOffene.length]) }];
			Abwesenheit.ARTEN.concat([Zeit.ART]).forEach(function (sArt) {
				if (mCount[sArt]) {
					aFilters.push({ key: sArt, text: this._text("genFilterArt", [this._text("abwArt" + sArt), mCount[sArt]]) });
				}
			}, this);
			var oView = this._model("view");
			oView.setProperty("/filters", aFilters);
			if (!mCount[oView.getProperty("/filterKey")]) {
				oView.setProperty("/filterKey", "");
			}
		},

		onFilterChange: function () {
			this._applyFilter();
			this._selectById(null);
		},

		_applyFilter: function () {
			var sArt = this._model("view").getProperty("/filterKey");
			var oBinding = this.byId("requestList").getBinding("items");
			if (oBinding) {
				oBinding.filter(sArt ? [new Filter("Art", FilterOperator.EQ, sArt)] : []);
			}
		},

		/**
		 * Wählt einen Antrag in der Liste aus (oder den ersten sichtbaren).
		 * @param {string} [sAntragId] Antragsnummer
		 */
		_selectById: function (sAntragId) {
			var oList = this.byId("requestList");
			var aItems = oList.getItems();
			var oItem = aItems.find(function (o) {
				return o.getBindingContext("gen").getProperty("AntragId") === sAntragId;
			}) || aItems[0];
			if (oItem) {
				oList.setSelectedItem(oItem);
				this._showDetails(oItem.getBindingContext("gen").getObject());
			} else {
				this._model("sel").setData({});
			}
		},

		onSelect: function (oEvent) {
			this._showDetails(oEvent.getParameter("listItem").getBindingContext("gen").getObject());
		},

		/**
		 * Zeigt Details eines Antrags; bei Urlaub mit "Resturlaub danach".
		 * @param {object} oAntrag Antrag
		 */
		_showDetails: function (oAntrag) {
			var oSel = this._model("sel");
			oSel.setData(Object.assign({}, oAntrag, {
				title: this._text("genDetailTitle", [this._text("abwArt" + oAntrag.Art), oAntrag.Ename || oAntrag.Pernr]),
				eingereicht: oAntrag.EingereichtAm ? this._text("genEingereichtAm", [oDateTimeFormat.format(oAntrag.EingereichtAm)]) : "",
				tageText: oAntrag.Tage === null ? "" : formatter.days(oAntrag.Tage) + (oAntrag.HalberTag ? " (" + this._text("genHalberTag") + ")" : ""),
				// Zeitkorrektur: Gegenüberstellung bisher/neu (KAN-76)
				vergleich: oAntrag.Korrektur ? Zeit.vergleich(oAntrag.Korrektur).map(function (z) {
					return Object.assign(z, { label: this._text("zeitFeld" + z.feld) });
				}, this) : [],
				restDanach: "…",
				kommentar: "",
				kommentarState: "None",
				kommentarStateText: "",
				error: ""
			}));
			if (oAntrag.Art !== "URLAUB") {
				return;
			}
			// Resturlaub der Person: Kontingent des Jahres minus ihre offenen Urlaubsanträge (inkl. dieses)
			var iJahr = Abwesenheit.toUtcDay(oAntrag.Begda).getUTCFullYear();
			var aOffeneDerPerson = this._model("gen").getProperty("/antraege").filter(function (o) {
				return o.Pernr === oAntrag.Pernr;
			});
			AbwesenheitService.getKontingent(this.getOwnerComponent().getModel(), oAntrag.Pernr, iJahr).then(function (oKontingent) {
				if (oSel.getProperty("/AntragId") !== oAntrag.AntragId) {
					return; // inzwischen anderer Antrag gewählt
				}
				var fRest = Genehmigung.restDanach(oKontingent, aOffeneDerPerson);
				oSel.setProperty("/restDanach", fRest === null ? this._text("genRestUnbekannt") : this._text("genRestTage", [formatter.days(fRest)]));
			}.bind(this));
		},

		onKommentarChange: function () {
			var oSel = this._model("sel");
			oSel.setProperty("/kommentarState", "None");
			oSel.setProperty("/kommentarStateText", "");
			oSel.setProperty("/error", "");
		},

		onApprove: function () {
			this._decide(true);
		},

		onReject: function () {
			this._decide(false);
		},

		/**
		 * Prüft und speichert die Entscheidung.
		 * @param {boolean} bGenehmigen true = genehmigen, false = ablehnen
		 */
		_decide: function (bGenehmigen) {
			var oComponent = this.getOwnerComponent();
			if (!oComponent.hasPermission("genehmigungen.genehmigen")) {
				return;
			}
			var oSel = this._model("sel");
			var oAntrag = oSel.getData();
			var sOwnPernr = oComponent.getModel("session").getProperty("/pernr");
			var aFehler = Genehmigung.pruefen(oAntrag, bGenehmigen, oAntrag.kommentar, sOwnPernr);
			if (aFehler.length) {
				var sText = this._text(aFehler[0]);
				if (aFehler[0] === "genErrorBegruendungFehlt") {
					oSel.setProperty("/kommentarState", "Error");
					oSel.setProperty("/kommentarStateText", sText);
				}
				oSel.setProperty("/error", sText);
				return;
			}

			var oView = this._model("view");
			oView.setProperty("/busy", true);
			var sName = oAntrag.Ename || oAntrag.Pernr;
			GenehmigungService.entscheiden(oComponent.getModel(), oAntrag.AntragId, bGenehmigen, oAntrag.kommentar, oAntrag.Art).then(function () {
				MessageToast.show(this._text(bGenehmigen ? "genApproved" : "genRejected", [sName]));
				return this._load();
			}.bind(this), function () {
				oView.setProperty("/busy", false);
				oSel.setProperty("/error", this._text("genErrorSave"));
			}.bind(this));
		},

		/* ===================== Formatter mit Texten ===================== */

		formatArtRange: function (sArt, vVon, vBis) {
			return sArt ? this._text("abwArt" + sArt) + " · " + formatter.dateRange(vVon, vBis) : "";
		},

		formatInitials: function (sName) {
			var aParts = (sName || "").trim().split(/\s+/);
			return formatter.initials(aParts[0], aParts.length > 1 ? aParts[aParts.length - 1] : "");
		},

		/* ===================== Hilfsfunktionen ===================== */

		_model: function (sName) {
			return this.getView().getModel(sName);
		},

		_text: function (sKey, aArgs) {
			return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		}
	});
});
