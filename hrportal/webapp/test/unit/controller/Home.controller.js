/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/controller/Home.controller"
], function (Controller) {
	"use strict";

	QUnit.module("Home Controller");

	QUnit.test("Der Home-Controller lässt sich anlegen", function (assert) {
		// onInit braucht View und Router, deshalb wird hier nur das Anlegen geprüft
		var oController = new Controller();
		assert.ok(oController);
		assert.strictEqual(typeof oController.onTilePress, "function");
		assert.strictEqual(typeof oController.onLogout, "function");
	});

});
