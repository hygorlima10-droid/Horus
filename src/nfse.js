/* Rotas da emissão de NFS-e pelo Horus (Fase 3). O PROPRIETÁRIO e o ADVOGADO com a caixa `notas.emitir` (a tabela de rotas de src/index.js só exige login; aqui se confere a caixa).
   Cada pessoa tem o próprio cofre: proprietário em `_nfse`/`notasFiscais`, advogado em `_nfse@<id>`/`notasFiscais@<id>` (certificado, contador de DPS, diário e notas); ninguém vê o do outro.
     GET    /api/nfse/status                 o que já está pronto e o que falta (certificado, dados do prestador, ambiente)
     POST   /api/nfse/certificado            { pfx (base64), senha }  confere a senha, guarda o arquivo A1 (protegido pela própria senha) e ESQUECE a senha
     DELETE /api/nfse/certificado            apaga o certificado guardado
     GET    /api/nfse/tentativas             as últimas 20 tentativas de emissão (resultado, erros do governo, DPS enviada), para diagnóstico; nunca contém senha
     DELETE /api/nfse/identidade             esquece a identidade do site do governo guardada (usar se o governo trocar o certificado do site)
     POST   /api/nfse/verificar              { senha } confere certificado, CNPJ e a conversa com o governo, sem emitir nada
     PUT    /api/nfse/ambiente               só nos testes automáticos (AMBIENTE=teste): { ambiente: 1|2, confirmar?: 'PRODUCAO' }. No app de verdade o ambiente é sempre PRODUÇÃO (1).
     POST   /api/nfse/emitir                 { docId, rk, senha, tomador, servico, base }  (senha do certificado, a cada nota) emite, e grava o resultado em notasFiscais/<docId>
     POST   /api/nfse/cancelar               { docId, senha, cMotivo (1|2|9), xMotivo (15 a 255 letras) } cancela a nota no governo (evento e101101) e a leva para as canceladas
     POST   /api/nfse/emitir  + substitui    { substitui: { docId, cMotivo ('01'…'99'), xMotivo? } } emite a nota nova apontando a antiga; o governo cancela a antiga sozinho
     GET    /api/nfse/xml/<docId>            o XML da NFS-e emitida
   Dados no banco: coleção reservada `_nfse` (cofre, config, pins, tentativas, contador-<ambiente>, trava-<docId>); fora do backup e de /api/db. */
import { abrirPfx } from './nfse/cofre.js';
import { postHttps } from './nfse/tls.js';
import { emitirNota, gzip, gunzip, URLS, URLS_ALT } from './nfse/emitir.js';
import { paraB64, deB64 } from './nfse/xmldsig.js';
import { cancelarNota, MOTIVOS_CANC } from './nfse/evento.js';
import { MOTIVOS_SUBST, CHAVE_OK, idDps } from './nfse/dps.js';
import { danfsePdf } from './nfse/danfse.js';
import { podeNotas } from './politica.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (status, code, message) => json({ error: { code, message } }, status);
const ID_OK = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/, MAX_PFX = 64 * 1024, TRAVA_MS = 2 * 60 * 1000;
const MOTIVOS_SUBST_TXT = { '01': 'Desenquadramento do Simples Nacional', '02': 'Enquadramento no Simples Nacional', '03': 'Inclusão retroativa de imunidade ou isenção', '04': 'Exclusão retroativa de imunidade ou isenção', '05': 'Rejeição pelo tomador ou intermediário', '99': 'Outros' };
/* cada pessoa tem o próprio cofre de notas e de certificado: proprietário `_nfse` e `notasFiscais`; advogado `_nfse@<id>` e `notasFiscais@<id>` (nunca vê o do outro).
   Devolve um "env" que herda tudo do original e só acrescenta o nome das duas coleções; as funções abaixo leem `env._col` e `env._notas`. */
const ehAdv = (auth) => !!(auth && auth.usuario && auth.usuario.papel === 'advogado');
export const escopo = (env, auth) => { const e = Object.create(env); e._col = ehAdv(auth) ? '_nfse@' + auth.usuario.id : '_nfse'; e._notas = ehAdv(auth) ? 'notasFiscais@' + auth.usuario.id : 'notasFiscais'; return e; };
const dig = (s) => String(s == null ? '' : s).replace(/\D/g, '');

async function ler(env, id, padrao = null) {
  const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._col, id).first();
  try { return r ? JSON.parse(r.dados) : padrao; } catch (e) { return padrao; }
}
const gravar = (env, colecao, id, dados) => env.DB.prepare('INSERT INTO docs (colecao,id,dados,atualizado) VALUES (?,?,?,?) ON CONFLICT(colecao,id) DO UPDATE SET dados=excluded.dados, atualizado=excluded.atualizado').bind(colecao, id, JSON.stringify(dados), Date.now()).run();
const apagar = (env, id) => env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(env._col, id).run();

