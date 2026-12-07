sap.ui.define([
	"sap/ui/test/Opa5",
	"sap/ui/test/actions/EnterText",
	"sap/ui/test/matchers/PropertyStrictEquals",
	"de/hsrm/hrportal/model/Verzeichnis"
], function (Opa5, EnterText, PropertyStrictEquals, Verzeichnis) {
	"use strict";
	var sViewName = "Mitarbeiterverzeichnis";

	function names(oTable) {
		return oTable.getItems().map(function (oItem) {
			var o = oItem.getBindingContext("vz").getObject();
			return o.Vorna + " " + o.Nachn;
		});
	}

	function selectKey(sId, sKey) {
		return function () {
			return this.waitFor({
				id: sId,
				viewName: sViewName,
				success: function (oSelect) {
					oSelect.setSelectedKey(sKey);
					oSelect.fireChange({ selectedItem: oSelect.getSelectedItem() });
				},
				errorMessage: "Auswahl " + sId + " nicht gefunden"
			});
		};
	}

	Opa5.createPageObjects({
		onTheVerzeichnisPage: {

			actions: {

				iSearchFor: function (sText) {
					return this.waitFor({
						id: "searchField",
						viewName: sViewName,
						actions: new EnterText({ text: sText }),
						errorMessage: "Suchfeld nicht gefunden"
					});
				},

				iFilterByOrg: function (sOrg) {
					return selectKey("orgFilter", sOrg).call(this);
				},

				iFilterByStatus: function (sStatus) {
					return selectKey("statusFilter", sStatus).call(this);
				}
			},

			assertions: {

				/** Genau diese Personen (Reihenfolge egal). */
				iShouldSeeExactly: function (aNames) {
					var aSoll = aNames.slice().sort();
					return this.waitFor({
						id: "directoryTable",
						viewName: sViewName,
						check: function (oTable) {
							return JSON.stringify(names(oTable).sort()) === JSON.stringify(aSoll);
						},
						success: function () {
							Opa5.assert.ok(true, "Treffer: " + aNames.join(", "));
						},
						errorMessage: "Erwartet genau: " + aNames.join(", ")
					});
				},

				iShouldSeeAtLeast: function (aNames) {
					return this.waitFor({
						id: "directoryTable",
						viewName: sViewName,
						check: function (oTable) {
							var aIst = names(oTable);
							return aNames.every(function (s) { return aIst.indexOf(s) !== -1; });
						},
						success: function () {
							Opa5.assert.ok(true, "Im Verzeichnis: " + aNames.join(", "));
						},
						errorMessage: "Nicht alle im Verzeichnis: " + aNames.join(", ")
					});
				},

				iShouldSeeTheEmail: function (sEmail) {
					return this.waitFor({
						id: "detailEmail",
						viewName: sViewName,
						matchers: new PropertyStrictEquals({ name: "text", value: sEmail }),
						success: function () {
							Opa5.assert.ok(true, "Detailkarte zeigt " + sEmail);
						},
						errorMessage: "Detailkarte zeigt nicht " + sEmail
					});
				},

				/** Akzeptanzkriterium: keine privaten Daten in den geladenen Einträgen. */
				iShouldSeeNoPrivateData: function () {
					return this.waitFor({
						id: "directoryTable",
						viewName: sViewName,
						check: function (oTable) {
							return oTable.getItems().length > 0;
						},
						success: function (oTable) {
							var aGefunden = [];
							oTable.getItems().forEach(function (oItem) {
								var o = oItem.getBindingContext("vz").getObject();
								Verzeichnis.PRIVATE_FELDER.forEach(function (s) {
									if (o[s] !== undefined) {
										aGefunden.push(s);
									}
								});
							});
							Opa5.assert.deepEqual(aGefunden, [], "keine privaten Felder (Anschrift, Bank, Daten zur Person) geladen");
						},
						errorMessage: "Verzeichnis leer"
					});
				}
			}
		}
	});
});
