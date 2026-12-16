/* Consulta CNPJ · providers.js
   Fontes públicas de dados da Receita (BrasilAPI, OpenCNPJ, CNPJ.ws), normalizadas para um modelo único. */
'use strict';

/* ---------- Fontes de dados (normalizadas para um modelo único) ---------- */
function HttpErr(status, msg){ var e = new Error(msg||('HTTP '+status)); e.status = status; return e; }
async function getJson(url){
  var ctl = new AbortController(); var to = setTimeout(function(){ ctl.abort(); }, 25000);
  try {
    var r = await fetch(url, { signal: ctl.signal, headers: { 'Accept':'application/json' } });
    if (r.status === 404) throw HttpErr(404, 'CNPJ não encontrado');
    if (r.status === 429) throw HttpErr(429, 'Limite de consultas atingido');
    if (!r.ok) throw HttpErr(r.status);
    return await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw HttpErr(0, 'Tempo esgotado');
    if (e.status === undefined) throw HttpErr(0, 'Falha de rede/CORS');
    throw e;
  } finally { clearTimeout(to); }
}
function joinTel(ddd, num){ var a = digits(ddd), b = digits(num); if (!b) return ''; return (b.length>=10 ? b : a+b); }

var PROVIDERS = {
  brasilapi: { name:'BrasilAPI', async get(c){
    var d = await getJson('https://brasilapi.com.br/api/cnpj/v1/'+c);
    return {
      razao: d.razao_social, fantasia: d.nome_fantasia, situacao: d.descricao_situacao_cadastral,
      dataSituacao: d.data_situacao_cadastral, inicio: d.data_inicio_atividade,
      cnae: d.cnae_fiscal ? String(d.cnae_fiscal) : '', cnaeDesc: d.cnae_fiscal_descricao,
      secundarios: (d.cnaes_secundarios||[]).filter(function(x){return x && +x.codigo;}).map(function(x){return {cod:String(x.codigo), desc:x.descricao};}),
      tels: [d.ddd_telefone_1, d.ddd_telefone_2].map(digits).filter(Boolean),
      email: d.email || '',
      end: [d.descricao_tipo_de_logradouro, d.logradouro, d.numero, d.complemento, d.bairro].filter(Boolean).join(' '),
      municipio: d.municipio, uf: d.uf, cep: d.cep, porte: d.porte, natureza: d.natureza_juridica,
      mei: d.opcao_pelo_mei, simples: d.opcao_pelo_simples,
      socios: (d.qsa||[]).map(function(s){ return { nome:s.nome_socio, qual:s.qualificacao_socio, entrada:s.data_entrada_sociedade }; })
    };
  }},
  opencnpj: { name:'OpenCNPJ', async get(c){
    var j = await getJson('https://kitana.opencnpj.com/cnpj/'+c);
    var d = j && (j.data || j);
    if (!d || (j.success === false)) throw HttpErr(404, (j && j.message) || 'CNPJ não encontrado');
    var cn = d.cnaes || [];
    var tels = Array.isArray(d.telefone) ? d.telefone : (d.telefones || [d.telefone]);
    tels = (tels||[]).map(function(t){ return typeof t==='object' && t ? joinTel(t.ddd, t.numero) : digits(t); }).filter(Boolean);
    return {
      razao: d.razaoSocial, fantasia: d.nomeFantasia, situacao: d.situacaoCadastral,
      dataSituacao: d.dataSituacaoCadastral, inicio: d.dataInicioAtividades,
      cnae: cn[0] ? String(cn[0].cnae||'') : '', cnaeDesc: cn[0] ? cn[0].descricao : '',
      secundarios: cn.slice(1).map(function(x){ return {cod:String(x.cnae||''), desc:x.descricao}; }),
      tels: tels, email: d.email || '',
      end: [d.logradouro, d.numero, d.complemento, d.bairro].filter(Boolean).join(' '),
      municipio: d.municipio, uf: d.uf, cep: d.cep, porte: d.porte || '', natureza: d.naturezaJuridica,
      mei: d.opcaoMei, simples: d.opcaoSimples,
      socios: (d.socios||[]).map(function(s){ return { nome:s.nomeSocio, qual:s.descricao, entrada:s.dataEntradaSociedade }; })
    };
  }},
  cnpjws: { name:'CNPJ.ws', async get(c){
    var d = await getJson('https://publica.cnpj.ws/cnpj/'+c);
    var e = d.estabelecimento || {};
    var ap = e.atividade_principal || {};
    return {
      razao: d.razao_social, fantasia: e.nome_fantasia, situacao: e.situacao_cadastral,
      dataSituacao: e.data_situacao_cadastral, inicio: e.data_inicio_atividade,
      cnae: ap.id || ap.subclasse || '', cnaeDesc: ap.descricao,
      secundarios: (e.atividades_secundarias||[]).map(function(x){ return {cod:String(x.id||x.subclasse||''), desc:x.descricao}; }),
      tels: [joinTel(e.ddd1,e.telefone1), joinTel(e.ddd2,e.telefone2)].filter(Boolean),
      email: e.email || '',
      end: [e.tipo_logradouro, e.logradouro, e.numero, e.complemento, e.bairro].filter(Boolean).join(' '),
      municipio: e.cidade && e.cidade.nome, uf: e.estado && e.estado.sigla, cep: e.cep,
      porte: d.porte && d.porte.descricao, natureza: d.natureza_juridica && d.natureza_juridica.descricao,
      mei: d.simples && d.simples.mei, simples: d.simples && d.simples.simples,
      socios: (d.socios||[]).map(function(s){ return { nome:s.nome, qual:s.qualificacao_socio && s.qualificacao_socio.descricao, entrada:s.data_entrada }; })
    };
  }}
};

async function lookup(c){
  var pv = $('prov').value;
  var order = pv === 'auto' ? ['brasilapi','opencnpj','cnpjws'] : [pv];
  var lastErr = null;
  for (var i=0;i<order.length;i++){
    var p = PROVIDERS[order[i]];
    for (var attempt=0; attempt<3; attempt++){
      try {
        var data = await p.get(c);
        data.fonte = p.name;
        return data;
      } catch (e) {
        lastErr = e;
        if (e.status === 404) return { erro:'CNPJ não encontrado na Receita', fonte:p.name, notFound:true };
        if (e.status === 429 && pv !== 'auto') { log('Limite atingido em '+p.name+'. Aguardando 30 s…'); await sleep(30000); continue; }
        if (e.status === 429) break;               // no automático, passa para a próxima fonte
        if (attempt < 1) { await sleep(1500); continue; }
        break;
      }
    }
  }
  return { erro: (lastErr && lastErr.message) || 'Falha na consulta', fonte:'—' };
}