/* o envio ao governo. Ordem: (1) binding de certificado da Cloudflare, se o dono tiver criado (plano B); (2) só nos testes automáticos, um endereço falso (AMBIENTE=teste);
   (3) o jeito normal: conversa TLS própria (src/nfse/tls.js) com o certificado A1 aberto pela senha digitada nesta nota. */
function enviador(env, cofre) {
  if (env._col === '_nfse' && env.NFSE_CERT && typeof env.NFSE_CERT.fetch === 'function') return (u, i) => env.NFSE_CERT.fetch(u, i);   // o certificado do plano B (Cloudflare) é só o do proprietário; advogado usa o próprio A1
  if (env.AMBIENTE === 'teste' && env.NFSE_URL_FALSA) return (u, i) => fetch(env.NFSE_URL_FALSA, i);
  if (!cofre) return null;
  return (u, i) => postHttps(u, i, { pkcs8: deB64(cofre.pkcs8), certDer: deB64(cofre.cert) }, {
    abrirSocket: async (host, porta) => { const { connect } = await import('cloudflare:sockets'); return connect({ hostname: host, port: porta }); },
    pinGet: async (host) => ((await ler(env, 'pins', {}))[host]) || null,
    pinSet: async (host, v) => { const p = await ler(env, 'pins', {}); p[host] = v; await gravar(env, env._col, 'pins', p); },
  });
}
/* diário das tentativas de emissão (as últimas 20): serve para entender o que o governo respondeu. Nunca guarda a senha nem a chave. Falhar aqui não pode atrapalhar a emissão. */
async function registrar(env, reg) {
  try {
    const d = await ler(env, 'tentativas', { lista: [] });
    d.lista = [{ em: new Date().toISOString(), ...reg }, ...(d.lista || [])].slice(0, 20);
    await gravar(env, env._col, 'tentativas', d);
  } catch (e) { console.error('nfse: não consegui registrar a tentativa', e); }
}
const hojeBR = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

/* próximo número de DPS (único por CNPJ e série): contador atômico por ambiente */
async function proximoNDps(env, ambiente) {
  const id = 'contador-' + ambiente;
  await env.DB.prepare("INSERT OR IGNORE INTO docs (colecao,id,dados,atualizado) VALUES (?,?,?,?)").bind(env._col, id, JSON.stringify({ prox: 0 }), Date.now()).run();
  const r = await env.DB.prepare("UPDATE docs SET dados = json_set(dados, '$.prox', json_extract(dados, '$.prox') + 1), atualizado = ? WHERE colecao = ? AND id = ? RETURNING json_extract(dados, '$.prox') AS n").bind(Date.now(), env._col, id).first();
  return r ? Number(r.n) : 1;
}

/* abre o certificado com a senha digitada nesta operação; errada, nada é gasto. Devolve { resp } (já pronta para responder) ou { cofre, cofreReg } */
async function abrirCofreComSenha(env, senha, docId, tipo) {
  if (typeof senha !== 'string' || !senha) return { resp: json({ ok: false, etapa: 'senha', erros: [{ codigo: '', descricao: 'Digite a senha do certificado.' }] }) };
  const cofreReg = await ler(env, 'cofre');
  if (!cofreReg) return { resp: erro(409, 'nao_pronto', 'Não há certificado guardado. Envie o A1 em Notas fiscais › Dados.') };
  let cofre; try { cofre = abrirPfx(deB64(cofreReg.pfx), senha); } catch (e) { await registrar(env, { tipo, docId, ok: false, etapa: 'senha', erros: [{ codigo: '', descricao: e.message }] }); return { resp: json({ ok: false, etapa: 'senha', erros: [{ codigo: '', descricao: e.message }] }) }; }
  if (dig(cofre.titular.doc) !== cofreReg.titular.doc) return { resp: erro(500, 'cofre', 'O arquivo guardado não confere com o titular registrado. Envie o certificado de novo.') };
  if (cofre.titular.validoAte < hojeBR()) return { resp: json({ ok: false, etapa: 'senha', erros: [{ codigo: '', descricao: 'Este certificado venceu em ' + cofre.titular.validoAte.split('-').reverse().join('/') + '. Envie o novo A1 em Notas fiscais › Dados.' }] }) };
  return { cofre, cofreReg };
}
const lerNota = async (env, id) => { const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, id).first(); try { return r ? JSON.parse(r.dados) : null; } catch (e) { return null; } };
const apagarNota = (env, id) => env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, id).run();
/* a nota (já cancelada no governo) vai para o arquivo de canceladas (id c-<chave>) e sai do lugar de origem: o recebimento volta para "sem nota".
   Se o registro de origem tinha ajustes de rascunho (tomador, descrição…), eles ficam para a próxima nota; nota avulsa não deixa nada. */
