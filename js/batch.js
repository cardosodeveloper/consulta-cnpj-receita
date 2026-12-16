/* Consulta CNPJ · batch.js
   Estado da aplicação e execução da consulta (individual e em lote). */
'use strict';

/* ---------- Estado e lote ---------- */
var results = new Map();   // cnpj -> registro
var filterK = '';
var run = { active:false, paused:false, stop:false };

function parseList(txt){
  var out = [], seen = new Set();
  String(txt||'').split(/[\n,;\t]+/).forEach(function(x){
    var c = norm(x); if (c && !seen.has(c)) { seen.add(c); out.push(c); }
  });
  return out;
}

async function consult(c, useCache){
  var rec = { cnpj:c, valido: validCnpj(c) };
  if (!rec.valido) { rec.erro = 'Dígito verificador inválido'; rec.fonte='—'; }
  else {
    var cached = useCache ? cacheGet(c) : null;
    var data = cached || await lookup(c);
    Object.assign(rec, data);
    if (cached) rec.cache = true;
    else if (!data.erro || data.notFound) cacheSet(c, data);
  }
  rec.adm = socioAdm(rec);
  rec.cls = classify(rec);
  results.set(c, rec);
  return rec;
}

async function runBatch(list){
  if (run.active) return;
  run = { active:true, paused:false, stop:false };
  setBtns();
  var t0 = Date.now(), net = 0, useCache = $('useCache').checked, gap = Math.max(0, +$('gap').value || 0);
  for (var i=0;i<list.length;i++){
    while (run.paused && !run.stop) await sleep(300);
    if (run.stop) break;
    var c = list[i];
    var fromCache = useCache && validCnpj(c) && cacheGet(c);
    var rec = await consult(c, useCache);
    upsertRow(rec);
    if (!fromCache && rec.valido) { net++; if (i < list.length-1) await sleep(gap); }
    var done = i+1, el = (Date.now()-t0)/1000, eta = done ? el/done*(list.length-done) : 0;
    $('barI').style.width = (done/list.length*100).toFixed(1)+'%';
    $('prog').textContent = done+' de '+list.length+' · faltam ~'+fmtTime(eta);
    if (done % 10 === 0) { kpis(); showCache(); }
  }
  run.active = false;
  log(run.stop ? 'Lote cancelado.' : 'Lote concluído: '+list.length+' CNPJs ('+net+' consultas novas).');
  kpis(); showCache(); setBtns(); listInfo();
}
function fmtTime(s){ s=Math.round(s); if (s<60) return s+' s'; var m=Math.floor(s/60); if (m<60) return m+' min'; return Math.floor(m/60)+' h '+(m%60)+' min'; }
function log(t){ $('log').textContent = t; }
