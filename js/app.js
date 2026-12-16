/* Consulta CNPJ · app.js
   Botões e inicialização. Deve ser o último script carregado. */
'use strict';

/* ---------- Botões ---------- */
function setBtns(){
  $('btnStart').disabled = run.active; $('btnOne').disabled = run.active;
  $('btnPause').disabled = !run.active; $('btnStop').disabled = !run.active;
  $('btnPause').textContent = run.paused ? 'Continuar' : 'Pausar';
  kpis();
}
$('btnOne').addEventListener('click', async function(){
  var c = norm($('one').value); if (!c) return;
  $('btnOne').disabled = true; log('Consultando '+fmtCnpj(c)+'…');
  var r = await consult(c, $('useCache').checked);
  upsertRow(r); renderAll(); kpis(); showCache();
  log(r.erro ? 'Resultado: '+r.erro : 'Consulta concluída ('+r.fonte+').');
  $('btnOne').disabled = false;
  var tr = document.querySelector('tr.main[data-c="'+c+'"]'); if (tr) { tr.scrollIntoView({block:'center'}); tr.click(); }
});
$('one').addEventListener('keydown', function(e){ if (e.key==='Enter') $('btnOne').click(); });
$('btnStart').addEventListener('click', function(){
  var list = parseList($('list').value);
  if (!list.length) { alert('Cole CNPJs ou carregue uma planilha.'); return; }
  var gap = +$('gap').value || 0;
  log('Iniciando '+list.length+' CNPJs…');
  runBatch(list);
});
$('btnPause').addEventListener('click', function(){ run.paused = !run.paused; log(run.paused?'Pausado.':'Continuando…'); setBtns(); });
$('btnStop').addEventListener('click', function(){ run.stop = true; run.paused = false; });
$('btnRetry').addEventListener('click', function(){
  var list = []; results.forEach(function(r){ if (r.cls.k==='Erro') list.push(r.cnpj); });
  list.forEach(function(c){ try { localStorage.removeItem(CK+c); } catch(e){} });
  runBatch(list);
});
$('btnClear').addEventListener('click', function(){ if (run.active) return; results.clear(); filterK=''; renderAll(); kpis(); $('barI').style.width='0'; $('prog').textContent=''; log(''); });
$('btnClearCache').addEventListener('click', function(){ cacheClear(); showCache(); });
$('prov').addEventListener('change', function(){ if ($('prov').value==='cnpjws' && +$('gap').value < 20000) $('gap').value = 20500; });

kpis(); showCache();