async function arquivarCancelada(env, velho, velhoId, extra, manterOrigem) {
  const agora = new Date().toISOString();
  const arq = { ...velho, ...extra, id: 'c-' + velho.chave, status: 'cancelada', docIdOrigem: velhoId, canceladaEm: agora, atualizadoEm: agora, criadoEm: velho.criadoEm || agora };
  await gravar(env, env._notas, arq.id, arq);
  if (manterOrigem) return arq;
  if (velho.avulsa || !velho.aj) await apagarNota(env, velhoId);
  else await gravar(env, env._notas, velhoId, { rk: velho.rk, status: 'rascunho', aj: velho.aj, valor: velho.valor, cliente: velho.cliente, data: velho.data, tag: velho.tag, id: velhoId, criadoEm: velho.criadoEm, atualizadoEm: agora });
  return arq;
}
const quemFez = (auth) => String((auth && auth.usuario && auth.usuario.nome) || 'Proprietário').slice(0, 80);

/* no app de verdade a nota é sempre PRODUÇÃO (1); só o servidor dos testes automáticos (AMBIENTE=teste) escolhe entre 1 e 2 */
const ambienteDe = (env, config) => (env.AMBIENTE === 'teste' ? (config && config.ambiente === 1 ? 1 : 2) : 1);

export async function statusNfse(env) {
  if (!env._col) env = escopo(env, null);
  const cofre = await ler(env, 'cofre'), config = await ler(env, 'config', {}), pins = await ler(env, 'pins', {});
  const cfgNota = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, 'cfg').first();
  let prest = {}; try { prest = (JSON.parse(cfgNota ? cfgNota.dados : '{}').prest) || {}; } catch (e) { /* sem dados do prestador */ }
  const ambiente = ambienteDe(env, config);
  const falta = [];
  if (!cofre) falta.push('certificado');
  if (!dig(prest.cnpj)) falta.push('dados-prestador');   // a alíquota não é mais obrigatória aqui: o app calcula por nota (Fase 6) e manda no pedido; a de Dados só vale se for ajuste à mão
  const conexao = env._col === '_nfse' && env.NFSE_CERT && typeof env.NFSE_CERT.fetch === 'function' ? 'cofre-cloudflare' : 'propria';
  return { certificado: cofre ? { ...cofre.titular, enviadoEm: cofre.enviadoEm } : null, conexao, identidadeGoverno: Object.keys(pins).length > 0, ambiente, prestador: !!dig(prest.cnpj), falta, pronto: falta.length === 0 };
}

