/* Consulta CNPJ · cache.js
   Cache das consultas no localStorage do navegador. */
'use strict';

/* ---------- Cache ---------- */
var CK = 'cnpjcache_v1:';
function cacheGet(c){ try { var s = localStorage.getItem(CK+c); return s ? JSON.parse(s) : null; } catch(e){ return null; } }
function cacheSet(c,v){ try { localStorage.setItem(CK+c, JSON.stringify(v)); } catch(e){} }
function cacheCount(){ try { var n=0; for (var i=0;i<localStorage.length;i++) if ((localStorage.key(i)||'').indexOf(CK)===0) n++; return n; } catch(e){ return 0; } }
function cacheClear(){ try { var ks=[]; for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if (k && k.indexOf(CK)===0) ks.push(k);} ks.forEach(function(k){ localStorage.removeItem(k); }); } catch(e){} }
function showCache(){ $('cacheInfo').textContent = cacheCount() + ' CNPJs no cache'; }
