/**
 * Root-Component des Personal-Portals.
 * Lädt die Konfiguration aus der manifest.json, legt das Session-Modell an,
 * prüft Berechtigungen anhand der Matrix (model/permissions.json, KAN-27),
 * schützt alle Seiten zentral (Login + Rolle), setzt das Design
 * (model/design.json, Hell/Dunkel KAN-83), überwacht die Inaktivität
 * (Session-Timeout) und startet den Router.
 */
sap.ui.define([
	"sap/ui/core/UIComponent",
	"sap/ui/core/Theming",
	"sap/ui/model/json/JSONModel",
	"sap/ui/util/Storage",
	"de/hsrm/hrportal/model/models"
], function (UIComponent, Theming, JSONModel, Storage, models) {
	"use strict";

	// Merkt sich die Wahl Hell/Dunkel im Browser (nur eine Komfort-Einstellung, keine Personaldaten)
	var oStorage = new Storage(Storage.Type.local, "hrportal");
	var STORAGE_KEY_DARK = "darkMode";

	// Nach 5 Minuten ohne Maus-, Tastatur- oder Touch-Eingabe wird automatisch abgemeldet.
	// Zum Testen lokal z. B. index.html?timeout=15 aufrufen (Wert in Sekunden).
	var DEFAULT_TIMEOUT_SECONDS = 5 * 60;
	var CHECK_INTERVAL_MS = 1000;
	var ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "touchstart", "wheel", "scroll"];

	return UIComponent.extend("de.hsrm.hrportal.Component", {
		metadata: {
			manifest: "json",
			interfaces: ["sap.ui.core.IAsyncContentCreation"]
		},

		init: function () {
			// Basisklasse initialisieren (Modelle aus dem Manifest werden hier angelegt)
			UIComponent.prototype.init.apply(this, arguments);

			// Geräte-Modell (vom Fiori Generator), z. B. für Phone/Desktop-Unterscheidung in Views
			this.setModel(models.createDeviceModel(), "device");

			// Session-Modell: merkt sich, wer angemeldet ist und welche Rollen er hat
			this.setModel(new JSONModel(this.getEmptySession()), "session");

			// Berechtigungen des angemeldeten Benutzers als true/false je Schlüssel aus permissions.json,
			// damit Views direkt binden können, z. B. visible="{access>/zeiten.bearbeiten}"
			this.setModel(new JSONModel({}), "access");

			// Oberflächen-Zustand (z. B. Dunkelmodus), an den sich Views binden können
			// mock: App läuft mit Testdaten (Adresse ?mock=true, siehe init.js) → Hinweis in der Kopfzeile
			this.setModel(new JSONModel({
				dark: false,
				mock: new URLSearchParams(window.location.search).get("mock") === "true"
			}), "ui");
			// JSON-Modelle laden asynchron → Design erst setzen, wenn design.json da ist
			this.getModel("design").dataLoaded().then(this._applyDesign.bind(this));

			// Inaktivität überwachen
			this._iTimeoutMs = this._readTimeoutSeconds() * 1000;
			this._startActivityWatch();

			// Jede Seite zentral schützen (Login und Rolle), statt in jedem Controller einzeln
			this.getRouter().attachRouteMatched(this._onRouteMatched, this);

			// Router starten: leere URL (#) zeigt die Login-Seite
			this.getRouter().initialize();
		},

		/* ===================== Design ===================== */

		/**
		 * Liest model/design.json und setzt Marke und Hell/Dunkel.
		 * Reihenfolge für Hell/Dunkel: eigene Wahl des Benutzers → Systemeinstellung → darkModeDefault.
		 */
		_applyDesign: function () {
			var oDesign = this.getModel("design").getData();
			document.documentElement.classList.toggle("hrBrand", oDesign.brand === "styleguide");

			var bDark;
			try {
				bDark = oStorage.get(STORAGE_KEY_DARK);
			} catch (e) {
				bDark = null; // Speicher im Browser nicht verfügbar – dann eben ohne Merken
			}
			if (typeof bDark !== "boolean") {
				bDark = oDesign.followSystem && window.matchMedia
					? window.matchMedia("(prefers-color-scheme: dark)").matches
					: !!oDesign.darkModeDefault;
			}
			this.setDarkMode(bDark, false);
		},

		/**
		 * Schaltet zwischen hellem und dunklem Design um (KAN-83).
		 * Wechselt das UI5-Theme (Standard-Bedienelemente) und die Tokens (eigene Bausteine).
		 * @param {boolean} bDark true = dunkel
		 * @param {boolean} [bRemember=true] Wahl im Browser speichern
		 */
		setDarkMode: function (bDark, bRemember) {
			var oDesign = this.getModel("design").getData();
			this.getModel("ui").setProperty("/dark", bDark);
			document.documentElement.classList.toggle("hrDark", bDark);
			Theming.setTheme(bDark ? oDesign.darkTheme : oDesign.lightTheme);
			if (bRemember !== false) {
				try {
					oStorage.put(STORAGE_KEY_DARK, bDark);
				} catch (e) {
					// Speichern nicht möglich (z. B. privater Modus) – Umschalten funktioniert trotzdem
				}
			}
		},

		/* ===================== Navigation und Seitenschutz ===================== */

		/**
		 * Sucht einen Eintrag aus model/navigation.json (linke Navigation oder Kopfzeile).
		 * @param {string} sKey Routenname, z. B. "meineDaten"
		 * @returns {object|undefined} Eintrag mit textKey, icon, permission, mockup, ticket
		 */
		getNavItem: function (sKey) {
			var oNav = this.getModel("navigation").getData();
			var aAll = (oNav.header || []).concat(oNav.hidden || []);
			(oNav.sections || []).forEach(function (oSection) {
				aAll = aAll.concat(oSection.items || []);
			});
			return aAll.find(function (oItem) {
				return oItem.key === sKey;
			});
		},

		/**
		 * Zentraler Schutz aller Seiten (KAN-49, KAN-50):
		 * ohne Login → Login-Seite, ohne passende Rolle → "Keine Berechtigung".
		 * Welche Berechtigung eine Seite braucht, steht in model/navigation.json.
		 */
		_onRouteMatched: function (oEvent) {
			var sRoute = oEvent.getParameter("name");
			if (sRoute === "login" || sRoute === "start") {
				return;
			}
			var oRouter = this.getRouter();
			if (!this.getModel("session").getProperty("/loggedIn")) {
				oRouter.navTo("login", {}, true);
				return;
			}
			if (sRoute === "notAuthorized") {
				return;
			}
			var oItem = this.getNavItem(sRoute);
			var sPermission = oItem ? oItem.permission : sRoute;
			if (!this.hasPermission(sPermission)) {
				oRouter.navTo("notAuthorized", {}, true);
			}
		},

		/**
		 * Leerer Zustand = niemand angemeldet.
		 * @param {boolean} [bTimedOut] true, wenn wegen Inaktivität abgemeldet wurde
		 * @returns {object} leere Session
		 */
		getEmptySession: function (bTimedOut) {
			return {
				loggedIn: false,
				timedOut: !!bTimedOut,
				username: "",
				pernr: "",
				name: "",
				orgUnit: "",
				roles: [],
				roleText: ""
			};
		},

		/**
		 * Wird nach erfolgreichem Login aufgerufen.
		 * @param {object} oUser Benutzer aus den Testdaten
		 * @param {string} sRoleText lesbarer Name der höchsten Rolle
		 */
		login: function (oUser, sRoleText) {
			this.getModel("session").setData({
				loggedIn: true,
				timedOut: false,
				username: oUser.username,
				pernr: oUser.pernr || "",
				name: oUser.name,
				orgUnit: oUser.orgUnit,
				roles: oUser.roles.slice(),
				roleText: sRoleText
			});
			this._updateAccess();
			this._iLastActivity = Date.now();
			this.getRouter().navTo("home", {}, true);
		},

		/**
		 * Abmelden: Session leeren und zurück zum Login.
		 * @param {boolean} [bTimedOut] true bei automatischer Abmeldung
		 */
		logout: function (bTimedOut) {
			this.getModel("session").setData(this.getEmptySession(bTimedOut));
			this._updateAccess();
			this.getRouter().navTo("login", {}, true);
		},

		/**
		 * Prüft anhand der Berechtigungsmatrix, ob der angemeldete Benutzer
		 * eine Funktion nutzen darf (mindestens eine seiner Rollen ist erlaubt).
		 * @param {string} sPermission Schlüssel aus permissions.json, z. B. "genehmigungen"
		 * @returns {boolean}
		 */
		hasPermission: function (sPermission) {
			var aAllowed = this.getModel("permissions").getProperty("/" + sPermission) || [];
			var aRoles = this.getModel("session").getProperty("/roles") || [];
			return aRoles.some(function (sRole) {
				return aAllowed.indexOf(sRole) !== -1;
			});
		},

		/**
		 * Füllt das Modell "access" neu: für jeden Schlüssel aus permissions.json
		 * true/false für den angemeldeten Benutzer. Nach Login und Logout aufrufen.
		 * Hinweis: Das Ausblenden im Frontend ersetzt nicht die Prüfung im OData-Service.
		 */
		_updateAccess: function () {
			var oMatrix = this.getModel("permissions").getData() || {};
			var oAccess = {};
			Object.keys(oMatrix).forEach(function (sKey) {
				if (sKey.charAt(0) !== "_") {
					oAccess[sKey] = this.hasPermission(sKey);
				}
			}, this);
			this.getModel("access").setData(oAccess);
		},

		/**
		 * Merkt sich jede Benutzeraktivität und prüft jede Sekunde,
		 * ob die erlaubte Inaktivitätszeit überschritten ist.
		 */
		_startActivityWatch: function () {
			var that = this;
			this._iLastActivity = Date.now();
			this._fnActivity = function () {
				that._iLastActivity = Date.now();
			};
			ACTIVITY_EVENTS.forEach(function (sEvent) {
				document.addEventListener(sEvent, that._fnActivity, { passive: true, capture: true });
			});
			this._iTimer = setInterval(function () {
				var bLoggedIn = that.getModel("session").getProperty("/loggedIn");
				if (bLoggedIn && Date.now() - that._iLastActivity >= that._iTimeoutMs) {
					that.logout(true);
				}
			}, CHECK_INTERVAL_MS);
		},

		_readTimeoutSeconds: function () {
			var iParam = parseInt(new URLSearchParams(window.location.search).get("timeout"), 10);
			return iParam > 0 ? iParam : DEFAULT_TIMEOUT_SECONDS;
		},

		destroy: function () {
			var that = this;
			this.getRouter().detachRouteMatched(this._onRouteMatched, this);
			clearInterval(this._iTimer);
			ACTIVITY_EVENTS.forEach(function (sEvent) {
				document.removeEventListener(sEvent, that._fnActivity, { capture: true });
			});
			UIComponent.prototype.destroy.apply(this, arguments);
		}
	});
});