export async function nfseRotas(request, env0, partes, auth) {
  if (!podeNotas(auth)) return erro(403, 'forbidden', 'A emissão de notas fiscais não está liberada para o seu acesso.');
  const env = escopo(env0, auth);   // o cofre de certificado e as notas são da pessoa que está logada
  const sub = partes[1], met = request.method;

  if (sub === 'status') { if (met !== 'GET') return erro(405, 'method', 'Método não permitido.'); return json(await statusNfse(env)); }

  if (sub === 'certificado') {
    if (met === 'DELETE') { await apagar(env, 'cofre'); return json({ ok: true }); }
    if (met !== 'POST') return erro(405, 'method', 'Método não permitido.');
    let b; try { b = await request.json(); } catch (e) { return erro(400, 'bad_request', 'Pedido inválido.'); }
    if (!b || typeof b.pfx !== 'string' || typeof b.senha !== 'string') return erro(400, 'bad_request', 'Envie o arquivo e a senha.');
    let bytes; try { bytes = deB64(b.pfx.replace(/\s/g, '')); } catch (e) { return erro(400, 'bad_request', 'Arquivo ilegível.'); }
    if (bytes.length > MAX_PFX) return erro(413, 'quota_exceeded', 'Arquivo grande demais para um certificado.');
    let ab; try { ab = abrirPfx(bytes, b.senha); } catch (e) { return erro(400, 'bad_request', e.message); }
    const t = ab.titular, hoje = hojeBR();
    if (t.doc.length !== 14) return erro(400, 'bad_request', 'Este certificado não é de CNPJ (e-CNPJ). Use o A1 do CNPJ do escritório.');
    if (t.validoAte < hoje) return erro(400, 'bad_request', 'Este certificado venceu em ' + t.validoAte.split('-').reverse().join('/') + '.');
    const cfgNota = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, 'cfg').first();
    let cnpjCfg = ''; try { cnpjCfg = dig((JSON.parse(cfgNota ? cfgNota.dados : '{}').prest || {}).cnpj); } catch (e) { /* sem cadastro ainda */ }
    if (cnpjCfg && cnpjCfg !== t.doc) return erro(400, 'bad_request', 'O certificado é de outro CNPJ (' + t.doc + ') e não do cadastrado em Notas fiscais › Dados.');
    await gravar(env, env._col, 'cofre', { pfx: b.pfx.replace(/\s/g, ''), titular: t, enviadoEm: new Date().toISOString() });   // a senha NÃO é guardada
    return json({ ok: true, titular: t, status: await statusNfse(env) });
  }

  if (sub === 'tentativas') {
    if (met !== 'GET') return erro(405, 'method', 'Método não permitido.');
    return json(await ler(env, 'tentativas', { lista: [] }));
  }

  if (sub === 'identidade') {
    if (met !== 'DELETE') return erro(405, 'method', 'Método não permitido.');
    await apagar(env, 'pins'); return json({ ok: true });
  }

  if (sub === 'ambiente') {
    if (env.AMBIENTE !== 'teste') return erro(404, 'not_found', 'Não encontrado.');
    if (met !== 'PUT') return erro(405, 'method', 'Método não permitido.');
    let b; try { b = await request.json(); } catch (e) { return erro(400, 'bad_request', 'Pedido inválido.'); }
    const amb = Number(b && b.ambiente);
    if (amb !== 1 && amb !== 2) return erro(400, 'bad_request', 'Ambiente inválido.');
    if (amb === 1 && b.confirmar !== 'PRODUCAO') return erro(400, 'bad_request', 'Para emitir valendo, confirme digitando PRODUCAO.');
    await gravar(env, env._col, 'config', { ambiente: amb, em: new Date().toISOString() });
    return json({ ok: true, ambiente: amb });
  }

  if (sub === 'xml') {
    const id = partes[2]; if (met !== 'GET' || !id || !ID_OK.test(id)) return erro(400, 'bad_request', 'Pedido inválido.');
    const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, id).first();
    let d = null; try { d = r && JSON.parse(r.dados); } catch (e) { /* ilegível */ }
    if (!d || !d.xmlGz) return erro(404, 'not_found', 'Esta nota não tem XML guardado.');
    return new Response(await gunzip(deB64(d.xmlGz)), { headers: { 'content-type': 'application/xml; charset=utf-8', 'content-disposition': 'attachment; filename="nfse-' + (d.numero || id) + '.xml"', 'cache-control': 'no-store' } });
  }

  if (sub === 'danfse') {   // PDF da nota (DANFSe), montado do XML guardado
    const id = partes[2]; if (met !== 'GET' || !id || !ID_OK.test(id)) return erro(400, 'bad_request', 'Pedido inválido.');
    const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, id).first();
    let d = null; try { d = r && JSON.parse(r.dados); } catch (e) { /* ilegível */ }
    if (!d || !d.xmlGz) return erro(404, 'not_found', 'Esta nota não tem XML guardado.');
    let pdf; try { pdf = danfsePdf(new TextDecoder().decode(await gunzip(deB64(d.xmlGz)))); } catch (e) { console.error('danfse', e); return erro(500, 'internal', 'Não consegui montar o PDF desta nota. O XML continua disponível.'); }
    return new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'inline; filename="nfse-' + (d.numero || id) + '.pdf"', 'cache-control': 'no-store' } });
  }

  /* Recuperar: conserta o que uma regravação antiga do app estragou na nota (17/12, nota nº 1): a chave de acesso (50 caracteres, com letras) e o XML.
     A chave certa está no idDps guardado; o XML é pedido de novo ao governo pela chave (precisa da senha do certificado, como na emissão). */
  if (sub === 'recuperar') {
    if (met !== 'POST') return erro(405, 'method', 'Método não permitido.');
    let b; try { b = await request.json(); } catch (e) { return erro(400, 'bad_request', 'Pedido inválido.'); }
    if (!b || typeof b.docId !== 'string' || !ID_OK.test(b.docId)) return erro(400, 'bad_request', 'Pedido sem identificação da nota.');
    const nota = await lerNota(env, b.docId);
    if (!nota || !nota.emitidaPeloHorus) return erro(409, 'nao_recuperavel', 'Só se recupera nota emitida pelo Horus.');
    const doId = String(nota.idDps || '').toUpperCase().replace(/^NFS/, '');
    const chave = CHAVE_OK.test(String(nota.chave || '')) ? nota.chave : (CHAVE_OK.test(doId) ? doId : '');
    if (!chave) return erro(409, 'sem_chave', 'Não consegui descobrir a chave de acesso desta nota.');
    const chaveCorrigida = chave !== nota.chave;
    if (chaveCorrigida) { nota.chave = chave; nota.atualizadoEm = new Date().toISOString(); await gravar(env, env._notas, b.docId, nota); }
    if (nota.xmlGz) return json({ ok: true, chaveCorrigida, xmlRecuperado: false, jaTinha: true });
    const ab = await abrirCofreComSenha(env, b.senha, b.docId, 'recuperar'); if (ab.resp) return ab.resp;
    const amb = Number(nota.ambiente) === 1 ? 1 : 2, enviar = enviador(env, ab.cofre), erros = [];
    let xml = '';
    for (const u of [URLS[amb], URLS_ALT[amb]].filter(Boolean)) {
      try {
        const r = await enviar(u.replace(/\/nfse$/, '') + '/nfse/' + chave, { method: 'GET', headers: { accept: 'application/json' } }), txt = await r.text();
        if (r.status >= 200 && r.status < 300) {
          let j = null; try { j = JSON.parse(txt); } catch (e) { /* pode vir o XML direto */ }
          if (j && j.nfseXmlGZipB64) { try { xml = new TextDecoder().decode(await gunzip(deB64(j.nfseXmlGZipB64))); } catch (e) { xml = ''; } }
          else if (/^\s*<\?xml|^\s*<NFSe/.test(txt)) xml = txt;
          if (xml.includes('<infNFSe')) break; xml = '';
        }
        erros.push({ codigo: '', descricao: 'O governo respondeu HTTP ' + r.status + ' ao buscar a nota.' });
      } catch (e) { erros.push({ codigo: '', descricao: 'Não consegui falar com o governo: ' + String(e && e.message || e).slice(0, 300) }); }
    }
    await registrar(env, { tipo: 'recuperar', docId: b.docId, ambiente: amb, ok: !!xml, etapa: xml ? 'ok' : 'rede', erros: xml ? [] : erros });
    if (!xml) return json({ ok: false, etapa: 'governo', chaveCorrigida, erros: erros.length ? erros : [{ codigo: '', descricao: 'O governo não devolveu o XML desta nota.' }] });
    nota.xmlGz = paraB64(await gzip(new TextEncoder().encode(xml))); nota.atualizadoEm = new Date().toISOString();
    await gravar(env, env._notas, b.docId, nota);
    return json({ ok: true, chaveCorrigida, xmlRecuperado: true });
  }

  if (sub === 'verificar') {
    if (met !== 'POST') return erro(405, 'method', 'Método não permitido.');
    let b; try { b = await request.json(); } catch (e) { return erro(400, 'bad_request', 'Pedido inválido.'); }
    const st = await statusNfse(env);
    if (!st.certificado) return json({ ok: false, itens: [{ ok: false, texto: 'Ainda não há certificado A1 guardado. Envie o arquivo em Notas fiscais › Dados.' }] });
    const ab = await abrirCofreComSenha(env, b && b.senha, 'verificar', 'verificacao'); if (ab.resp) return ab.resp;
    const t = ab.cofre.titular, itens = [{ ok: true, texto: 'Senha correta. Certificado de ' + t.nome + ' (CNPJ ' + t.doc + ').' }];
    const dias = Math.round((Date.parse(t.validoAte + 'T12:00:00Z') - Date.parse(hojeBR() + 'T12:00:00Z')) / 86400000);
    itens.push({ ok: dias >= 0, texto: 'Certificado vale até ' + t.validoAte.split('-').reverse().join('/') + (dias <= 45 ? ' (faltam ' + dias + ' dias: providencie o novo A1)' : '') + '.' });
    const prest = st.prestador, cfgRow = await lerNota(env, 'cfg'), cnpjCfg = dig(((cfgRow || {}).prest || {}).cnpj);
    itens.push({ ok: prest && cnpjCfg === dig(t.doc), texto: prest ? (cnpjCfg === dig(t.doc) ? 'O CNPJ cadastrado em Dados é o do certificado.' : 'O CNPJ cadastrado em Dados não é o do certificado.') : 'Falta o CNPJ e a alíquota em Dados.' });
    /* conversa de verdade com o governo: consulta de uma DPS que não existe (não emite nada, não gasta número); qualquer resposta do governo prova a conexão e o certificado */
    let conversa = { ok: false, texto: '' }, httpStatus = 0;
    try {
      const enviar = enviador(env, ab.cofre);
      const id = idDps({ cLocEmi: '5213806', cnpj: t.doc, serie: 1, nDPS: '999999999999999' });
      const r = await enviar(URLS[st.ambiente].replace(/\/nfse$/, '') + '/dps/' + id, { method: 'GET', headers: { accept: 'application/json' } });
      httpStatus = r.status; await r.text();
      if (r.status === 401 || r.status === 403) conversa = { ok: false, texto: 'O governo recusou o certificado (HTTP ' + r.status + '). Confira se é o A1 do CNPJ certo e se não foi revogado.' };
      else if (r.status >= 500) conversa = { ok: false, texto: 'O governo está instável agora (HTTP ' + r.status + '). Tente de novo em alguns minutos.' };
      else conversa = { ok: true, texto: 'O Horus falou com o governo e o certificado foi aceito.' };
    } catch (e) { conversa = { ok: false, texto: 'Não consegui falar com o governo: ' + String(e && e.message || e).slice(0, 300) }; }
    itens.push(conversa);
    const ok = itens.every((i) => i.ok);
    await registrar(env, { tipo: 'verificacao', docId: '', ambiente: st.ambiente, ok, etapa: ok ? 'ok' : 'falhou', httpStatus, erros: itens.filter((i) => !i.ok).map((i) => ({ codigo: '', descricao: i.texto })) });
    return json({ ok, itens });
  }

  if (sub === 'cancelar') {
    if (met !== 'POST') return erro(405, 'method', 'Método não permitido.');
    let b; try { b = await request.json(); } catch (e) { return erro(400, 'bad_request', 'Pedido inválido.'); }
    if (!b || typeof b.docId !== 'string' || !ID_OK.test(b.docId)) return erro(400, 'bad_request', 'Pedido sem identificação da nota.');
    const velho = await lerNota(env, b.docId);
    if (!velho || !velho.chave || !velho.emitidaPeloHorus || (velho.status !== 'emitida' && velho.status !== 'teste')) return erro(409, 'nao_cancelavel', 'Esta nota não pode ser cancelada por aqui (só notas emitidas pelo Horus e ainda válidas).');
    const cMotivo = Number(b.cMotivo), xMotivo = String(b.xMotivo || '').trim();
    if (!MOTIVOS_CANC[cMotivo]) return erro(400, 'bad_request', 'Escolha o motivo do cancelamento.');
    if (xMotivo.length < 15 || xMotivo.length > 255) return erro(400, 'bad_request', 'Explique o motivo com 15 a 255 letras.');
    const ab = await abrirCofreComSenha(env, b.senha, b.docId, 'cancelamento'); if (ab.resp) return ab.resp;
    const trava = await ler(env, 'trava-' + b.docId);
    if (trava && Date.now() - trava.em < TRAVA_MS) return erro(409, 'em_andamento', 'Esta nota já está sendo processada. Aguarde um instante.');
    await gravar(env, env._col, 'trava-' + b.docId, { em: Date.now() });
    try {
      const cnpjNota = String(velho.idDps || '').slice(11, 25);   // o CNPJ que emitiu está dentro do Id da DPS
      if (cnpjNota.length === 14 && cnpjNota !== dig(ab.cofre.titular.doc)) return erro(409, 'cnpj_diferente', 'O certificado guardado não é do CNPJ que emitiu esta nota.');
      const ambNota = Number(velho.ambiente) === 1 ? 1 : 2;   // a nota se cancela no ambiente em que nasceu
      const r = await cancelarNota({ dados: { ambiente: ambNota, cnpj: ab.cofre.titular.doc, chave: velho.chave, cMotivo, xMotivo }, cofre: ab.cofre, enviar: enviador(env, ab.cofre) });
      await registrar(env, { tipo: 'cancelamento', docId: b.docId, ambiente: ambNota, ok: r.ok, etapa: r.ok ? 'ok' : r.etapa, httpStatus: r.status || 0, idEvento: r.idEvento || '', erros: r.erros || [], bruto: r.bruto || '', numero: velho.numero || '' });
      if (!r.ok) return json({ ok: false, etapa: r.etapa, erros: r.erros, status: r.status || 0, ambiente: ambNota });
      const arq = await arquivarCancelada(env, velho, b.docId, {
        cancelamento: { tipo: 'cancelamento', cMotivo, motivo: MOTIVOS_CANC[cMotivo], xMotivo, por: quemFez(auth), em: new Date().toISOString(), idEvento: r.idEvento, dhProc: r.dhProc || '' },
        eventoXmlGz: r.eventoXml ? paraB64(await gzip(new TextEncoder().encode(r.eventoXml))) : '',
      }, false);
      return json({ ok: true, doc: { ...arq, xmlGz: undefined, eventoXmlGz: undefined }, ambiente: ambNota });
    } finally { await apagar(env, 'trava-' + b.docId); }
  }

  if (sub === 'emitir') {
    if (met !== 'POST') return erro(405, 'method', 'Método não permitido.');
    let b; try { b = await request.json(); } catch (e) { return erro(400, 'bad_request', 'Pedido inválido.'); }
    if (!b || typeof b.docId !== 'string' || !ID_OK.test(b.docId) || typeof b.rk !== 'string' || !b.rk) return erro(400, 'bad_request', 'Pedido sem identificação da nota.');
    const st = await statusNfse(env);
    if (!st.pronto) return erro(409, 'nao_pronto', 'A emissão ainda não está pronta: falta ' + st.falta.map((f) => ({ certificado: 'enviar o certificado', 'dados-prestador': 'o CNPJ em Notas fiscais › Dados' }[f] || f)).join('; ') + '.');
    const antes = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, b.docId).first();
    let ant = null; try { ant = antes ? JSON.parse(antes.dados) : null; } catch (e) { /* recomeça */ }
    /* substituição: a nota nova nasce apontando a antiga (mesmo ambiente, emitida pelo Horus); o governo cancela a antiga sozinho */
    let velhoSub = null, velhoSubId = '';
    if (b.substitui) {
      const u = b.substitui;
      if (typeof u !== 'object' || typeof u.docId !== 'string' || !ID_OK.test(u.docId)) return erro(400, 'bad_request', 'Pedido de substituição sem a nota antiga.');
      if (!MOTIVOS_SUBST.includes(String(u.cMotivo))) return erro(400, 'bad_request', 'Escolha o motivo da substituição.');
      const ux = String(u.xMotivo || '').trim();
      if (ux && (ux.length < 15 || ux.length > 255)) return erro(400, 'bad_request', 'A explicação da substituição precisa ter de 15 a 255 letras (ou ficar em branco).');
      velhoSub = await lerNota(env, u.docId); velhoSubId = u.docId;
      if (!velhoSub || !CHAVE_OK.test(String(velhoSub.chave || '')) || !velhoSub.emitidaPeloHorus || (velhoSub.status !== 'emitida' && velhoSub.status !== 'teste')) return erro(409, 'nao_substituivel', 'A nota a substituir não pode ser substituída por aqui (só notas emitidas pelo Horus e ainda válidas).');
      if ((Number(velhoSub.ambiente) === 1 ? 1 : 2) !== st.ambiente) return erro(409, 'ambiente_diferente', 'A nota antiga foi emitida em outro ambiente (testes ou valendo). Volte o ambiente em Dados para substituí-la.');
      if (velhoSubId === b.docId) ant = { aj: velhoSub.aj, criadoEm: velhoSub.criadoEm };   // a nota nova ocupa o lugar da antiga: nada da antiga (PDF, envios) passa para ela
    } else if (ant && ant.status === 'emitida' && ant.chave) return erro(409, 'ja_emitida', 'Esta nota já foi emitida (número ' + (ant.numero || '?') + ').');
    /* a senha do certificado vem a cada nota; errada, nada é gasto (nem número de DPS, nem trava) */
    const ab = await abrirCofreComSenha(env, b.senha, b.docId, 'emissao'); if (ab.resp) return ab.resp;
    const cofre = ab.cofre, cofreReg = ab.cofreReg;
    /* trava: dois toques seguidos não podem emitir duas notas */
    const trava = await ler(env, 'trava-' + b.docId);
    if (trava && Date.now() - trava.em < TRAVA_MS) return erro(409, 'em_andamento', 'Esta nota já está sendo emitida. Aguarde um instante.');
    if (velhoSub && velhoSubId !== b.docId) {
      const t2 = await ler(env, 'trava-' + velhoSubId);
      if (t2 && Date.now() - t2.em < TRAVA_MS) return erro(409, 'em_andamento', 'A nota antiga está sendo processada. Aguarde um instante.');
      await gravar(env, env._col, 'trava-' + velhoSubId, { em: Date.now() });
    }
    await gravar(env, env._col, 'trava-' + b.docId, { em: Date.now() });
    try {
      const cfgRow = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(env._notas, 'cfg').first();
      let cfg = {}; try { cfg = JSON.parse(cfgRow.dados); } catch (e) { /* já conferido em statusNfse */ }
      const p = cfg.prest || {};
      /* alíquota da nota (Fase 6): o app calcula pela receita dos 12 meses e manda; sem ela, vale a de Dados (ajuste à mão). 0 a 34% */
      const aliqOk = (x) => x !== '' && x != null && typeof x !== 'boolean' && Number.isFinite(Number(x)) && Number(x) >= 0 && Number(x) < 34;
      if (b.aliq != null && b.aliq !== '' && !aliqOk(b.aliq)) return erro(400, 'bad_request', 'A alíquota do Simples da nota parece errada (precisa estar entre 0 e 34%).');
      const aliq = aliqOk(b.aliq) ? Math.round(Number(b.aliq) * 100) / 100 : (aliqOk(p.aliq) ? Number(p.aliq) : null);
      if (aliq == null) return erro(400, 'sem_aliquota', 'Faltou a alíquota do Simples desta nota. Atualize a página e tente de novo.');
      if (dig(p.cnpj) !== cofreReg.titular.doc) return erro(409, 'cnpj_diferente', 'O CNPJ cadastrado em Notas fiscais › Dados não é o do certificado guardado.');
      const t = b.tomador || {}, s = b.servico || {}, ambiente = st.ambiente;
      const nDPS = await proximoNDps(env, ambiente);
      const dados = {
        ambiente, nDPS, serie: 1,
        prestador: { cnpj: p.cnpj, im: p.im || '', nome: p.nome || '', aliqSimples: aliq, endereco: { cMun: '5213806' } },
        tomador: { doc: t.doc, nome: String(t.nome || '').slice(0, 300), fone: t.fone || '', email: t.email || '', endereco: t.endereco && dig(t.endereco.cep) ? t.endereco : undefined },
        servico: { descricao: String(s.descricao || '').slice(0, 2000), valor: Number(s.valor), competencia: String(s.competencia || '').slice(0, 10), cTribNac: '171401', cLocPrestacao: '5213806' },
        retencao: !!b.retencao,
        substituicao: velhoSub ? { chave: velhoSub.chave, cMotivo: String(b.substitui.cMotivo), xMotivo: String(b.substitui.xMotivo || '').trim() } : undefined,
      };
      const r = await emitirNota({ dados, cofre, enviar: enviador(env, cofre), agora: undefined });
      await registrar(env, { tipo: velhoSub ? 'substituicao' : 'emissao', docId: b.docId, ambiente, nDPS, ok: r.ok, etapa: r.ok ? 'ok' : r.etapa, httpStatus: r.status || 0, idDps: r.idDps || '', erros: r.erros || [], bruto: r.bruto || '', numero: r.nNFSe || '', dps: r.ok ? '' : String(r.dpsXml || '').slice(0, 6000) });
      if (!r.ok) return json({ ok: false, etapa: r.etapa, erros: r.erros, status: r.status || 0, ambiente });   // 200 de propósito: o app precisa ler o texto do governo
      const base = b.base && typeof b.base === 'object' ? b.base : {};
      const agora = new Date().toISOString();
      const doc = {
        ...(ant || {}), rk: b.rk, cliente: String(base.cliente || t.nome || '').slice(0, 200), data: String(base.data || '').slice(0, 10), tag: String(base.tag || '').slice(0, 80),
        avulsa: !!b.avulsa, valor: dados.servico.valor, descricao: dados.servico.descricao, competencia: dados.servico.competencia,
        status: ambiente === 1 ? 'emitida' : 'teste',   // nota de TESTE não vale e não tira o recebimento da lista "sem nota"
        numero: r.nNFSe, chave: r.chave, emissao: hojeBR(), emitidaPeloHorus: true, aliqSimples: aliq, ambiente, nDPS, idDps: r.idDps,
        tomador: { nome: dados.tomador.nome, doc: dig(t.doc) }, xmlGz: paraB64(await gzip(new TextEncoder().encode(r.nfseXml || ''))),
        envios: (ant && ant.envios) || [], id: b.docId, atualizadoEm: agora, criadoEm: (ant && ant.criadoEm) || agora,
        ...(velhoSub ? { substituiu: { numero: velhoSub.numero || '', chave: velhoSub.chave } } : {}),
      };
      delete doc.av;   // o rascunho da nota avulsa (tomador, descrição…) vale só até a emissão; a nota emitida guarda o que importa nos campos próprios
      /* a nota antiga já foi cancelada pelo governo junto com a emissão: arquiva primeiro, para nunca ficarem duas "emitidas" */
      let arq = null;
      if (velhoSub) {
        const u = b.substitui, ux = String(u.xMotivo || '').trim();
        arq = await arquivarCancelada(env, velhoSub, velhoSubId, {
          cancelamento: { tipo: 'substituicao', cMotivo: String(u.cMotivo), motivo: MOTIVOS_SUBST_TXT[String(u.cMotivo)] || '', xMotivo: ux, por: quemFez(auth), em: agora },
          substituidaPor: { numero: r.nNFSe, chave: r.chave },
        }, velhoSubId === b.docId);
      }
      let gravou = true;
      try { await gravar(env, env._notas, b.docId, doc); } catch (e) { gravou = false; console.error('nfse: nota emitida mas não gravada', e); }
      return json({ ok: true, gravou, doc: gravou ? { ...doc, xmlGz: undefined } : doc, ambiente, arquivada: arq ? { ...arq, xmlGz: undefined, eventoXmlGz: undefined } : undefined });   // se não gravou, o app recebe tudo (inclusive o XML) para tentar de novo
    } catch (e) {
      await registrar(env, { docId: b.docId, ok: false, etapa: 'interno', erros: [{ codigo: '', descricao: String(e && e.message || e).slice(0, 400) }] });
      throw e;
    } finally { await apagar(env, 'trava-' + b.docId); if (velhoSub && velhoSubId !== b.docId) await apagar(env, 'trava-' + velhoSubId); }
  }

  return erro(404, 'not_found', 'Não encontrado.');
}
export { URLS };
