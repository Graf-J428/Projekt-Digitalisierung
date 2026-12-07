/**
 * Kleiner PDF-Schreiber ohne Fremdbibliothek (KAN-76, PDF-Export der Zeiterfassung).
 *
 * Kann genau das, was eine Auswertung braucht: A4-Seiten, Text in Helvetica, Helvetica fett und Courier
 * (Standardschriften, die jeder PDF-Betrachter hat – nichts muss eingebettet werden), Linien und Flächen.
 * Umlaute und ß über WinAnsiEncoding. Koordinaten in Punkt (1 pt = 1/72 Zoll), Ursprung OBEN links.
 *
 * Beispiel:
 *   var oPdf = new Pdf({ title: "Auswertung" });
 *   oPdf.text(40, 60, "Hallo Welt", { font: "bold", size: 16 });
 *   oPdf.line(40, 70, 555, 70);
 *   var oBytes = oPdf.toBytes(); // Uint8Array → new Blob([oBytes], { type: "application/pdf" })
 */
sap.ui.define([], function () {
	"use strict";

	var A4 = { width: 595.28, height: 841.89 };
	var FONTS = { regular: "F1", bold: "F2", mono: "F3" };
	/** Zeichen außerhalb von Latin-1, die WinAnsiEncoding trotzdem kennt (Codepage 1252). */
	var CP1252 = {
		"€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92,
		"“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97
	};
	/** Ersatz für Zeichen, die es in WinAnsi nicht gibt. */
	var ERSATZ = { "−": "-", " ": " ", " ": " " };

	function num(f) {
		return (Math.round(f * 100) / 100).toString();
	}

	/**
	 * Text als PDF-Zeichenkette "( … )": Klammern und Backslash maskiert, alles über 127 als Oktal-Escape.
	 * So bleibt die ganze Datei ASCII, und die Byte-Positionen in der Querverweistabelle stimmen.
	 * @param {string} sText Text
	 * @returns {string} PDF-Zeichenkette
	 */
	function pdfString(sText) {
		var s = "(";
		Array.from(String(sText === undefined || sText === null ? "" : sText)).forEach(function (c) {
			c = ERSATZ[c] || c;
			var i = c.charCodeAt(0);
			if (CP1252[c]) {
				i = CP1252[c];
			} else if (c.length > 1 || i > 255 || (i >= 0x80 && i < 0xa0)) {
				i = 63; // "?"
			}
			if (c === "(" || c === ")" || c === "\\") {
				s += "\\" + c;
			} else if (i < 32 || i > 126) {
				s += "\\" + ("00" + i.toString(8)).slice(-3);
			} else {
				s += String.fromCharCode(i);
			}
		});
		return s + ")";
	}

	function color(aRgb) {
		return (aRgb || [0, 0, 0]).map(function (f) { return num(f); }).join(" ");
	}

	function pdfDate(oDate) {
		var p = function (i) { return (i < 10 ? "0" : "") + i; };
		return "D:" + oDate.getUTCFullYear() + p(oDate.getUTCMonth() + 1) + p(oDate.getUTCDate()) +
			p(oDate.getUTCHours()) + p(oDate.getUTCMinutes()) + p(oDate.getUTCSeconds()) + "Z";
	}

	/**
	 * @param {object} [oInfo] { title, author, subject, created: Date }
	 */
	function Pdf(oInfo) {
		this._info = oInfo || {};
		this._pages = [];
		this.width = A4.width;
		this.height = A4.height;
		this.addPage();
	}

	/** Neue Seite anfangen; alles Weitere landet dort. */
	Pdf.prototype.addPage = function () {
		this._current = [];
		this._pages.push(this._current);
		return this;
	};

	/** Anzahl der Seiten. */
	Pdf.prototype.pageCount = function () {
		return this._pages.length;
	};

	/** Auf eine schon angelegte Seite wechseln (1 = erste), z. B. für Fußzeilen "Seite x von y". */
	Pdf.prototype.setPage = function (iPage) {
		this._current = this._pages[iPage - 1];
		return this;
	};

	/**
	 * Breite eines Textes. Genau nur für Courier (jedes Zeichen 0,6 × Schriftgröße);
	 * für Helvetica eine Schätzung (für Kürzen und Rechtsbündig bei Zahlen Courier verwenden).
	 */
	Pdf.prototype.textWidth = function (sText, oOptions) {
		var o = oOptions || {};
		var fSize = o.size || 10;
		var fFactor = o.font === "mono" ? 0.6 : (o.font === "bold" ? 0.56 : 0.52);
		return String(sText || "").length * fSize * fFactor;
	};

	/**
	 * Text schreiben.
	 * @param {number} x Abstand vom linken Rand
	 * @param {number} y Abstand der Grundlinie vom oberen Rand
	 * @param {string} sText Text
	 * @param {object} [oOptions] { font: "regular"|"bold"|"mono", size: 10, color: [r,g,b] 0–1, align: "left"|"right" }
	 */
	Pdf.prototype.text = function (x, y, sText, oOptions) {
		var o = oOptions || {};
		var fSize = o.size || 10;
		var fX = o.align === "right" ? x - this.textWidth(sText, o) : x;
		this._current.push("BT /" + (FONTS[o.font] || FONTS.regular) + " " + num(fSize) + " Tf " +
			color(o.color) + " rg 1 0 0 1 " + num(fX) + " " + num(this.height - y) + " Tm " +
			pdfString(sText) + " Tj ET");
		return this;
	};

	/** Linie von (x1, y1) nach (x2, y2). oOptions: { width: 0.5, color: [r,g,b] } */
	Pdf.prototype.line = function (x1, y1, x2, y2, oOptions) {
		var o = oOptions || {};
		this._current.push(num(o.width || 0.5) + " w " + color(o.color || [0.6, 0.65, 0.7]) + " RG " +
			num(x1) + " " + num(this.height - y1) + " m " + num(x2) + " " + num(this.height - y2) + " l S");
		return this;
	};

	/** Gefülltes Rechteck (links oben x, y). oOptions: { color: [r,g,b] } */
	Pdf.prototype.rect = function (x, y, fWidth, fHeight, oOptions) {
		var o = oOptions || {};
		this._current.push(color(o.color || [0.95, 0.96, 0.98]) + " rg " + num(x) + " " +
			num(this.height - y - fHeight) + " " + num(fWidth) + " " + num(fHeight) + " re f");
		return this;
	};

	/**
	 * Fertige PDF-Datei als Text (nur ASCII-Zeichen).
	 * @returns {string} PDF
	 */
	Pdf.prototype.toString = function () {
		var aObjects = []; // Inhalt je Objekt, Nummer = Index + 1
		var add = function (sBody) {
			aObjects.push(sBody);
			return aObjects.length;
		};
		var iCatalog = add(null), iPages = add(null);
		var iF1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
		var iF2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
		var iF3 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");
		var sResources = "<< /Font << /F1 " + iF1 + " 0 R /F2 " + iF2 + " 0 R /F3 " + iF3 + " 0 R >> >>";
		var aKids = this._pages.map(function (aOps) {
			var sStream = aOps.join("\n");
			var iContent = add("<< /Length " + sStream.length + " >>\nstream\n" + sStream + "\nendstream");
			return add("<< /Type /Page /Parent " + iPages + " 0 R /MediaBox [0 0 " + num(A4.width) + " " +
				num(A4.height) + "] /Resources " + sResources + " /Contents " + iContent + " 0 R >>");
		});
		aObjects[iCatalog - 1] = "<< /Type /Catalog /Pages " + iPages + " 0 R >>";
		aObjects[iPages - 1] = "<< /Type /Pages /Kids [" + aKids.map(function (i) {
			return i + " 0 R";
		}).join(" ") + "] /Count " + aKids.length + " >>";
		var oInfo = this._info;
		var iInfo = add("<< /Producer " + pdfString("HR Portal") +
			(oInfo.title ? " /Title " + pdfString(oInfo.title) : "") +
			(oInfo.author ? " /Author " + pdfString(oInfo.author) : "") +
			(oInfo.subject ? " /Subject " + pdfString(oInfo.subject) : "") +
			" /CreationDate (" + pdfDate(oInfo.created || new Date()) + ") >>");

		var sPdf = "%PDF-1.4\n";
		var aOffsets = aObjects.map(function (sBody, i) {
			var iOffset = sPdf.length;
			sPdf += (i + 1) + " 0 obj\n" + sBody + "\nendobj\n";
			return iOffset;
		});
		var iXref = sPdf.length;
		sPdf += "xref\n0 " + (aObjects.length + 1) + "\n0000000000 65535 f \n" + aOffsets.map(function (i) {
			return ("0000000000" + i).slice(-10) + " 00000 n \n";
		}).join("");
		sPdf += "trailer\n<< /Size " + (aObjects.length + 1) + " /Root " + iCatalog + " 0 R /Info " + iInfo +
			" 0 R >>\nstartxref\n" + iXref + "\n%%EOF\n";
		return sPdf;
	};

	/**
	 * Fertige PDF-Datei als Bytes (für einen Blob zum Herunterladen).
	 * @returns {Uint8Array} PDF
	 */
	Pdf.prototype.toBytes = function () {
		var s = this.toString();
		var a = new Uint8Array(s.length);
		for (var i = 0; i < s.length; i++) {
			a[i] = s.charCodeAt(i);
		}
		return a;
	};

	Pdf.pdfString = pdfString;
	Pdf.A4 = A4;

	return Pdf;
});
