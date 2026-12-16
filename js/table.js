/* Consulta CNPJ · table.js
   Tabela de resultados, detalhes por linha, indicadores e filtros. */
'use strict';

/* ---------- Tabela ---------- */
var TAG = { 'Procedente':'t-ok', 'Verificar':'t-warn', 'Descartar':'t-bad', 'Erro':'t-gray' };
function sitTag(s){ s = String(s||'').toUpperCase(); if (!s) return ''; return '<span class="tag '+(s==='ATIVA'?'t-ok':'t-bad')+'">'+esc(s)+'</span>'; }
function matches(r){
  if (filterK && r.cls.k !== filterK) return false;
  var q = $('q').value.trim().toLowerCase(); if (!q) return true;
  var hay = [r.cnpj, r.razao, r.fantasia, r.municipio, r.uf, r.cnae, r.cnaeDesc, r.email, r.adm && r.adm.nome, r.cls.k, r.cls.why].join(' ').toLowerCase();
  return hay.indexOf(q) >= 0;
}
function rowHtml(r){
  return '<td class="mono">'+fmtCnpj(r.cnpj)+'</td>'+
    '<td><span class="tag '+TAG[r.cls.k]+'">'+r.cls.k+'</span><div class="muted">'+esc(r.cls.why)+'</div></td>'+
    '<td>'+(r.erro && !r.situacao ? '<span class="tag t-gray">—</span>' : sitTag(r.situacao))+(r.dataSituacao?'<div class="muted">desde '+esc(r.dataSituacao)+'</div>':'')+'</td>'+
    '<td><b>'+esc(r.razao||'')+'</b>'+(r.fantasia?'<div class="muted">'+esc(r.fantasia)+'</div>':'')+'</td>'+
    '<td>'+(r.cnae?'<span class="mono">'+fmtCnae(r.cnae)+'</span><div class="muted">'+esc(r.cnaeDesc||'')+'</div>':'')+'</td>'+
    '<td>'+esc([r.municipio,r.uf].filter(Boolean).join('/'))+'</td>'+
    '<td class="mono">'+(r.tels||[]).map(fmtTel).map(esc).join('<br>')+'</td>'+
    '<td>'+(r.email?'<a href="mailto:'+esc(r.email)+'">'+esc(String(r.email).toLowerCase())+'</a>':'')+'</td>'+
    '<td>'+(r.adm?esc(r.adm.nome)+'<div class="muted">'+esc(r.adm.qual||'')+'</div>':'')+'</td>'+
    '<td><span class="tag t-pri">'+esc(r.fonte||'—')+'</span>'+(r.cache?'<div class="muted">cache</div>':'')+'</td>';
}
function detHtml(r){
  var soc = (r.socios||[]).map(function(s){ return '<li>'+esc(s.nome)+' — '+esc(s.qual||'')+(s.entrada?' (desde '+esc(s.entrada)+')':'')+'</li>'; }).join('') || '<li class="muted">Sem quadro societário na base pública</li>';
  var sec = (r.secundarios||[]).map(function(x){ return '<li><span class="mono">'+fmtCnae(x.cod)+'</span> '+esc(x.desc||'')+'</li>'; }).join('') || '<li class="muted">Nenhum</li>';
  return '<td colspan="10"><div class="det-grid">'+
    '<div><h4>Cadastro</h4>'+esc(r.end||'')+'<br>CEP '+esc(r.cep||'')+'<br>Início: '+esc(r.inicio||'')+'<br>Porte: '+esc(r.porte||'')+'<br>Natureza: '+esc(r.natureza||'')+'<br>Simples: '+(r.simples?'sim':'não')+' · MEI: '+(r.mei?'sim':'não')+'</div>'+
    '<div><h4>CNAEs secundários</h4><ul>'+sec+'</ul></div>'+
    '<div><h4>Quadro societário</h4><ul>'+soc+'</ul></div>'+
    '</div></td>';
}
function upsertRow(r){
  var tr = document.querySelector('tr.main[data-c="'+r.cnpj+'"]');
  var show = matches(r);
  if (!tr) {
    if (!show) return;
    tr = document.createElement('tr'); tr.className='main'; tr.dataset.c = r.cnpj;
    $('tb').appendChild(tr);
  }
  tr.innerHTML = rowHtml(r);
  tr.style.display = show ? '' : 'none';
  var d = tr.nextElementSibling;
  if (d && d.classList.contains('det')) d.remove();
  $('cnt').textContent = results.size+' CNPJs';
}
function renderAll(){
  var html = '';
  results.forEach(function(r){ if (matches(r)) html += '<tr class="main" data-c="'+r.cnpj+'">'+rowHtml(r)+'</tr>'; });
  $('tb').innerHTML = html;
  var shown = $('tb').querySelectorAll('tr.main').length;
  $('cnt').textContent = shown === results.size ? results.size+' CNPJs' : shown+' de '+results.size+' CNPJs';
}
$('tb').addEventListener('click', function(ev){
  if (ev.target.closest('a')) return;
  var tr = ev.target.closest('tr.main'); if (!tr) return;
  var nx = tr.nextElementSibling;
  if (nx && nx.classList.contains('det')) { nx.remove(); return; }
  var r = results.get(tr.dataset.c); if (!r) return;
  var d = document.createElement('tr'); d.className='det'; d.innerHTML = detHtml(r);
  tr.after(d);
});

function kpis(){
  var c = { total:results.size, Procedente:0, Verificar:0, Descartar:0, Erro:0, ativas:0 };
  results.forEach(function(r){ c[r.cls.k]++; if (String(r.situacao||'').toUpperCase()==='ATIVA') c.ativas++; });
  var items = [['', 'Consultados', c.total], ['Procedente','Procedentes',c.Procedente], ['Verificar','Verificar',c.Verificar], ['Descartar','Descartar',c.Descartar], ['Erro','Com erro',c.Erro], ['_ativas','Ativas na Receita',c.ativas]];
  $('kpis').innerHTML = items.map(function(it){
    var pct = c.total && it[0] ? ' <span>('+(it[2]/c.total*100).toFixed(1)+'%)</span>' : '';
    return '<div class="kpi'+(filterK===it[0]&&it[0]!=='_ativas'?' on':'')+'" data-k="'+it[0]+'"><b>'+it[2].toLocaleString('pt-BR')+pct+'</b><span>'+it[1]+'</span></div>';
  }).join('');
  var has = results.size > 0;
  $('btnXlsx').disabled = $('btnCsv').disabled = !has;
  $('btnRetry').disabled = run.active || !c.Erro;
}
$('kpis').addEventListener('click', function(ev){
  var k = ev.target.closest('.kpi'); if (!k || k.dataset.k==='_ativas') return;
  filterK = (filterK === k.dataset.k) ? '' : k.dataset.k;
  kpis(); renderAll();
});
$('q').addEventListener('input', renderAll);
['uf','cnaes'].forEach(function(id){ $(id).addEventListener('change', function(){ results.forEach(function(r){ r.cls = classify(r); }); kpis(); renderAll(); }); });
