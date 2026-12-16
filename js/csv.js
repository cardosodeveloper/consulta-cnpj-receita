/* Consulta CNPJ · csv.js
   Leitura de CSV (detecção de separador e de codificação). */
'use strict';

/* ---------- CSV ---------- */
function decodeText(buf){ try { return new TextDecoder('utf-8', { fatal:true }).decode(buf); } catch(e) { return new TextDecoder('windows-1252').decode(buf); } }
function parseCsv(t){
  t = t.replace(/^﻿/, '');
  var nl = t.indexOf('\n'), first = nl > 0 ? t.slice(0, nl) : t;
  var cnt = function(ch){ return first.split(ch).length - 1; };
  var sep = [';', ',', '\t', '|'].sort(function(a,b){ return cnt(b) - cnt(a); })[0];
  var rows = [], row = [], f = '', q = false;
  for (var i=0;i<t.length;i++){
    var ch = t[i];
    if (q) { if (ch === '"') { if (t[i+1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f.replace(/\r$/,'')); rows.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f !== '' || row.length) { row.push(f.replace(/\r$/,'')); rows.push(row); }
  return { rows: rows.filter(function(r){ return r.some(function(x){ return String(x).trim() !== ''; }); }), sep: sep };
}
