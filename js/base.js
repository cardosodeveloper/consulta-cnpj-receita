/* Consulta CNPJ · base.js
   Carga da base de CNPJs (.xlsx / .csv): aba, coluna do CNPJ, filtro e arrastar e soltar. */
'use strict';

/* ---------- Base de CNPJs ---------- */
var base = null;      // { fileName, book?, csvRows?, sheet, data, hdrRow, header, cnpjCol }
var baseMap = null;   // cnpj -> linha da base (para a exportação)
function cellToCnpj(v){
  if (typeof v === 'number') return isFinite(v) ? norm(String(Math.round(v))) : '';
  var s = String(v == null ? '' : v).trim();
  if (/\d[,.]\d+E\+\d+/i.test(s)) return 'NOTACAO';           // 5,66E+12: o Excel destruiu o número
  return norm(s);
}
function detectHeader(data){
  for (var h=0; h<Math.min(15, data.length); h++){
    var row = data[h] || [];
    var i = row.findIndex(function(x){ return /cnpj/i.test(String(x)); });
    if (i >= 0) return { row:h, col:i };
  }
  // sem cabeçalho "CNPJ": escolhe a coluna com mais valores de 11 a 14 dígitos
  var best = -1, bestN = 0, sample = data.slice(0, 200), ncol = Math.max.apply(null, sample.map(function(r){ return r.length; }).concat([0]));
  for (var c=0;c<ncol;c++){ var n = sample.filter(function(r){ var d = digits(r[c]); return d.length>=11 && d.length<=14; }).length; if (n > bestN) { bestN = n; best = c; } }
  var first = data[0] || [];
  var hasHdr = first.some(function(x){ return typeof x === 'string' && /[a-z]/i.test(x) && digits(x).length < 8; });
  return { row: hasHdr ? 0 : -1, col: Math.max(0, best) };
}
function fillSelect(sel, opts, val){ sel.innerHTML = opts.map(function(o){ return '<option value="'+esc(o.v)+'">'+esc(o.t)+'</option>'; }).join(''); if (val != null) sel.value = val; }

