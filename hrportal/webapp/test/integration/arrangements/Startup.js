sap.ui.define([
	"sap/ui/test/Opa5",
	"de/hsrm/hrportal/localService/mockserver"
], function (Opa5, mockserver) {
	"use strict";

	return Opa5.extend("integration.arrangements.Startup", {

		iStartMyApp: function (oOptionsParameter) {
			var oOptions = oOptionsParameter || {};

			// start the app with a minimal delay to make tests fast but still async to discover basic timing issues
			oOptions.delay = oOptions.delay || 50;

			// Tests laufen immer mit Testdaten: Mockserver vor der App starten (KAN-69)
			this.iWaitForPromise(mockserver.init({ delay: oOptions.delay }));

			// start the app UI component
			this.iStartMyUIComponent({
				componentConfig: {
					name: "de.hsrm.hrportal",
					async: true
				},
				hash: oOptions.hash,
				autoWait: oOptions.autoWait
			});
		}
	});
});
