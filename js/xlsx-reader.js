/* Consulta CNPJ · xlsx-reader.js
   Leitor de planilhas .xlsx. */
'use strict';

/* ---------- Leitor de .xlsx ---------- */
function xmlDoc(s){ return new DOMParser().parseFromString(s, 'application/xml'); }
function colIdx(ref){ var m = /^([A-Z]+)/.exec(ref), n = 0; if (!m) return -1; for (var i=0;i<m[1].length;i++) n = n*26 + (m[1].charCodeAt(i)-64); return n-1; }
function colName(i){ var s=''; i++; while (i>0){ var m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; }
function serialToDate(v){ var d = new Date(Math.round((v-25569)*86400000)); if (isNaN(d)) return v; return String(d.getUTCDate()).padStart(2,'0')+'/'+String(d.getUTCMonth()+1).padStart(2,'0')+'/'+d.getUTCFullYear(); }
var XR = {
  async open(buf){
    var z = await ZIP.open(buf);
    var wb = await z.text('xl/workbook.xml'); if (!wb) throw new Error('não encontrei xl/workbook.xml');
    var rels = {}, rx = await z.text('xl/_rels/workbook.xml.rels');
    if (rx) Array.prototype.forEach.call(xmlDoc(rx).getElementsByTagName('Relationship'), function(r){ rels[r.getAttribute('Id')] = r.getAttribute('Target'); });
    var sheets = Array.prototype.map.call(xmlDoc(wb).getElementsByTagName('sheet'), function(s){
      var t = rels[s.getAttribute('r:id')] || '';
      t = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//,'');
      return { name: s.getAttribute('name'), path: t };
    }).filter(function(s){ return z.has(s.path); });
    var sst = [], ss = await z.text('xl/sharedStrings.xml');
    if (ss) Array.prototype.forEach.call(xmlDoc(ss).getElementsByTagName('si'), function(si){
      var t = ''; Array.prototype.forEach.call(si.getElementsByTagName('t'), function(x){ if (x.parentNode.nodeName !== 'rPh') t += x.textContent; }); sst.push(t);
    });
    var dateXf = [], st = await z.text('xl/styles.xml');
    if (st) {
      var sd = xmlDoc(st), custom = {};
      Array.prototype.forEach.call(sd.getElementsByTagName('numFmt'), function(n){ custom[n.getAttribute('numFmtId')] = n.getAttribute('formatCode'); });
      var cx = sd.getElementsByTagName('cellXfs')[0];
      if (cx) Array.prototype.forEach.call(cx.getElementsByTagName('xf'), function(x, i){
        var id = +x.getAttribute('numFmtId'), code = custom[id];
        dateXf[i] = (id>=14 && id<=22) || (id>=45 && id<=47) || !!(code && /[dy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"|\\./g,'')));
      });
    }
    return { z:z, sheets:sheets, sst:sst, dateXf:dateXf };
  },
  async rows(book, name){
    var sh = book.sheets.filter(function(s){ return s.name === name; })[0];
    var d = xmlDoc(await book.z.text(sh.path)), out = [];
    Array.prototype.forEach.call(d.getElementsByTagName('row'), function(r){
      var ri = (+r.getAttribute('r') || (out.length+1)) - 1, arr = [];
      Array.prototype.forEach.call(r.getElementsByTagName('c'), function(c){
        var ref = c.getAttribute('r'), ci = ref ? colIdx(ref) : arr.length, t = c.getAttribute('t'), s = +c.getAttribute('s') || 0;
        var vEl = c.getElementsByTagName('v')[0], v = '';
        if (t === 's') v = vEl ? (book.sst[+vEl.textContent] || '') : '';
        else if (t === 'inlineStr') v = Array.prototype.map.call(c.getElementsByTagName('t'), function(e){ return e.textContent; }).join('');
        else if (t === 'b') v = vEl ? (vEl.textContent === '1' ? 'VERDADEIRO' : 'FALSO') : '';
        else if (t === 'str' || t === 'e' || t === 'd') v = vEl ? vEl.textContent : '';
        else if (vEl) { v = Number(vEl.textContent); if (book.dateXf[s]) v = serialToDate(v); }
        arr[ci] = v;
      });
      for (var i=0;i<arr.length;i++) if (arr[i] === undefined) arr[i] = '';
      out[ri] = arr;
    });
    for (var i=0;i<out.length;i++) if (!out[i]) out[i] = [];
    return out;
  }
};
