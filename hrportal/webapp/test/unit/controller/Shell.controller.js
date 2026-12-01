/*global QUnit*/

sap.ui.define([
	"de/hsrm/hrportal/controller/Shell.controller"
], function (Controller) {
	"use strict";

	QUnit.module("Shell Controller");

	QUnit.test("Initialen für den Avatar", function (assert) {
		var oController = new Controller();
		assert.strictEqual(oController.formatInitials("Max Mustermann"), "MM");
		assert.strictEqual(oController.formatInitials("  hanna   test "), "HT");
		assert.strictEqual(oController.formatInitials("Paul Peter Probe"), "PP", "höchstens zwei Buchstaben");
		assert.strictEqual(oController.formatInitials(""), "");
		assert.strictEqual(oController.formatInitials(null), "");
	});
});
