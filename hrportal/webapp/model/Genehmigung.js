/**
 * Fachregeln für Genehmigungen (KAN-73), ohne Oberfläche – gut testbar.
 * Das Backend muss dieselben Regeln selbst prüfen (Vier-Augen-Prinzip, nur direkt Unterstellte).
 */
sap.ui.define([
	"de/hsrm/hrportal/model/Abwesenheit"
], function (Abwesenheit) {
	"use strict";

	return {

		/**
		 * Offene Anträge, die die angemeldete Person entscheiden darf.
		 * - Führungskraft: nur Anträge, bei denen sie als Genehmiger eingetragen ist (direkt Unterstellte)
		 * - Personalabteilung ("genehmigungen.alle"): alle offenen Anträge
		 * - Eigene Anträge nie (Vier-Augen-Prinzip)
		 * @param {Array<object>} aAntraege Anträge { Pernr, Status, GenehmigerPernr }
		 * @param {string} sOwnPernr eigene Personalnummer
		 * @param {boolean} bAlle Berechtigung "genehmigungen.alle"
		 * @returns {Array<object>} gefilterte Anträge
		 */
		offeneFuer: function (aAntraege, sOwnPernr, bAlle) {
			return (aAntraege || []).filter(function (o) {
				return o.Status === Abwesenheit.STATUS.BEANTRAGT &&
					o.Pernr !== sOwnPernr &&
					(bAlle || o.GenehmigerPernr === sOwnPernr);
			});
		},

		/**
		 * Prüft eine Entscheidung. Gibt i18n-Schlüssel der Fehler zurück (leer = in Ordnung).
		 * @param {object} oAntrag Antrag { Pernr, Status }
		 * @param {boolean} bGenehmigen true = genehmigen, false = ablehnen
		 * @param {string} sKommentar Kommentar der entscheidenden Person
		 * @param {string} sOwnPernr eigene Personalnummer
		 * @returns {Array<string>} Fehler-Schlüssel
		 */
		pruefen: function (oAntrag, bGenehmigen, sKommentar, sOwnPernr) {
			var aFehler = [];
			if (!oAntrag) {
				return ["genErrorKeinAntrag"];
			}
			if (oAntrag.Pernr === sOwnPernr) {
				aFehler.push("genErrorEigenerAntrag");
			}
			if (oAntrag.Status !== Abwesenheit.STATUS.BEANTRAGT) {
				aFehler.push("genErrorNichtOffen");
			}
			if (!bGenehmigen && !(sKommentar || "").trim()) {
				aFehler.push("genErrorBegruendungFehlt");
			}
			return aFehler;
		},

		/**
		 * Resturlaub der antragstellenden Person, wenn dieser Antrag genehmigt würde.
		 * Offene Urlaubsanträge (auch dieser) sind schon abgezogen.
		 * @param {object} oKontingent Kontingent des Jahres { Rest }
		 * @param {Array<object>} aOffene offene Anträge dieser Person
		 * @returns {number|null} Tage oder null ohne Kontingent
		 */
		restDanach: function (oKontingent, aOffene) {
			return oKontingent ? Abwesenheit.verfuegbarerUrlaub(oKontingent, aOffene) : null;
		}
	};
});