async function loadFile(f){
  $('fileName').textContent = 'Lendo '+f.name+'…';
  try {
    var buf = await f.arrayBuffer();
    var isZip = new Uint8Array(buf.slice(0,2))[0] === 0x50 && new Uint8Array(buf.slice(0,2))[1] === 0x4b;
    if (/\.xls$/i.test(f.name) && !isZip) throw new Error('arquivo .xls (Excel 97-2003). Abra no Excel e salve como .xlsx ou .csv');
    base = { fileName: f.name };
    if (isZip) {
      base.book = await XR.open(buf);
      if (!base.book.sheets.length) throw new Error('nenhuma aba encontrada');
      var pref = base.book.sheets.filter(function(s){ return /^(PI|CE|base|dados|plan1|sheet1)$/i.test(s.name); })[0] || base.book.sheets[0];
      fillSelect($('selSheet'), base.book.sheets.map(function(s){ return { v:s.name, t:s.name }; }), pref.name);
      $('selSheet').disabled = false;
      await loadSheet(pref.name);
    } else {
      var p = parseCsv(decodeText(buf));
      base.csvRows = p.rows;
      fillSelect($('selSheet'), [{ v:'CSV', t:'CSV (separador "'+(p.sep==='\t'?'tab':p.sep)+'")' }], 'CSV');
      $('selSheet').disabled = true;
      setData(p.rows);
    }
    $('fileName').textContent = f.name + ' · ' + (f.size/1024/1024).toFixed(1) + ' MB';
    $('baseCfg').style.display = '';
  } catch (e) {
    base = null; $('baseCfg').style.display = 'none';
    $('fileName').textContent = '';
    alert('Não consegui ler "'+f.name+'": '+e.message);
  }
}
async function loadSheet(name){
  $('baseInfo').textContent = 'Lendo a aba '+name+'…';
  base.sheet = name;
  setData(await XR.rows(base.book, name));
}
function setData(data){
  base.data = data;
  var d = detectHeader(data);
  base.hdrRow = d.row;
  var ncol = Math.max.apply(null, data.slice(0, 50).map(function(r){ return r.length; }).concat([1]));
  var hdr = d.row >= 0 ? data[d.row] : [];
  base.header = []; for (var i=0;i<ncol;i++) base.header.push(String(hdr[i] == null || hdr[i] === '' ? 'Coluna '+colName(i) : hdr[i]).trim());
  base.cnpjCol = d.col;
  var opts = base.header.map(function(h,i){ return { v:String(i), t:colName(i)+' · '+h }; });
  fillSelect($('selCol'), opts, String(d.col));
  fillSelect($('selFCol'), [{ v:'', t:'(sem filtro)' }].concat(opts), '');
  // sugere o filtro "Cliente = Não cadastrado" quando existir
  var ci = base.header.findIndex(function(h){ return /^cliente$/i.test(h); });
  if (ci >= 0 && bodyRows().some(function(r){ return /^n[ãa]o cadastrado$/i.test(String(r[ci]).trim()); })) {
    $('selFCol').value = String(ci); fillValues();
    var opt = Array.prototype.find.call($('selFVal').options, function(o){ return /^n[ãa]o cadastrado$/i.test(o.value); });
    if (opt) $('selFVal').value = opt.value;
  } else fillValues();
  baseStats();
}
function bodyRows(){ return base.data.slice(base.hdrRow + 1).filter(function(r){ return r && r.some(function(x){ return String(x).trim() !== ''; }); }); }
function fillValues(){
  var fc = $('selFCol').value;
  if (fc === '') { fillSelect($('selFVal'), [{ v:'', t:'—' }], ''); $('selFVal').disabled = true; return; }
  var cnt = {}; bodyRows().forEach(function(r){ var v = String(r[+fc] == null ? '' : r[+fc]).trim(); cnt[v] = (cnt[v]||0) + 1; });
  var vals = Object.keys(cnt).sort(function(a,b){ return cnt[b] - cnt[a]; }).slice(0, 500);
  fillSelect($('selFVal'), [{ v:'\u0000all', t:'(todos)' }].concat(vals.map(function(v){ return { v:v, t:(v||'(vazio)')+' · '+cnt[v].toLocaleString('pt-BR') }; })), vals[0]);
  $('selFVal').disabled = false;
}
function filteredRows(){
  var fc = $('selFCol').value, fv = $('selFVal').value;
  var rows = bodyRows();
  if (fc !== '' && fv !== '\u0000all') rows = rows.filter(function(r){ return String(r[+fc] == null ? '' : r[+fc]).trim() === fv; });
  return rows;
}
function baseStats(){
  if (!base) return;
  base.cnpjCol = +$('selCol').value;
  var all = bodyRows().length, rows = filteredRows(), seen = new Set(), padded = 0, inval = 0, sci = 0, empty = 0;
  rows.forEach(function(r){
    var raw = r[base.cnpjCol], c = cellToCnpj(raw);
    if (!c) { empty++; return; }
    if (c === 'NOTACAO') { sci++; return; }
    var rd = typeof raw === 'number' ? String(Math.round(raw)) : digits(raw);
    if (rd.length < 14) padded++;
    if (!validCnpj(c)) inval++;
    seen.add(c);
  });
  base.stats = { all:all, rows:rows.length, uniq:seen.size };
  var parts = [
    '<b>'+all.toLocaleString('pt-BR')+'</b> linhas na base',
    '<b>'+rows.length.toLocaleString('pt-BR')+'</b> após o filtro',
    '<b>'+seen.size.toLocaleString('pt-BR')+'</b> CNPJs únicos'
  ];
  if (padded) parts.push(padded.toLocaleString('pt-BR')+' com zeros à esquerda repostos');
  if (inval) parts.push('<span class="bad">'+inval.toLocaleString('pt-BR')+' com dígito inválido</span>');
  if (empty) parts.push(empty.toLocaleString('pt-BR')+' sem CNPJ');
  if (sci) parts.push('<span class="bad">'+sci.toLocaleString('pt-BR')+' em notação científica (5,66E+12): refaça o CSV com a coluna como texto</span>');
  $('baseInfo').innerHTML = parts.join(' · ');
}
function useBase(){
  if (!base) return;
  baseStats();
  var list = [], seen = new Set(); baseMap = new Map();
  bodyRows().forEach(function(r){ var c = cellToCnpj(r[base.cnpjCol]); if (c && c !== 'NOTACAO' && !baseMap.has(c)) baseMap.set(c, r); });
  filteredRows().forEach(function(r){ var c = cellToCnpj(r[base.cnpjCol]); if (c && c !== 'NOTACAO' && !seen.has(c)) { seen.add(c); list.push(c); } });
  $('list').value = list.join('\n');
  listInfo();
  log(list.length.toLocaleString('pt-BR')+' CNPJs da base prontos para o lote. Clique em "Iniciar lote".');
}
function listInfo(){
  var l = parseList($('list').value);
  var cached = 0; l.forEach(function(c){ if (cacheGet(c)) cached++; });
  var gap = +$('gap').value || 0, novos = l.length - cached;
  $('listInfo').textContent = l.length ? l.length.toLocaleString('pt-BR')+' CNPJs no lote · '+cached.toLocaleString('pt-BR')+' já no cache · tempo estimado ~'+fmtTime(novos*(gap+600)/1000) : '';
}
$('list').addEventListener('input', function(){ clearTimeout(listInfo.t); listInfo.t = setTimeout(listInfo, 400); });
$('file').addEventListener('change', function(ev){ var f = ev.target.files[0]; if (f) loadFile(f); ev.target.value = ''; });
$('selSheet').addEventListener('change', function(){ loadSheet($('selSheet').value); });
$('selCol').addEventListener('change', baseStats);
$('selFCol').addEventListener('change', function(){ fillValues(); baseStats(); });
$('selFVal').addEventListener('change', baseStats);
$('btnUseBase').addEventListener('click', useBase);
$('btnDropBase').addEventListener('click', function(){ base = null; baseMap = null; $('baseCfg').style.display = 'none'; $('fileName').textContent = ''; });
// arrastar e soltar em qualquer lugar da página
var dz = $('drop'), dragN = 0;
document.addEventListener('dragenter', function(e){ if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) { dragN++; dz.classList.add('over'); } });
document.addEventListener('dragleave', function(){ if (--dragN <= 0) { dragN = 0; dz.classList.remove('over'); } });
document.addEventListener('dragover', function(e){ e.preventDefault(); });
document.addEventListener('drop', function(e){ e.preventDefault(); dragN = 0; dz.classList.remove('over'); var f = e.dataTransfer.files[0]; if (f) loadFile(f); });
