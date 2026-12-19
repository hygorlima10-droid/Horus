/* Minutas (procuração, procuração para vistas, declaração de hipossuficiência, contrato de honorários) em PDF.
   O Worker monta o HTML autossuficiente (src/minutas/*: texto, papel timbrado, fontes e imagens embutidas) e o Cloudflare Browser Run o imprime; a paginação e a hifenização
   rodam no próprio navegador do Browser Run (script embutido), então o PDF não depende do aparelho de quem pediu.
   Rotas (todas exigem sessão; só o proprietário e os advogados usam):
     GET  /api/minutas/ativos            situação das fontes e do renderizador
     PUT  /api/minutas/ativos/<arquivo>  (só o proprietário) guarda uma fonte Segoe UI no R2 (as fontes são da Microsoft: não vão para o repositório)
     DELETE /api/minutas/ativos/<arquivo> (só o proprietário)
     POST /api/minutas/pdf               { modelo, dados } → application/pdf
     POST /api/minutas/html              (só o proprietário) o HTML montado, para conferência
   Renderizador: o binding BROWSER (quickAction) quando existir; senão a API REST com os segredos CF_ACCOUNT_ID e CF_API_TOKEN (permissão Browser Run – Edit). */
import hyphenPt from 'hyphen/pt/index.js';
import { montarHtml, MODELOS, ATIVOS, ATIVOS_FONTES, ATIVOS_IMAGENS } from './minutas/montar.js';
import { textoRodape } from './minutas/rodape.js';
import { validarAcordo } from './minutas/acordo.js';
import { normalizarUsuario, tem } from './politica.js';

const hifenizar = (w) => hyphenPt.hyphenateSync(w, { hyphenChar: '­', minWordLength: 5 });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (status, code, message) => json({ error: { code, message } }, status);
const MAX_CORPO = 300 * 1024, MAX_FONTE = 2 * 1024 * 1024;
const MIME = { ttf: 'font/ttf', png: 'image/png' };

/* os poderes da procuração são do sistema (o texto tem formatação própria): quem pede só acrescenta o campo "especial" */
export const PODERES_PADRAO = ['<i>ad judicia et extra</i>, para representação em todas as Instâncias e Tribunais;', 'negociar e transigir;', 'firmar compromissos e acordos;', 'receber e dar quitação;', 'requerer carga, vista, arquivamento, desarquivamento ou desentranhamento de documentos;', 'praticar atos administrativos e perante inquéritos de qualquer natureza;', 'substabelecer, com ou sem reserva de poderes.'];

const b64 = (bytes) => { let s = '', n = 0; const CH = 0x8000; for (; n < bytes.length; n += CH) s += String.fromCharCode.apply(null, bytes.subarray(n, n + CH)); return btoa(s); };
const magica = (nome, u8) => (nome.endsWith('.png') ? (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) : ((u8[0] === 0 && u8[1] === 1 && u8[2] === 0 && u8[3] === 0) || (u8[0] === 0x74 && u8[1] === 0x72 && u8[2] === 0x75 && u8[3] === 0x65) || (u8[0] === 0x4f && u8[1] === 0x54 && u8[2] === 0x54 && u8[3] === 0x4f)));
const chaveR2 = (nome) => 'minutas/' + nome;

/* cada acesso carrega no máximo uma vez por instância (fontes pesam uns 3,4 MB): a cópia em memória some junto com a instância */
let cacheAtivos = null, cacheEm = 0;
async function carregarAtivos(env) {
  if (cacheAtivos && Date.now() - cacheEm < 5 * 60 * 1000) return cacheAtivos;
  const a = {}, faltam = [];
  for (const f of ATIVOS_FONTES) {
    const o = env.ARQUIVOS ? await env.ARQUIVOS.get(chaveR2(f)) : null;
    if (!o) { faltam.push(f); continue; }
    a[f] = `data:${MIME.ttf};base64,` + b64(new Uint8Array(await o.arrayBuffer()));
  }
  for (const f of ATIVOS_IMAGENS) {
    const r = await env.ASSETS.fetch(new Request('https://x/minutas/' + f));
    if (!r.ok) { faltam.push(f); continue; }
    a[f] = `data:${MIME.png};base64,` + b64(new Uint8Array(await r.arrayBuffer()));
  }
  if (faltam.length) return { faltam };
  cacheAtivos = { a }; cacheEm = Date.now(); return cacheAtivos;
}
const limparCache = () => { cacheAtivos = null; };

