/* Consulta CNPJ · util.js
   Funções utilitárias: CNPJ (normalização, validação, formatação), telefone, CNAE, escape de HTML. */
'use strict';

var $ = function(id){ return document.getElementById(id); };

/* ---------- CNPJ ---------- */
function digits(s){ return String(s == null ? '' : s).replace(/\D/g,''); }
function norm(s){
  var d = digits(s);
  if (!d) return '';
  if (d.length > 14) return d;      // inválido, mantém para mostrar
  return d.padStart(14,'0');        // repõe zeros perdidos no Excel
}
function validCnpj(c){
  if (!/^\d{14}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  function dv(base, w){ var s=0; for (var i=0;i<w.length;i++) s += +base[i]*w[i]; s%=11; return s<2?0:11-s; }
  var w1=[5,4,3,2,9,8,7,6,5,4,3,2], w2=[6].concat(w1);
  return dv(c,w1)===+c[12] && dv(c,w2)===+c[13];
}
function fmtCnpj(c){ return /^\d{14}$/.test(c) ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5') : c; }
function fmtCnae(c){ c = digits(c); if (c.length===6) c='0'+c; return c.length===7 ? c.replace(/^(\d{4})(\d)(\d{2})$/,'$1-$2/$3') : c; }
function fmtTel(t){
  var d = digits(t); if (!d) return '';
  if (d.length===10) return '('+d.slice(0,2)+') '+d.slice(2,6)+'-'+d.slice(6);
  if (d.length===11) return '('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7);
  return d;
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];}); }
function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
