/* Consulta CNPJ · xlsx-writer.js
   Gravador de planilhas .xlsx. */
'use strict';

/* ---------- Gravador de .xlsx ---------- */
var XW = {
  esc: function(s){ return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
  sheet: function(sh){
    var rows = sh.rows, textCols = sh.textCols || [], w = [], ncol = 0;
    var body = rows.map(function(r, ri){
      ncol = Math.max(ncol, r.length);
      return '<row r="'+(ri+1)+'">' + r.map(function(v, ci){
        var ref = colName(ci)+(ri+1), len = String(v==null?'':v).length;
        w[ci] = Math.max(w[ci]||8, Math.min(50, len+2));
        if (v === '' || v == null) return '';
        var st = ri === 0 && sh.rows.length > 1 ? ' s="1"' : '';
        if (typeof v === 'number' && isFinite(v) && textCols.indexOf(ci) < 0) return '<c r="'+ref+'"'+st+'><v>'+v+'</v></c>';
        return '<c r="'+ref+'" t="inlineStr"'+st+'><is><t xml:space="preserve">'+XW.esc(v)+'</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var cols = w.length ? '<cols>'+w.map(function(x,i){ return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+x+'" customWidth="1"/>'; }).join('')+'</cols>' : '';
    var af = sh.filter && rows.length > 1 && ncol ? '<autoFilter ref="A1:'+colName(ncol-1)+rows.length+'"/>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
      cols+'<sheetData>'+body+'</sheetData>'+af+'</worksheet>';
  },
  build: function(sheets){
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+
      sheets.map(function(s,i){ return '<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('')+'</Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+
      sheets.map(function(s,i){ return '<sheet name="'+XW.esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>'; }).join('')+'</sheets>'+
      (sheets[0].filter ? '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\''+XW.esc(sheets[0].name)+'\'!$A$1:$'+colName(Math.max(0,sheets[0].rows[0].length-1))+'$'+sheets[0].rows.length+'</definedName></definedNames>' : '')+'</workbook>';
    var wbr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
      sheets.map(function(s,i){ return '<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>'; }).join('')+
      '<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F1B3D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    var entries = [
      { name:'[Content_Types].xml', text:ct }, { name:'_rels/.rels', text:rels },
      { name:'xl/workbook.xml', text:wb }, { name:'xl/_rels/workbook.xml.rels', text:wbr }, { name:'xl/styles.xml', text:styles }
    ].concat(sheets.map(function(s,i){ return { name:'xl/worksheets/sheet'+(i+1)+'.xml', text:XW.sheet(s) }; }));
    return ZIP.build(entries);
  }
};