/* ---------- renderizador ---------- */
const PDF_TESTE = '%PDF-1.4\n% minuta de teste\n';
export function qualRenderizador(env) {
  if (env.MINUTAS_RENDERIZADOR_TESTE === '1') return 'teste';
  if (env.BROWSER && typeof env.BROWSER.quickAction === 'function') return 'binding';
  if (env.CF_ACCOUNT_ID && env.CF_API_TOKEN) return 'rest';
  return 'nenhum';
}
function corpoRender(html) {
  return { html, pdfOptions: { preferCSSPageSize: true, printBackground: true }, gotoOptions: { waitUntil: 'load', timeout: 30000 }, waitForSelector: { selector: 'body[data-pronto="1"]', timeout: 30000 } };
}
async function renderizar(env, html) {
  const modo = qualRenderizador(env);
  if (modo === 'teste') return new Response(PDF_TESTE, { status: 200, headers: { 'content-type': 'application/pdf' } });
  if (modo === 'binding') return env.BROWSER.quickAction('pdf', corpoRender(html));
  if (modo === 'rest') {
    for (let t = 1; t <= 3; t++) {   // a API limita a taxa (429 com Retry-After): espera e repete
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/browser-run/pdf`, { method: 'POST', headers: { authorization: 'Bearer ' + env.CF_API_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(corpoRender(html)) });
      if (r.status !== 429 || t === 3) return r;
      await new Promise((ok) => setTimeout(ok, ((Number(r.headers.get('retry-after')) || 10) + 1) * 1000));
    }
  }
  return null;
}

/* ---------- validação e limpeza dos dados ---------- */
const txt = (s, max = 300) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const opc = (s, max = 300) => s == null || s === '' || (typeof s === 'string' && s.length <= max);   // campo que pode ficar em branco (estado civil e profissão)
const SEXO = (s) => s === 'M' || s === 'F';
/* nenhum texto vindo do pedido entra no HTML com marcação: < e > saem de todos os campos */
function limpar(x, prof = 0) {
  if (prof > 8) return undefined;
  if (typeof x === 'string') return x.replace(/[<>]/g, '').slice(0, 2000);
  if (typeof x === 'number') return Number.isFinite(x) ? x : undefined;
  if (typeof x === 'boolean' || x == null) return x;
  if (Array.isArray(x)) return x.slice(0, 20).map((v) => limpar(v, prof + 1));
  if (typeof x === 'object') { const o = {}; for (const k of Object.keys(x).slice(0, 40)) o[k] = limpar(x[k], prof + 1); return o; }
  return undefined;
}
const ehPJ = (p) => !!p && p.tipo === 'pj';
const temPF = (ps) => (Array.isArray(ps) ? ps : [ps]).some((p) => !ehPJ(p));   // o endereço de residência só é exigido quando há pessoa física
const repOk = (r) => !!r && typeof r === 'object' && txt(r.nome, 120) && txt(r.cargo, 60) && txt(r.nacionalidade, 40) && opc(r.estadoCivil, 40) && opc(r.profissao, 80) && SEXO(r.sexo) && opc(r.rg, 40) && txt(r.cpf, 20) && (!r.endereco || txt(r.endereco, 300));
const pjOk = (p, rot) => (txt(p.nome, 160) && txt(p.cnpj, 20) && txt(p.sede, 300) && SEXO(p.sexo) && Array.isArray(p.representantes) && p.representantes.length >= 1 && p.representantes.length <= 4 && p.representantes.every(repOk)) ? null
  : `Faltam dados de ${rot} (razão social, CNPJ, sede e ao menos um representante completo, com cargo, nacionalidade, sexo e CPF).`;
const pessoaOk = (p, rot) => ehPJ(p) ? pjOk(p, rot) : (p && typeof p === 'object' && txt(p.nome, 120) && txt(p.nacionalidade, 40) && opc(p.estadoCivil, 40) && opc(p.profissao, 80) && SEXO(p.sexo) && opc(p.rg, 40) && txt(p.cpf, 20)) ? null : `Faltam dados de ${rot} (nome, nacionalidade, sexo e CPF).`;
const advOk = (a, rot) => (a && typeof a === 'object' && txt(a.nome, 120) && txt(a.nacionalidade, 40) && txt(a.estadoCivil, 40) && SEXO(a.sexo) && a.oab && txt(a.oab.uf, 2) && txt(a.oab.numero, 12) && txt(a.escritorio, 300)) ? null
  : `Faltam dados d${rot} (nome, nacionalidade, estado civil, sexo, OAB e endereço profissional).`;
const MODAL = ['fixo', 'fixo_exito', 'exito', 'fixo_no_exito', 'desfecho'];
const pctOk = (p) => typeof p === 'number' && p > 0 && p <= 100;
const cenarioOk = (x) => !!x && typeof x === 'object' && (x.tipo === 'fixo' ? Number(x.valor) > 0 : (x.tipo === 'pct' && pctOk(Number(x.valor))));
/* honorários do contrato: valor fixo em parcelas (pago por boleto, Pix ou cartão) e/ou êxito (recebido pela CONTRATADA, sem boleto, Pix ou cartão) */
function honorariosOk(d) {
  const h = d.honorarios; if (!h || typeof h !== 'object') return 'Informe os honorários.';
  const m = h.modalidade == null ? 'fixo' : h.modalidade;
  if (!MODAL.includes(m)) return 'Modalidade de honorários desconhecida.';
  const fixo = m === 'fixo' || m === 'fixo_exito';
  if (fixo) {
    if (!(Number(h.total) > 0) || !Number.isInteger(h.parcelas) || h.parcelas < 1 || h.parcelas > 120 || !/^\d{4}-\d{2}-\d{2}$/.test(h.primeiroVencimento || '')) return 'Informe os honorários (valor, parcelas e primeiro vencimento).';
    if (!['boleto', 'pix', 'cartao'].includes(d.pagamento)) return 'Escolha a forma de pagamento (boleto, Pix ou cartão).';
    if (d.pagamento === 'pix' && !txt(d.chavePix, 120)) return 'Informe a chave Pix.';
  }
  if ((m === 'fixo_exito' || m === 'exito') && !pctOk(h.percentual)) return 'Informe o percentual de êxito (entre 0 e 100).';
  if (m === 'fixo_no_exito' && !(Number(h.valorExito) > 0)) return 'Informe o valor dos honorários de êxito.';
  if (m === 'desfecho' && !(h.desfecho && cenarioOk(h.desfecho.acordo) && cenarioOk(h.desfecho.acao))) return 'Informe o que se paga no acordo e na ação (percentual ou valor).';
  return null;
}
export function validarDados(modelo, d) {
  if (!d || typeof d !== 'object') return 'Dados da minuta ausentes.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data || '') || isNaN(Date.parse(d.data + 'T12:00:00Z'))) return 'Informe a data da minuta (AAAA-MM-DD).';
  if (!txt(d.local, 80)) return 'Informe a cidade da assinatura.';
  const lista = (v, max) => Array.isArray(v) && v.length >= 1 && v.length <= max;
  if (modelo === 'declaracao') { if (temPF(d.declarante) && !txt(d.endereco, 300)) return 'Informe o endereço do declarante.'; return pessoaOk(d.declarante, 'o declarante'); }
  if (modelo === 'procuracao' || modelo === 'vistas') {
    if (!lista(d.outorgantes, 4)) return 'Informe de um a quatro outorgantes.';
    if (temPF(d.outorgantes) && !txt(d.endereco, 300)) return 'Informe o endereço do outorgante.';
    for (const p of d.outorgantes) { const e = pessoaOk(p, `${p && p.nome ? p.nome : 'um outorgante'}`); if (e) return e; }
    if (!lista(d.outorgados, 6)) return 'Escolha de um a seis advogados outorgados.';
    for (const a of d.outorgados) { const e = advOk(a, `o advogado ${a && a.nome ? a.nome : ''}`.trim()); if (e) return e; if (a.sociedade && !(txt(a.sociedade.nome, 160) && txt(a.sociedade.cnpj, 20) && txt(a.sociedade.sede, 300))) return `Faltam dados da sociedade de ${a.nome} (nome, CNPJ e sede).`; }
    if (modelo === 'procuracao' && !opc(d.objeto, 300)) return 'O objeto da procuração é longo demais (até 300 letras).';
    if (modelo === 'vistas' && !txt(d.autos, 60)) return 'Informe o número dos autos.';
    return null;
  }
  if (modelo === 'contrato') {
    if (!lista(d.contratantes, 4)) return 'Informe de um a quatro contratantes.';
    if (temPF(d.contratantes) && !txt(d.endereco, 300)) return 'Informe o endereço do contratante.';
    for (const p of d.contratantes) { const e = pessoaOk(p, `${p && p.nome ? p.nome : 'um contratante'}`); if (e) return e; }
    const cs = Array.isArray(d.contratados) ? d.contratados : (d.contratado ? [d.contratado] : []);   // um ou mais advogados contratados, cada um com a sua sociedade
    if (!lista(cs, 4)) return 'Escolha de um a quatro advogados contratados.';
    for (const c of cs) {
      if (!c || !c.titular || !c.sociedade) return 'O contrato precisa de advogados titulares, cada um com a sua sociedade de advogados.';
      const ea = advOk(c.titular, `o advogado ${c.titular.nome || 'titular'}`); if (ea) return ea;
      if (!(txt(c.sociedade.nome, 160) && txt(c.sociedade.cnpj, 20) && txt(c.sociedade.sede, 300))) return `Faltam dados da sociedade de ${c.titular.nome || 'um advogado titular'} (nome, CNPJ e sede).`;
    }
    if (d.pixTitular != null && !(Number.isInteger(d.pixTitular) && d.pixTitular >= 0 && d.pixTitular < cs.length)) return 'Escolha de quem é a chave Pix.';
    if (!txt(d.acao, 200) || !txt(d.objetoResumo, 300)) return 'Informe a ação e o resumo do objeto.';
    const eh = honorariosOk(d); if (eh) return eh;
    if (!txt(d.foro, 80)) return 'Informe o foro.';
    const cg = d.canais && d.canais.geral; if (!cg || !txt(cg.telefone, 40) || !txt(cg.email, 120)) return 'Informe o WhatsApp e o e-mail do escritório (canais oficiais).';
    if (!Array.isArray(d.canais.advogados) || d.canais.advogados.length > 8 || d.canais.advogados.some((x) => !x || !txt(x.nome, 60) || !txt(x.whatsapp, 30) || !txt(x.tratamento, 10))) return 'Confira o WhatsApp dos advogados nos canais oficiais.';
    return null;
  }
  /* documentos simples */
  const dataOk = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x + 'T12:00:00Z'));
  const leveOk = (p, rot) => (p && typeof p === 'object' && SEXO(p.sexo) && txt(p.nome, 160) && (ehPJ(p) ? txt(p.cnpj, 20) : txt(p.cpf, 20))) ? null : `Faltam dados de ${rot} (nome, sexo e CPF ou CNPJ).`;
  const socOk = (a, rot, completa) => !a.sociedade || (txt(a.sociedade.nome, 160) && txt(a.sociedade.cnpj, 20) && (!completa || txt(a.sociedade.sede, 300))) ? null : `Faltam dados da sociedade de ${rot} (nome, CNPJ${completa ? ' e sede' : ''}).`;
  if (modelo === 'recibo') {
    if (!lista(d.pagadores, 4)) return 'Informe de um a quatro pagadores.';
    for (const p of d.pagadores) { const e = leveOk(p, `${p && p.nome ? p.nome : 'um pagador'}`); if (e) return e; }
    const e1 = advOk(d.advogado, 'o advogado que recebe'); if (e1) return e1;
    const e2 = socOk(d.advogado, d.advogado.nome, false); if (e2) return e2;
    if (!(Number(d.valor) > 0) || Number(d.valor) >= 1e9) return 'Informe o valor recebido.';
    if (!['pix', 'cartao', 'boleto', 'dinheiro', 'transferencia'].includes(d.forma)) return 'Escolha a forma de pagamento.';
    if (!txt(d.referencia, 300)) return 'Informe a que se refere o pagamento (até 300 letras).';
    if (d.dataPagamento && !dataOk(d.dataPagamento)) return 'A data do pagamento é inválida.';
    return null;
  }
  if (modelo === 'substabelecimento') {
    const el = leveOk(d.cliente, 'o cliente representado'); if (el) return el;
    if (!lista(d.substabelecentes, 4)) return 'Escolha de um a quatro advogados substabelecentes.';
    if (!lista(d.substabelecidos, 4)) return 'Informe de um a quatro advogados substabelecidos.';
    for (const a of d.substabelecentes) { const e = advOk(a, `o advogado ${a && a.nome ? a.nome : ''}`.trim()) || socOk(a, a.nome, true); if (e) return e; }
    for (const a of d.substabelecidos) { const e = advOk(a, `o substabelecido ${a && a.nome ? a.nome : ''}`.trim()) || socOk(a, a.nome, true); if (e) return e; }
    if (d.reserva !== 'com' && d.reserva !== 'sem') return 'Escolha se o substabelecimento é com ou sem reserva de poderes.';
    if (!opc(d.autos, 60)) return 'O número dos autos é longo demais.';
    if (!opc(d.observacao, 400)) return 'A observação é longa demais (até 400 letras).';
    return null;
  }
  if (modelo === 'residencia') {
    if (ehPJ(d.declarante)) return 'A declaração de residência é só para pessoa física.';
    if (!txt(d.endereco, 300)) return 'Informe o endereço de residência.';
    if (!opc(d.comprovanteDe, 200)) return 'O nome no comprovante é longo demais.';
    return pessoaOk(d.declarante, 'o declarante');
  }
  if (modelo === 'notificacao') {
    if (!lista(d.notificantes, 4)) return 'Informe de um a quatro notificantes.';
    for (const p of d.notificantes) { const e = leveOk(p, `${p && p.nome ? p.nome : 'um notificante'}`); if (e) return e; }
    if (!lista(d.advogados, 6)) return 'Escolha de um a seis advogados que assinam a notificação.';
    for (const a of d.advogados) { const e = advOk(a, `o advogado ${a && a.nome ? a.nome : ''}`.trim()); if (e) return e; }
    const n = d.notificado; if (!n || typeof n !== 'object' || !txt(n.nome, 160) || !txt(n.endereco, 300) || !opc(n.documento, 30) || !SEXO(n.sexo)) return 'Informe o notificado (nome, tratamento, endereço e, se tiver, CPF ou CNPJ).';
    if (!txt(d.assunto, 150)) return 'Informe o assunto da notificação (até 150 letras).';
    if (!txt(d.fatos, 1900)) return 'Descreva os fatos (até 1.900 letras).';
    if (!txt(d.exigencia, 900)) return 'Diga o que o notificado deve fazer (até 900 letras).';
    if (!Number.isInteger(d.prazo) || d.prazo < 1 || d.prazo > 90) return 'O prazo deve ser de 1 a 90 dias.';
    if (!opc(d.consequencia, 500) || !opc(d.via, 120)) return 'O texto da consequência ou da via de envio é longo demais.';
    return null;
  }
  if (modelo === 'acordo') return validarAcordo(d);
  return 'Modelo desconhecido.';
}

async function lerAssinatura(env, chave) {
  const id = 'adv-' + String(chave || '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 20);
  const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind('escritorio', id).first();
  let d = null; try { d = r ? JSON.parse(r.dados) : null; } catch (e) { d = null; }
  return d && typeof d.assinatura === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.assinatura) && d.assinatura.length < 400000 ? d.assinatura : '';
}

/* os dados do escritório (rodapé do papel timbrado) vêm do cadastro gravado no servidor, nunca do pedido */
async function lerFirma(env) {
  const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind('escritorio', 'firma').first();
  try { return r ? JSON.parse(r.dados) : null; } catch (e) { return null; }
}

async function montar(env, modelo, dadosEntrada) {
  if (!MODELOS.includes(modelo)) return { erro: erro(400, 'bad_request', 'Modelo desconhecido.') };
  const d = limpar(dadosEntrada);
  const e = validarDados(modelo, d); if (e) return { erro: erro(400, 'bad_request', e) };
  if (modelo === 'procuracao') { d.poderes = PODERES_PADRAO.slice(); if (typeof d.especial !== 'string') d.especial = ''; if (typeof d.objeto !== 'string') d.objeto = ''; }
  else delete d.poderes;
  delete d.assinaturaImagem;   // a imagem da assinatura nunca vem do pedido: só do perfil do advogado gravado no servidor
  if (modelo === 'contrato') {
    if (!Array.isArray(d.contratados) && d.contratado) d.contratados = [d.contratado];
    delete d.contratado;
    if (d.assinaturaDe && d.contratados[0] && !d.contratados[0].assinaturaDe) d.contratados[0].assinaturaDe = d.assinaturaDe;   // contrato com um só advogado, formato antigo
    for (const c of d.contratados) { delete c.assinaturaImagem; if (c.assinaturaDe) { const img = await lerAssinatura(env, c.assinaturaDe); if (img) c.assinaturaImagem = img; } delete c.assinaturaDe; }
  }
  delete d.assinaturaDe;
  delete d.poderesHtml; delete d.rotuloAssinatura; delete d.rotuloSingular; delete d.legado;
  const at = await carregarAtivos(env);
  if (at.faltam) return { erro: erro(409, 'conflict', 'Faltam arquivos para montar a minuta: ' + at.faltam.join(', ') + '. O proprietário envia as fontes em Configurações › Advogados e escritório.') };
  const firma = await lerFirma(env);
  try { return { html: montarHtml(modelo, d, at.a, hifenizar, textoRodape(firma)) }; }
  catch (x) { console.error('minuta', x); return { erro: erro(400, 'bad_request', 'Não consegui montar a minuta com estes dados.') }; }
}

export async function minutasRotas(request, env, partes, auth) {
  const dono = !auth || !auth.usuario || auth.usuario.papel === 'proprietario';
  if (!dono && !tem(normalizarUsuario(auth.usuario), 'minutas.ver')) return erro(403, 'forbidden', 'Você não tem a permissão de gerar minutas.');
  const sub = partes[1], met = request.method;
  if (sub === 'perfis') {   // os dados do escritório e dos advogados para montar a minuta, SEM a imagem da assinatura (o servidor a embute sozinho na hora de gerar): é o que o estagiário lê
    if (met !== 'GET') return erro(405, 'method', 'Método não permitido.');
    const { results } = await env.DB.prepare('SELECT id, dados FROM docs WHERE colecao = ? ORDER BY id').bind('escritorio').all();
    let firma = null; const perfis = {};
    for (const r of results) { let d = null; try { d = JSON.parse(r.dados); } catch (e) { continue; } if (!d) continue; const tem = typeof d.assinatura === 'string' && d.assinatura.length > 0; d.assinatura = tem ? 'sim' : ''; if (r.id === 'firma') firma = d; else if (/^adv-/.test(r.id)) perfis[r.id] = d; }
    return json({ firma, perfis });
  }
  if (sub === 'ativos') {
    const nome = partes[2];
    if (!nome) {
      if (met !== 'GET') return erro(405, 'method', 'Método não permitido.');
      const lista = [];
      for (const f of ATIVOS_FONTES) { const h = env.ARQUIVOS ? await env.ARQUIVOS.head(chaveR2(f)) : null; lista.push({ nome: f, tipo: 'fonte', ok: !!h, tamanho: h ? h.size : 0 }); }
      for (const f of ATIVOS_IMAGENS) { const r = await env.ASSETS.fetch(new Request('https://x/minutas/' + f)); lista.push({ nome: f, tipo: 'imagem', ok: r.ok, tamanho: 0 }); }
      return json({ ativos: lista, renderizador: qualRenderizador(env), pronto: lista.every((x) => x.ok) && qualRenderizador(env) !== 'nenhum' });
    }
    if (!ATIVOS_FONTES.includes(nome)) return erro(404, 'not_found', 'Arquivo desconhecido.');
    if (!dono) return erro(403, 'forbidden', 'Só o proprietário envia as fontes.');
    if (!env.ARQUIVOS) return erro(501, 'not_implemented', 'O armazenamento de arquivos não está ligado.');
    if (met === 'DELETE') { await env.ARQUIVOS.delete(chaveR2(nome)); limparCache(); return json({ ok: true }); }
    if (met !== 'PUT') return erro(405, 'method', 'Método não permitido.');
    if (Number(request.headers.get('content-length') || 0) > MAX_FONTE + 1024) return erro(413, 'quota_exceeded', 'Arquivo grande demais (limite de 2 MB).');
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length < 1000 || bytes.length > MAX_FONTE) return erro(400, 'bad_request', 'Arquivo de fonte inválido (tamanho).');
    if (!magica(nome, bytes)) return erro(400, 'bad_request', 'Este arquivo não é uma fonte TrueType (.ttf).');
    await env.ARQUIVOS.put(chaveR2(nome), bytes, { httpMetadata: { contentType: MIME.ttf } }); limparCache();
    return json({ ok: true, nome, tamanho: bytes.length });
  }
  if ((sub === 'pdf' || sub === 'html') && met === 'POST') {
    if (sub === 'html' && !dono) return erro(403, 'forbidden', 'Só o proprietário.');
    if (Number(request.headers.get('content-length') || 0) > MAX_CORPO) return erro(413, 'quota_exceeded', 'Dados grandes demais.');
    let corpo = null; try { corpo = await request.json(); } catch (e) { return erro(400, 'bad_request', 'JSON inválido.'); }
    const m = await montar(env, corpo && corpo.modelo, corpo && corpo.dados); if (m.erro) return m.erro;
    if (sub === 'html') return new Response(m.html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    if (qualRenderizador(env) === 'nenhum') return erro(501, 'not_implemented', 'O gerador de PDF ainda não está ligado: o proprietário configura o Browser Run (veja Configurações › Advogados e escritório).');
    let r; try { r = await renderizar(env, m.html); } catch (x) { console.error('renderizar', x); return erro(502, 'bad_gateway', 'O gerador de PDF não respondeu. Tente de novo em instantes.'); }
    if (!r || !r.ok) { const det = r ? (await r.text()).slice(0, 300) : ''; console.error('browser-run', r && r.status, det); return erro(r && r.status === 429 ? 429 : 502, 'bad_gateway', r && r.status === 429 ? 'O gerador de PDF está ocupado. Tente de novo em alguns segundos.' : 'O gerador de PDF recusou o pedido.'); }
    const nomeArq = String((corpo.dados && corpo.dados.nomeArquivo) || corpo.modelo).replace(/[^0-9A-Za-zÀ-ÿ _.-]/g, '').trim().slice(0, 80) || 'minuta';
    return new Response(r.body, { status: 200, headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(nomeArq)}.pdf`, 'cache-control': 'no-store' } });
  }
  return erro(404, 'not_found', 'Não encontrado.');
}
