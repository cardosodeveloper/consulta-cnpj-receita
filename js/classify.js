/* Consulta CNPJ · classify.js
   Regras de procedência (Procedente / Verificar / Descartar / Erro) e escolha do sócio-administrador. */
'use strict';

/* ---------- Qualificação ---------- */
function cnaePrefixes(){ return $('cnaes').value.split(/[,;\s]+/).map(digits).filter(Boolean); }
function inPerfil(cod, pref){ cod = digits(cod); if (cod.length===6) cod='0'+cod; return pref.some(function(p){ return cod.indexOf(p)===0; }); }
var ADM = /administrador|diretor|presidente|titular|empres[áa]rio|s[óo]cio.gerente|gerente/i;
function socioAdm(r){
  var s = r.socios || [];
  var a = s.filter(function(x){ return ADM.test(x.qual||''); });
  if (a.length) return a[0];
  if (s.length) return s[0];
  if (r.mei || /individual|empres[áa]rio/i.test(r.natureza||'')) return { nome:(r.razao||'').replace(/\s*\d{11}$/,''), qual:'Titular (empresário individual)' };
  return null;
}
function classify(r){
  if (!r.valido) return { k:'Descartar', why:'Dígito verificador inválido' };
  if (r.erro) return r.notFound ? { k:'Descartar', why:r.erro } : { k:'Erro', why:r.erro };
  var sit = String(r.situacao||'').toUpperCase();
  if (sit && sit !== 'ATIVA') return { k:'Descartar', why:'Situação '+sit };
  var uf = $('uf').value.trim().toUpperCase();
  var pref = cnaePrefixes();
  var why = [];
  var princ = inPerfil(r.cnae, pref);
  var sec = (r.secundarios||[]).some(function(x){ return inPerfil(x.cod, pref); });
  if (uf && r.uf && String(r.uf).toUpperCase() !== uf) why.push('Fora da UF ('+r.uf+')');
  if (!princ) why.push(sec ? 'CNAE do perfil só como secundário' : 'CNAE fora do perfil');
  return why.length ? { k:'Verificar', why:why.join(' · ') } : { k:'Procedente', why:'Ativa, CNAE do perfil' + (uf?' e na UF '+uf:'') };
}
