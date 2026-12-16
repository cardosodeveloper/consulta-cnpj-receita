/* Consulta CNPJ · export.js
   Exportação dos resultados para Excel (.xlsx) e CSV. */
'use strict';

/* ---------- Exportação ---------- */
function exportRows(){
  var inc = base && baseMap && $('incBase').checked;
  var bcols = inc ? base.header.map(function(h,i){ return { i:i, k:'Base · '+(h||('Coluna '+(i+1))) }; }).filter(function(c){ return c.i !== base.cnpjCol; }) : [];
  var out = [];
  results.forEach(function(r){
    var o = {
      'CNPJ': r.cnpj, 'CNPJ formatado': fmtCnpj(r.cnpj), 'Procedência': r.cls.k, 'Motivo': r.cls.why,
      'Situação cadastral': r.situacao||'', 'Data da situação': r.dataSituacao||'',
      'Razão social': r.razao||'', 'Nome fantasia': r.fantasia||'',
      'CNAE principal': r.cnae?fmtCnae(r.cnae):'', 'Descrição CNAE': r.cnaeDesc||'',
      'CNAEs secundários': (r.secundarios||[]).map(function(x){ return fmtCnae(x.cod)+' '+(x.desc||''); }).join(' | '),
      'Telefone 1 (Receita)': fmtTel((r.tels||[])[0]), 'Telefone 2 (Receita)': fmtTel((r.tels||[])[1]),
      'E-mail (Receita)': (r.email||'').toLowerCase(),
      'Sócio-administrador': r.adm ? r.adm.nome : '', 'Qualificação': r.adm ? (r.adm.qual||'') : '',
      'Todos os sócios': (r.socios||[]).map(function(s){ return s.nome+' ('+(s.qual||'')+')'; }).join(' | '),
      'Endereço': r.end||'', 'Município': r.municipio||'', 'UF': r.uf||'', 'CEP': r.cep||'',
      'Início atividade': r.inicio||'', 'Porte': r.porte||'', 'Natureza jurídica': r.natureza||'',
      'Simples': r.simples?'Sim':'Não', 'MEI': r.mei?'Sim':'Não', 'Fonte': r.fonte||'', 'Erro': r.erro||''
    };
    var br = inc ? baseMap.get(r.cnpj) : null;
    bcols.forEach(function(c){ var v = br ? br[c.i] : ''; o[c.k] = v == null ? '' : v; });
    out.push(o);
  });
  return out;
}
function stamp(){ var d=new Date(); return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'_'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0'); }
function download(blob, name){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000); }

$('btnXlsx').addEventListener('click', function(){
  var rows = exportRows(); if (!rows.length) return;
  var keys = Object.keys(rows[0]);
  var main = [keys].concat(rows.map(function(o){ return keys.map(function(k){ return o[k]; }); }));
  var cnt = {}, mun = {}, ks = ['Procedente','Verificar','Descartar','Erro'];
  rows.forEach(function(o){
    var k = o['Procedência']; cnt[k] = (cnt[k]||0)+1;
    var m = (o['Município'] || '(sem município)') + (o['UF'] ? '/'+o['UF'] : '');
    mun[m] = mun[m] || { Procedente:0, Verificar:0, Descartar:0, Erro:0 }; mun[m][k]++;
  });
  var sum = [['Procedência','Qtde','%']];
  ks.forEach(function(k){ sum.push([k, cnt[k]||0, rows.length ? Math.round((cnt[k]||0)/rows.length*1000)/10 : 0]); });
  sum.push(['Total', rows.length, 100]); sum.push([]);
  sum.push(['Município (Receita)'].concat(ks).concat(['Total']));
  Object.keys(mun).sort(function(a,b){ return mun[b].Procedente - mun[a].Procedente || a.localeCompare(b); }).forEach(function(m){
    var o = mun[m]; sum.push([m].concat(ks.map(function(k){ return o[k]; })).concat([ks.reduce(function(s,k){ return s+o[k]; },0)]));
  });
  var blob = XW.build([
    { name:'Consulta CNPJ', rows:main, textCols:[0], filter:true },
    { name:'Resumo', rows:sum }
  ]);
  download(blob, 'Consulta_CNPJ_'+stamp()+'.xlsx');
});
$('btnCsv').addEventListener('click', function(){
  var rows = exportRows(); if (!rows.length) return;
  var keys = Object.keys(rows[0]);
  var q = function(v){ v = String(v==null?'':v); return /[";\r\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v; };
  var lines = [keys.map(q).join(';')].concat(rows.map(function(r){ return keys.map(function(k){ return k==='CNPJ' ? '="'+r[k]+'"' : q(r[k]); }).join(';'); }));
  download(new Blob(['﻿'+lines.join('\r\n')], { type:'text/csv;charset=utf-8' }), 'Consulta_CNPJ_'+stamp()+'.csv');
});
