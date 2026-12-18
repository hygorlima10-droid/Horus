/* ============================================================
   Publicações do Diário de Justiça Eletrônico Nacional (DJEN/CNJ)
   - lê as publicações das OABs cadastradas (todo dia às 10h e no botão "Buscar agora")
   - guarda só o trecho; o texto completo é buscado quando você abre a publicação
   - sugere o prazo ("prazo de 15 dias") a partir do texto; quem confirma é você
   ============================================================ */
import { completarAdvogados, chaveOab } from './advogados.js';
import { ehDono, normalizarUsuario, escopoDoAdvogado } from './politica.js';
import { sugerirPecas } from './pecas.js';
import { registrar } from './auditoria.js';
import { COL_USU } from './acesso.js';
export const DJEN = 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
let BASE = DJEN;   // os testes apontam DJEN_URL para um servidor de mentira
let ESPERA = 1500;   // pausa entre as tentativas (os testes zeram com DJEN_ESPERA_MS)
const usar = (env) => { BASE = (env && env.DJEN_URL) || DJEN; ESPERA = env && env.DJEN_ESPERA_MS != null ? Number(env.DJEN_ESPERA_MS) || 0 : 1500; };
const FUSO_MS = -3 * 3600e3, DIA = 864e5;
const hojeBR = () => new Date(Date.now() + FUSO_MS).toISOString().slice(0, 10);
const somarDiasISO = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
export const COL_PUB = '_pub', COL_CFG = '_djen';
const MAX_DIAS_LISTA = 400, MAX_OABS = 10, ORCAMENTO_BUSCAS = 36, MAX_LISTA = 3000;

/* ---------- texto das publicações ---------- */
const ENTIDADES = {};
('nbsp: |amp:&|lt:<|gt:>|quot:"|apos:\'|ordm:º|ordf:ª|sect:§|deg:°|ndash:–|mdash:—|ldquo:“|rdquo:”|lsquo:‘|rsquo:’|hellip:…|bull:•|middot:·|laquo:«|raquo:»|copy:©|reg:®|euro:€|' +
  'aacute:á|agrave:à|acirc:â|atilde:ã|auml:ä|eacute:é|egrave:è|ecirc:ê|euml:ë|iacute:í|igrave:ì|icirc:î|iuml:ï|oacute:ó|ograve:ò|ocirc:ô|otilde:õ|ouml:ö|uacute:ú|ugrave:ù|ucirc:û|uuml:ü|ccedil:ç|ntilde:ñ|' +
  'Aacute:Á|Agrave:À|Acirc:Â|Atilde:Ã|Auml:Ä|Eacute:É|Egrave:È|Ecirc:Ê|Euml:Ë|Iacute:Í|Igrave:Ì|Icirc:Î|Iuml:Ï|Oacute:Ó|Ograve:Ò|Ocirc:Ô|Otilde:Õ|Ouml:Ö|Uacute:Ú|Ugrave:Ù|Ucirc:Û|Uuml:Ü|Ccedil:Ç|Ntilde:Ñ').split('|').forEach((p) => { const i = p.indexOf(':'); ENTIDADES[p.slice(0, i)] = p.slice(i + 1); });
const decodificar = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return Object.prototype.hasOwnProperty.call(ENTIDADES, e) ? ENTIDADES[e] : m;
});
export function htmlParaTexto(h) {
  let t = String(h == null ? '' : h);
  t = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|tr|div|li|h[1-6]|table)>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]*>/g, '');
  t = decodificar(t).replace(/ /g, ' ');
  return t.split('\n').map((l) => l.replace(/[ \t\f\v]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const CABECALHO = /^(poder judici|tribunal de|comarca|estado de|justi[cç]a|\d+\s*[ªa°]?\s*vara|vara |juizado|autos n|natureza|polo |processo|av\.|avenida|\(este ato|ju[ií]zo|foro|secretaria|ata de|relator|agravante|agravado|advogado|requerente|requerido|autor|r[eé]u|exequente|executado)/i;
export function trechoDe(texto) {
  const linhas = String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean);
  let i = 0;
  while (i < linhas.length - 1 && (CABECALHO.test(linhas[i]) || linhas[i].length < 4 || (linhas[i].length <= 32 && linhas[i] === linhas[i].toUpperCase() && /[A-ZÀ-Ý]/.test(linhas[i])))) i++;
  const t = linhas.slice(i).join(' ').replace(/\s+/g, ' ').trim();
  return (t || linhas.join(' ')).slice(0, 300);
}

/* ---------- dados básicos do processo que vêm no texto: partes, natureza e valor da causa ---------- */
const POLO_ATIVO = /^(?:polo\s+ativo|autor(?:es|a|as)?(?:\(a?s?\))?|requerente(?:s|\(s\))?|exequente(?:s|\(s\))?|impetrante|agravante|recorrente|apelante|embargante|reclamante|promovente|suscitante)\s*[:\-–]\s*(.+)$/i;
const POLO_PASSIVO = /^(?:polo\s+passivo|r[eé]us?|r[eé]\(s\)|requerido(?:s|\(s\))?|executado(?:s|\(s\))?|impetrado|agravado|recorrido|apelado|embargado|reclamado|promovido|suscitado)\s*[:\-–]\s*(.+)$/i;
const limpaNome = (n) => String(n || '').replace(/^\d+\s*[.)-]\s*/, '').replace(/\s*\((?:agravante|agravado|autor|r[eé]u|requerente|requerido|exequente|executado|apelante|apelado|recorrente|recorrido)[^)]*\)\s*$/i, '').replace(/\s+/g, ' ').trim().slice(0, 120);
export function extrairDados(texto) {
  const linhas = String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean), at = [], pa = [];
  let natureza = '', assunto = '';
  for (const l of linhas.slice(0, 80)) {
    let m;
    if ((m = POLO_ATIVO.exec(l))) { const n = limpaNome(m[1]); if (n && at.length < 3 && !at.includes(n)) at.push(n); }
    else if ((m = POLO_PASSIVO.exec(l))) { const n = limpaNome(m[1]); if (n && pa.length < 3 && !pa.includes(n)) pa.push(n); }
    else if (!natureza && (m = /^(?:natureza|a[çc][ãa]o|classe judicial)\s*:\s*(.+)$/i.exec(l))) natureza = m[1].split(/\s*->\s*/).pop().replace(/\s+/g, ' ').trim().slice(0, 100);
    else if (!assunto && (m = /^assuntos?\s*:\s*(.+)$/i.exec(l))) assunto = m[1].replace(/\s+/g, ' ').trim().slice(0, 100);
  }
  const v = /valor\s+da\s+causa\s*[:\-]?\s*R?\$?\s*([\d.]+,\d{2})/i.exec(String(texto || ''));
  const out = { ativo: at.join('; '), passivo: pa.join('; '), natureza, assunto };
  if (v) out.valorCausa = Number(v[1].replace(/\./g, '').replace(',', '.')) || 0;
  return out;
}

/* ---------- prazo sugerido a partir do texto (você sempre confirma) ---------- */
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, noventa: 90 };
function numeroDe(s) {
  s = String(s || '').toLowerCase().trim();
  if (/^\d{1,3}$/.test(s)) return parseInt(s, 10);
  const m = /^([a-zçêã]+)(?:\s+e\s+([a-zçêã]+))?$/.exec(s);
  if (!m || !(m[1] in NUMEROS)) return 0;
  return NUMEROS[m[1]] + (m[2] ? (NUMEROS[m[2]] || 0) : 0);
}
const NUM_RE = '(\\d{1,3}|[a-zçêã]+(?:\\s+e\\s+[a-zçêã]+)?)';
const PRAZO_A = new RegExp('prazo\\s+(?:(?:comum|sucessivo|legal|improrrog[aá]vel|[uú]nico|final|derradeiro)\\s+)*(?:de|em|:)?\\s*' + NUM_RE + '\\s*(?:\\([^)]{1,30}\\)\\s*)?(dias?|horas?|m[eê]s(?:es)?)(?:\\s+(?:(?:dias\\s+)?([uú]teis|corridos)))?', 'gi');
const PRAZO_B = new RegExp('\\b(?:em|dentro\\s+d[eo]|no\\s+(?:r[ií]gido\\s+)?prazo\\s+de)\\s+' + NUM_RE + '\\s*(?:\\([^)]{1,30}\\)\\s*)?(dias?)(?:\\s+(?:([uú]teis|corridos)))?', 'gi');
export function sugerirPrazo(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  if (t.length < 20) return null;
  for (const re of [PRAZO_A, PRAZO_B]) {
    re.lastIndex = 0; let m;
    while ((m = re.exec(t))) {
      const n = numeroDe(m[1]), un = (m[2] || '').toLowerCase();
      if (!n || !/^dias?$/.test(un) || n > 120) continue;
      const frase = t.slice(Math.max(0, m.index - 70), Math.min(t.length, m.index + m[0].length + 70)).trim();
      return { dias: n, tipo: /corridos/i.test(m[3] || '') || /dias\s+corridos/i.test(m[0]) ? 'corridos' : 'uteis', frase };
    }
  }
  return null;
}

/* ---------- audiência designada no texto (você sempre confirma antes de entrar na Agenda) ---------- */
const MESES_EXT = { janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const TIPOS_AUD = [[/concilia/i, 'Conciliação'], [/media[çc]/i, 'Mediação'], [/instru[çc][ãa]o/i, 'Instrução e julgamento'], [/justifica[çc]/i, 'Justificação'], [/saneamento/i, 'Saneamento'], [/cust[óo]dia/i, 'Custódia'], [/admonit/i, 'Admonitória'], [/preliminar/i, 'Preliminar']];
const DATA_NUM = /(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/, DATA_EXT = /(\d{1,2})\s*(?:º|°)?\s+de\s+(janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/i;
const iso = (a, m, d) => { if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && a >= 2000 && a <= 2100)) return ''; const x = new Date(Date.UTC(a, m - 1, d)); return x.getUTCMonth() === m - 1 ? x.toISOString().slice(0, 10) : ''; };   // recusa 31/02 e afins
export function sugerirAudiencia(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  if (t.length < 30) return null;
  const re = /audi[êe]ncias?/gi; let m;
  while ((m = re.exec(t))) {
    const antes = t.slice(Math.max(0, m.index - 60), m.index), janela = t.slice(m.index, m.index + 300);
    if (/(cancel|dispens|retir|prejudicad|desconvoc)\w*\s+(?:a\s+|da\s+|de\s+)?$/i.test(antes) || /^audi[êe]ncias?\s+(?:foi\s+|fica\s+|est[áa]\s+)?(?:cancelad|dispensad|prejudicad)/i.test(janela)) continue;
    let dt = '', pos = 0, d;
    if ((d = DATA_NUM.exec(janela))) { dt = iso(+d[3], +d[2], +d[1]); pos = d.index + d[0].length; }
    else if ((d = DATA_EXT.exec(janela))) { dt = iso(+d[3], MESES_EXT[d[2].toLowerCase()], +d[1]); pos = d.index + d[0].length; }
    if (!dt) continue;
    const depois = janela.slice(pos, pos + 60), h = /(?:[àa]s?\s+)?(\d{1,2})\s*(?:h|:|horas?)\s*(\d{2})?/i.exec(depois);
    let hora = '';
    if (h && +h[1] <= 23 && (!h[2] || +h[2] <= 59)) hora = String(+h[1]).padStart(2, '0') + ':' + (h[2] || '00');
    const bloco = t.slice(Math.max(0, m.index - 40), m.index + 300);
    const tipo = (TIPOS_AUD.find(([r]) => r.test(janela.slice(0, 80))) || [null, ''])[1];
    const link = (/https?:\/\/[^\s<>")]*(?:zoom\.us|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com|webex\.com|whereby\.com|videoconferencia|audiencia|sala-virtual|cnj\.jus\.br)[^\s<>")]*/i.exec(t) || [''])[0].slice(0, 300);
    const modalidade = link || /videoconfer|virtual|on-?line|telepresencial/i.test(bloco) ? 'online' : (/presencial/i.test(bloco) ? 'presencial' : '');
    return { data: dt, hora, tipo, modalidade, link, frase: t.slice(Math.max(0, m.index - 30), Math.min(t.length, m.index + pos + 40)).trim() };
  }
  return null;
}

/* ---------- DJEN ---------- */
const mascara = (n) => (/^\d{20}$/.test(n) ? n.slice(0, 7) + '-' + n.slice(7, 9) + '.' + n.slice(9, 13) + '.' + n.slice(13, 14) + '.' + n.slice(14, 16) + '.' + n.slice(16) : n);
/* O DJEN às vezes responde 403, 429 ou 5xx. O app continua se identificando como "Horus" (não finge ser navegador), tenta até 3 vezes com pausa
   e, se não der, guarda o motivo (o que o DJEN respondeu) para aparecer na tela; a releitura automática tenta de novo mais tarde. */
const CAB = { accept: 'application/json', 'user-agent': 'Horus/1.0' };
const trechoResposta = (txt, j) => String((j && (j.message || j.mensagem || j.error)) || String(txt || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 110);
async function umaConsulta(url) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: CAB, signal: AbortSignal.timeout(20000) });
    const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { /* resposta que não é JSON */ }
    return { status: r.status, json: j, ms: Date.now() - t0, trecho: r.status === 200 ? '' : trechoResposta(txt, j), server: r.headers.get('server') || '', cfRay: r.headers.get('cf-ray') || '' };
  } catch (e) { return { status: 0, erro: String((e && e.message) || e), ms: Date.now() - t0 }; }
}
/* de que país/cidade o Cloudflare enxerga o Worker (o DJEN pode recusar consultas que saem de fora do Brasil); só para diagnóstico */
export async function ondeRoda() {
  try {
    const r = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(3000) }), t = await r.text();
    const pega = (k) => ((new RegExp('^' + k + '=(.*)$', 'm')).exec(t) || [])[1] || '';
    return { pais: pega('loc'), colo: pega('colo') };
  } catch (e) { return { pais: '', colo: '' }; }
}
async function consultar(params) {
  const url = BASE + '?' + params.toString(); let r = null;
  for (let i = 0; i < 3; i++) {
    if (i && ESPERA) await new Promise((ok) => setTimeout(ok, ESPERA * i));
    r = await umaConsulta(url); r.tentativas = i + 1;
    if (r.status === 200 || r.status === 400 || r.status === 404 || r.status === 422) break;   // erro do pedido: repetir não adianta
  }
  if (r.status === 403){ const o = await ondeRoda(); if (o.pais) r.onde = o; }
  if (r.status !== 200 && !r.erro) r.erro = 'O DJEN respondeu ' + r.status + (r.status === 403 ? ' (recusou o acesso; costuma ser bloqueio temporário contra o servidor)' : '') + (r.trecho ? ': ' + r.trecho : '') + (r.tentativas > 1 ? ' [' + r.tentativas + ' tentativas]' : '') + (r.onde ? ' [o servidor está consultando de ' + r.onde.pais + '/' + r.onde.colo + ']' : '');
  return r;
}
/* tenta 100 por página e, se a fonte recusar, cai para 5 */
async function consultarFlex(p) {
  p.set('itensPorPagina', '100'); let r = await consultar(p);
  if (r.status === 400 || r.status === 422) { p.set('itensPorPagina', '5'); r = await consultar(p); }
  return r;
}
function paramsOab(o, ini, fim, pagina, tam) {
  const p = new URLSearchParams({ numeroOab: String(o.numero), ufOab: String(o.uf).toUpperCase(), dataDisponibilizacaoInicio: ini, dataDisponibilizacaoFim: fim, itensPorPagina: String(tam), pagina: String(pagina) });
  return p;
}
/* todas as publicações de uma OAB num período (pagina sozinho; para se acabar o orçamento de consultas) */
export async function buscarOab(o, ini, fim, orc) {
  const itens = []; let tam = 100, pagina = 1, total = null, parcial = false;
  for (;;) {
    if (orc.n <= 0) { parcial = true; break; }
    orc.n--;
    let r = await consultar(paramsOab(o, ini, fim, pagina, tam));
    if (pagina === 1 && tam === 100 && (r.status === 400 || r.status === 422) && orc.n > 0) { tam = 5; orc.n--; r = await consultar(paramsOab(o, ini, fim, pagina, tam)); }
    if (r.status !== 200 || !r.json) return { itens, erro: r.erro || ('O DJEN respondeu ' + r.status), parcial: true };
    const lote = Array.isArray(r.json.items) ? r.json.items : [];
    total = Number(r.json.count) || 0;
    itens.push(...lote);
    if (!lote.length || itens.length >= total) break;
    if (pagina === 1 && lote.length < tam) tam = lote.length;   // a fonte limitou o tamanho da página: segue no tamanho dela
    pagina++;
    if (pagina > 40) { parcial = true; break; }
  }
  return { itens, total, parcial };
}
/* "impressão digital" do texto (mesmo texto = mesma publicação, mesmo que o DJEN dê tipos ou ids diferentes para cada OAB ou destinatário) */
export function hashTexto(t) {
  const s = String(t || '').toLowerCase().replace(/\s+/g, ' ').trim(); if (s.length < 10) return '';
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + s.length.toString(36);
}
/* a publicação diz que o processo acabou? (só um palpite pelo texto: arquivamento, baixa, extinção, trânsito em julgado) */
const ENCERRA = [[/arquiv(?:e|em)(?:-se)?\b|arquivamento|arquivad[oa]s?\b/i, 'arquivamento'], [/baixa\s+definitiva/i, 'baixa definitiva'], [/\bextin(?:to|ta|g[ou]|[çc][ãa]o)\b|julgo\s+extint/i, 'extinção'], [/tr[aâ]nsito\s+em\s+julgado|transitou\s+em\s+julgado/i, 'trânsito em julgado'], [/\bencerrad[oa]\b/i, 'encerramento']];
export function motivoEncerra(texto) { const t = String(texto || ''); for (const [re, m] of ENCERRA) if (re.test(t)) return m; return ''; }
/* peça sugerida (src/pecas.js): natureza do ato, regras do CPC, Juizado e prazo do texto */
const pcDe = (d, texto, sug) => { if (/ata de distribui/i.test(d.tipo || '')) return null; try { return sugerirPecas({ tipo: d.tipo, comunic: d.comunic, classe: d.classe, orgao: d.orgao, tribunal: d.tribunal, texto, dest: d.dest, diasTexto: sug }); } catch (e) { return null; } };
function paraDoc(i, o) {
  const texto = htmlParaTexto(i.texto), processo = String(i.numero_processo || '').replace(/\D/g, '');
  const dest = (Array.isArray(i.destinatarios) ? i.destinatarios : []).slice(0, 4).map((d) => ({ n: String(d.nome || '').replace(/^\d+\.\s*/, '').slice(0, 90), p: d.polo === 'A' ? 'A' : (d.polo === 'P' ? 'P' : '') }));
  const advs = (Array.isArray(i.destinatarioadvogados) ? i.destinatarioadvogados : []).map((x) => x && x.advogado).filter((a) => a && a.nome).slice(0, 8).map((a) => ({ n: String(a.nome).slice(0, 70), o: String(a.numero_oab || '').replace(/\D/g, '') + '/' + String(a.uf_oab || '').toUpperCase().slice(0, 2) }));
  const tipo = String(i.tipoDocumento || i.tipoComunicacao || '').slice(0, 60);
  const doc = {
    id: String(i.id), comunic: String(i.tipoComunicacao || '').slice(0, 30), data: String(i.data_disponibilizacao || '').slice(0, 10), tribunal: String(i.siglaTribunal || '').slice(0, 12), orgao: String(i.nomeOrgao || '').slice(0, 100),
    tipo, classe: String(i.nomeClasse || '').slice(0, 80), processo, numero: String(i.numeroprocessocommascara || mascara(processo)).slice(0, 40), trecho: trechoDe(texto),
    link: /^https:\/\//.test(i.link || '') ? String(i.link).slice(0, 300) : '', dest, advs, ...(({ ativo, passivo, natureza }) => ({ ativo, passivo, natureza }))(extrairDados(texto)), sug: /ata de distribui/i.test(tipo) ? null : sugerirPrazo(texto), aud: /ata de distribui/i.test(tipo) ? null : sugerirAudiencia(texto),
    oabs: [o.id], lida: false, notificada: true, em: new Date().toISOString(),
  };
  { const x = extrairDados(texto); if (x.valorCausa) doc.valor = x.valorCausa; const e = /ata de distribui/i.test(tipo) ? '' : motivoEncerra(texto); if (e) doc.enc = e; }
  doc.pc = pcDe(doc, texto, doc.sug); doc.th = hashTexto(texto);
  return doc;
}

/* ---------- configuração (OABs) e banco ---------- */
const gravar = (env, colecao, id, dados) => env.DB.prepare('INSERT INTO docs (colecao,id,dados,atualizado) VALUES (?,?,?,?) ON CONFLICT(colecao,id) DO UPDATE SET dados=excluded.dados, atualizado=excluded.atualizado').bind(colecao, id, JSON.stringify(dados), Date.now());
const PADRAO = () => ({ oabs: [{ id: 'o1', nome: 'Hygor Lima Andrade', numero: '60456', uf: 'GO', ativo: true, escopo: 'tudo', avisar: true, principal: true }], ultimaLeitura: null });
export async function lerCfg(env) {
  const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL_CFG, 'config').first();
  return r ? JSON.parse(r.dados) : PADRAO();
}
const gravarCfg = (env, cfg) => gravar(env, COL_CFG, 'config', cfg).run();
const em100 = (a) => { const l = []; for (let i = 0; i < a.length; i += 90) l.push(a.slice(i, i + 90)); return l; };

/* lê as OABs ativas e guarda o que for novo; devolve um resumo */
export async function lerDjen(env, opcoes = {}) {
  usar(env);
  const t0 = Date.now(), cfg = await lerCfg(env), hoje = hojeBR(), orc = { n: opcoes.orcamento || ORCAMENTO_BUSCAS };
  const resumo = { novas: 0, lidas: 0, porOab: [], ms: 0 };
  for (const o of cfg.oabs) {
    if (!o.ativo) continue;
    const primeira = !o.ultima, completar = !cfg.advsOk;   // uma vez só: refaz os últimos 30 dias para guardar também os advogados de cada publicação
    const ini = opcoes.dias ? somarDiasISO(hoje, -opcoes.dias) : (o.ultima && !completar ? somarDiasISO(o.ultima, -2) : somarDiasISO(hoje, -30));
    const r = await buscarOab(o, ini, hoje, orc);
    let novas = 0;
    if (r.itens.length) {
      const docs = new Map();
      for (const i of r.itens) if (i && i.id != null && !docs.has(String(i.id))) docs.set(String(i.id), paraDoc(i, o));
      const ids = [...docs.keys()], existentes = new Map();
      for (const lote of em100(ids)) {
        const { results } = await env.DB.prepare('SELECT id, dados FROM docs WHERE colecao = ? AND id IN (' + lote.map(() => '?').join(',') + ')').bind(COL_PUB, ...lote).all();
        results.forEach((x) => existentes.set(x.id, JSON.parse(x.dados)));
      }
      const gravacoes = [], recente = somarDiasISO(hoje, -4);
      for (const [id, d] of docs) {
        const ex = existentes.get(id);
        if (ex) {
          let mudou = false;
          if (!ex.oabs.includes(o.id)) { ex.oabs.push(o.id); mudou = true; }
          if (!ex.advs && d.advs.length) { ex.advs = d.advs; mudou = true; }
          if (!ex.th && d.th) { ex.th = d.th; mudou = true; }   /* publicações antigas ganham a impressão digital do texto */
          if (mudou) gravacoes.push(gravar(env, COL_PUB, id, ex));
          continue;
        }
        d.notificada = !(!primeira && d.data >= recente);   // toda publicação nova (não a primeira leitura de uma OAB, que é histórico) entra no aviso de quem a vê; o "avisar" da OAB só vale para o aparelho do proprietário (pubsDoProprietario)
        gravacoes.push(gravar(env, COL_PUB, id, d)); novas++;
      }
      for (let k = 0; k < gravacoes.length; k += 50) await env.DB.batch(gravacoes.slice(k, k + 50));
    }
    o.erro = r.erro || '';
    if (!r.erro && !r.parcial) o.ultima = hoje;
    o.ultimaTentativa = new Date().toISOString();
    resumo.novas += novas; resumo.lidas += r.itens.length;
    resumo.porOab.push({ id: o.id, nome: o.nome, lidas: r.itens.length, novas, erro: o.erro, parcial: !!r.parcial });
  }
  cfg.ultimaLeitura = new Date().toISOString();
  if (!cfg.advsOk && resumo.porOab.every((x) => !x.erro && !x.parcial)) cfg.advsOk = true;
  /* advogados participantes: quando chegou publicação nova, ou a cada 6 horas (pega também os processos cadastrados nesse meio-tempo) */
  if (resumo.novas || !cfg.advogadosEm || Date.now() - cfg.advogadosEm > 6 * 36e5) {
    try { resumo.advogados = (await completarAdvogados(env, cfg)).registros; cfg.advogadosEm = Date.now(); } catch (e) { console.error('advogados participantes', e); }
  }
  await gravarCfg(env, cfg);
  await env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND atualizado < ?').bind(COL_PUB, Date.now() - 400 * DIA).run();
  resumo.ms = Date.now() - t0;
  if (resumo.novas) await registrar(env, { op: 'leitura', modulo: 'Publicações', por: 'Sistema', titulo: 'Diário Oficial: ' + resumo.novas + (resumo.novas === 1 ? ' publicação nova' : ' publicações novas') });
  return resumo;
}

/* releitura das 12h, 14h, 16h e 18h: às 14h e às 18h (opcoes.sempre) lê sempre, para pegar o que o DJEN indexa depois da leitura da manhã;
   às 12h e 16h só lê de novo se a leitura anterior falhou (alguma OAB ativa não leu hoje) */
export async function relerSePreciso(env, opcoes = {}) {
  usar(env);
  const cfg = await lerCfg(env), ativas = cfg.oabs.filter((o) => o.ativo), hoje = hojeBR();
  if (!ativas.length) return null;
  if (!opcoes.sempre && ativas.every((o) => !o.erro && o.ultima === hoje)) return null;
  return lerDjen(env);
}
/* publicações novas que ainda não viraram notificação (o resumo das 10h manda e marca) */
export async function pubsParaAvisar(env) {
  const { results } = await env.DB.prepare("SELECT id, dados FROM docs WHERE colecao = ? AND json_extract(dados, '$.notificada') = 0 LIMIT 200").bind(COL_PUB).all();
  return results.map((r) => ({ id: r.id, ...JSON.parse(r.dados) }));
}
/* no aparelho do proprietário só entram as publicações das OABs com "avisar" ligado (as demais ele vê na lista e no selo) */
export async function pubsDoProprietario(env, pubs) {
  const cfg = await lerCfg(env), avisa = new Set(cfg.oabs.filter((o) => o.avisar !== false).map((o) => o.id));
  return pubs.filter((d) => (d.oabs || []).some((id) => avisa.has(id)));
}
/* das publicações a avisar, as que interessam a uma pessoa: as das OABs dela (todas, se `todas`) */
export async function pubsDaPessoa(env, pubs, oabs, todas) {
  if (todas) return pubs;
  const cfg = await lerCfg(env), porId = new Map(cfg.oabs.map((o) => [o.id, chaveOab(o.numero, o.uf)])), meus = new Set(oabs || []);
  return pubs.filter((d) => [...chavesDaPub(d, porId)].some((k) => meus.has(k)));
}
export async function marcarAvisadas(env, ids) {
  const cmds = [];
  for (const id of ids) { const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL_PUB, id).first(); if (r) { const d = JSON.parse(r.dados); d.notificada = true; cmds.push(gravar(env, COL_PUB, id, d)); } }
  for (let k = 0; k < cmds.length; k += 50) await env.DB.batch(cmds.slice(k, k + 50));
}

/* ---------- importar processos: o que as publicações de um período dizem de cada processo ---------- */
function agruparParaImportar(itens) {
  const g = new Map();
  for (const i of itens) {
    const proc = String((i && i.numero_processo) || '').replace(/\D/g, ''); if (proc.length < 15) continue;
    const texto = htmlParaTexto(i.texto), tipo = String(i.tipoDocumento || i.tipoComunicacao || '').slice(0, 60), data = String(i.data_disponibilizacao || '').slice(0, 10), ata = /ata de distribui/i.test(tipo);
    const x = extrairDados(texto);
    let a = g.get(proc);
    if (!a) { a = { p: proc, numero: String(i.numeroprocessocommascara || mascara(proc)).slice(0, 40), trib: '', orgao: '', classe: '', natureza: '', ativo: '', passivo: '', valor: 0, dest: [], n: 0, ult: null }; g.set(proc, a); }
    a.n++;
    for (const k of ['ativo', 'passivo', 'natureza']) if (!a[k] && x[k]) a[k] = x[k];
    if (!a.valor && x.valorCausa) a.valor = x.valorCausa;
    for (const d of (Array.isArray(i.destinatarios) ? i.destinatarios : [])) {
      const n = String(d.nome || '').replace(/^\d+\.\s*/, '').slice(0, 90); if (n && a.dest.length < 6 && !a.dest.some((y) => y.n === n)) a.dest.push({ n, p: d.polo === 'A' ? 'A' : (d.polo === 'P' ? 'P' : '') });
    }
    if (!a.ult || data >= a.ult.data) {
      a.ult = { data, tipo, enc: ata ? '' : motivoEncerra(texto) };
      a.trib = String(i.siglaTribunal || '').slice(0, 12); a.orgao = String(i.nomeOrgao || '').slice(0, 100); a.classe = String(i.nomeClasse || '').slice(0, 80);
    }
  }
  return [...g.values()];
}

/* ---------- rotas /api/djen/... ---------- */
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (status, code, message) => json({ error: { code, message } }, status);
async function djenTeste(request) {
  const u = new URL(request.url), hoje = hojeBR();
  const oab = (u.searchParams.get('oab') || '60456').replace(/\D/g, ''), uf = (u.searchParams.get('uf') || 'GO').toUpperCase().slice(0, 2);
  const medir = async (p) => { const r = await consultar(p), j = r.json; return { status: r.status, ms: r.ms, erro: r.erro, total: j && j.count, itens: j && Array.isArray(j.items) ? j.items.length : undefined }; };
  const base = (n) => paramsOab({ numero: oab, uf }, somarDiasISO(hoje, -n), hoje, 1, 5);
  const grande = paramsOab({ numero: oab, uf }, somarDiasISO(hoje, -3), hoje, 1, 100);
  const cru = async () => { const r = await umaConsulta(BASE + '?' + base(3).toString()); return { status: r.status, ms: r.ms, erro: r.erro, resposta_do_djen: r.trecho, servidor: r.server, cf_ray: r.cfRay }; };
  return json({ ok: true, executado_em: new Date().toISOString(), oab: oab + '/' + uf, tres_dias_tam5: await medir(base(3)), tres_dias_tam100: await medir(grande), trinta_dias: await medir(base(30)), detalhe_de_uma_tentativa: await cru(), servidor_consulta_de: await ondeRoda() });
}
/* ---------- quem vê quais publicações ----------
   Cada pessoa vê as publicações das próprias OABs e as dos processos em que está cadastrada (o proprietário também, com a opção ?escopo=meus;
   sem ela, vê todas); o estagiário vê todas (se a permissão estiver ligada).
   Leitura e "não é prazo" são de cada pessoa (lidaPor / semPrazoPor); só o "tratar" é compartilhado: quem cria prazo, audiência ou tarefa a
   partir da publicação deixa uma marca em `tratadas` ({ uid, nome, papel, em, como }).
   - tratada por advogado ou proprietário: vira lida, sozinha, para os outros advogados, para o proprietário e para os estagiários;
   - tratada por estagiário: vira lida só para os outros estagiários; para advogados e proprietário continua não lida ("preparada por…");
   - só marcar como lida nunca some para os outros: eles continuam vendo "fulano leu, sem prazo" e decidem se criam prazo. */
const chavesDaPub = (d, porId) => {
  const s = new Set();
  for (const id of d.oabs || []) { const k = porId.get(id); if (k) s.add(k); }
  for (const a of d.advs || []) { const [n, uf] = String(a && a.o || '').split('/'), k = chaveOab(n, uf); if (k.length > 3) s.add(k); }
  return s;
};
const digitosPub = (x) => String(x == null ? '' : x).replace(/\D/g, '');
const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const papelDe = (auth) => (ehDono(auth) ? 'proprietario' : normalizarUsuario(auth && auth.usuario).papel);
const uidDe = (auth) => (auth && auth.usuario && auth.usuario.id) || 'dono';
const nomeDe = (auth) => (auth && auth.usuario && auth.usuario.nome) || 'Proprietário';
/* a publicação, do ponto de vista de uma pessoa (uid + papel): leitura efetiva, "não é prazo" e quem mexeu */
export function estadoDaPessoa(d, uid, papel) {
  const lp = d.lidaPor || {}, trat = Array.isArray(d.tratadas) ? d.tratadas : [], spTodos = d.semPrazoPor || {};
  /* estagiária: o que qualquer pessoa já resolveu (tratou, leu ou marcou "não é prazo") sai das "Não lidas" dela; ela pode devolver (↩), e a escolha dela vale */
  const algumOutro = Object.keys(lp).some((k) => k !== uid && lp[k] === true) || Object.keys(spTodos).some((k) => k !== uid && spTodos[k] === true) || d.lida === true || d.semPrazo === true;
  const autoPara = papel === 'estagiario' ? (trat.length > 0 || algumOutro) : trat.some((t) => t.papel !== 'estagiario');
  const explicita = Object.prototype.hasOwnProperty.call(lp, uid) ? !!lp[uid] : (papel === 'proprietario' && d.lida === true ? true : undefined);
  const lida = explicita !== undefined ? explicita : autoPara;
  const sp = d.semPrazoPor || {}, semPrazo = Object.prototype.hasOwnProperty.call(sp, uid) ? !!sp[uid] : !!d.semPrazo;   // "não é prazo" antigo (de todos) continua valendo até a pessoa decidir
  const nomes = d.lidaNomes || {}, tratadores = new Set(trat.map((t) => t.uid));
  const leuPor = Object.keys(lp).filter((k) => k !== uid && lp[k] === true && !tratadores.has(k)).map((k) => ({ nome: primeiroNome(nomes[k]), semPrazo: sp[k] === true })).filter((x) => x.nome).slice(0, 4);
  const emOutros = [...Object.keys(d.lidaEm || {}).filter((k) => k !== uid && lp[k] === true).map((k) => d.lidaEm[k]), ...trat.map((t) => t.em)].filter(Boolean).sort();   // quando foi resolvida por outra pessoa (a aba "Resolvidas por outros" mostra os últimos 30 dias)
  return { lida, semPrazo, lidaAuto: lida && explicita === undefined, resolvidaEm: emOutros.length ? emOutros[emOutros.length - 1] : null, tratadas: trat.map((t) => ({ nome: primeiroNome(t.nome), papel: t.papel, em: t.em, como: t.como, meu: t.uid === uid })), leuPor };
}
/* chaves das OABs lidas pelo Horus que não pertencem a nenhum usuário ativo (ex.: sócio sem login): o proprietário é a segunda rede de segurança delas */
async function oabsSemLogin(env, cfg) {
  const { results } = await env.DB.prepare('SELECT id, dados FROM docs WHERE colecao = ?').bind(COL_USU).all();
  const com = new Set();
  for (const r of results) { const u = JSON.parse(r.dados); if (u.ativo !== false) for (const k of normalizarUsuario({ ...u, id: r.id }).oabs) com.add(k); }
  return cfg.oabs.filter((o) => o.ativo && !o.principal && !com.has(chaveOab(o.numero, o.uf))).map((o) => chaveOab(o.numero, o.uf));   // a principal é a do próprio proprietário
}
export async function visaoDePubs(env, auth, cfg, escopo) {
  const dono = ehDono(auth), u = normalizarUsuario(auth && auth.usuario), porId = new Map(cfg.oabs.map((o) => [o.id, chaveOab(o.numero, o.uf)])), papel = papelDe(auth), uid = uidDe(auth);
  let todas = dono || (u.caps['publicacoes.ver'] && u.caps['publicacoes.todas']), meus = new Set(u.oabs);
  if (dono && escopo === 'meus') { todas = false; if (!meus.size) for (const o of cfg.oabs) if (o.principal) meus.add(chaveOab(o.numero, o.uf)); for (const k of await oabsSemLogin(env, cfg)) meus.add(k); }   // proprietário sem OAB indicada: a principal
  const doProcesso = !todas && papel === 'advogado' ? (await escopoDoAdvogado(env, auth)).processos : new Set();   // processos em que o advogado está cadastrado (Iniciais, Acordos, Alvarás, Processos)
  return {
    todas, meus, uid, papel, porId,
    ve: (d) => todas || [...chavesDaPub(d, porId)].some((k) => meus.has(k)) || doProcesso.has(digitosPub(d.processo || d.numero)),
    como: (d) => { const e = estadoDaPessoa(d, uid, papel), { lidaPor, lidaNomes, lidaEm, semPrazoPor, tratadas, ...resto } = d; return { ...resto, lida: e.lida, semPrazo: e.semPrazo, lidaAuto: e.lidaAuto, resolvidaEm: e.resolvidaEm, tratadas: e.tratadas, leuPor: e.leuPor }; },
  };
}
export async function djenRotas(request, env, partes, auth) {
  usar(env);
  const acao = partes[1], m = request.method, u = new URL(request.url);
  if (acao === 'teste' && m === 'GET') return djenTeste(request);
  if (acao === 'estado' && m === 'GET') {
    const cfg = await lerCfg(env), dono = ehDono(auth);
    const v = await visaoDePubs(env, auth, cfg, ''), { results } = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ?').bind(COL_PUB).all();
    const vis = results.map((r) => JSON.parse(r.dados)).filter(v.ve);
    const naoLidas = vis.filter((d) => !estadoDaPessoa(d, v.uid, v.papel).lida).length;
    if (!dono) {   // advogado/estagiário: contagens só do que a pessoa vê; advogado só vê as próprias OABs na lista
      const meus = v.todas ? cfg.oabs : cfg.oabs.filter((o) => v.meus.has(chaveOab(o.numero, o.uf)));
      return json({ oabs: meus.map((o) => ({ id: o.id, nome: o.nome, numero: o.numero, uf: o.uf, ativo: o.ativo, escopo: o.escopo, avisar: false, principal: false })), ultimaLeitura: cfg.ultimaLeitura || null, total: vis.length, naoLidas, aAvisar: 0, hora: '10:00', importarAuto: !(env && env.IMPORTAR_AUTO === '0') });
    }
    const av = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE colecao = ? AND json_extract(dados, '$.notificada') = 0").bind(COL_PUB).first();
    return json({ oabs: cfg.oabs, ultimaLeitura: cfg.ultimaLeitura || null, total: vis.length, naoLidas, aAvisar: av.n || 0, hora: '10:00', importarAuto: !(env && env.IMPORTAR_AUTO === '0') });
  }
  if (acao === 'importar' && m === 'POST') {
    /* uma página das publicações de uma OAB num período, já agrupada por processo; o app pede página por página e junta (cada pedido é uma consulta ao DJEN) */
    const b = (await request.json().catch(() => null)) || {}, cfg = await lerCfg(env), o = cfg.oabs.find((x) => x.id === b.oab);
    const dataOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
    if (!o || !dataOk(b.ini) || !dataOk(b.fim) || b.ini > b.fim) return erro(400, 'invalid', 'Pedido inválido.');
    if ((Date.parse(b.fim) - Date.parse(b.ini)) / DIA > 800) return erro(400, 'invalid', 'Período grande demais.');
    const pagina = Math.min(Math.max(parseInt(b.pagina, 10) || 1, 1), 60); let tam = b.tam === 5 ? 5 : 100;
    let r = await consultar(paramsOab(o, b.ini, b.fim, pagina, tam));
    if (pagina === 1 && tam === 100 && (r.status === 400 || r.status === 422)) { tam = 5; r = await consultar(paramsOab(o, b.ini, b.fim, pagina, tam)); }
    if (r.status !== 200 || !r.json) return json({ ok: false, motivo: r.erro || ('O Diário Oficial respondeu ' + r.status) });
    const lote = Array.isArray(r.json.items) ? r.json.items : [], total = Number(r.json.count) || 0;
    if (pagina === 1 && lote.length && lote.length < tam && lote.length < total) tam = lote.length;   // a fonte limitou o tamanho da página: segue no tamanho dela
    return json({ ok: true, total, tam, pagina, lidas: lote.length, mais: !!lote.length && pagina * tam < total && pagina < 60, grupos: agruparParaImportar(lote) });
  }
  if (acao === 'lista' && m === 'GET') {
    const dias = Math.min(Math.max(parseInt(u.searchParams.get('dias') || '60', 10) || 60, 1), MAX_DIAS_LISTA);
    const escopo = u.searchParams.get('escopo') === 'meus' ? 'meus' : '';
    const ini = somarDiasISO(hojeBR(), -dias), limite = ehDono(auth) && !escopo ? MAX_LISTA : 8000;
    const { results } = await env.DB.prepare("SELECT id, dados FROM docs WHERE colecao = ? AND json_extract(dados, '$.data') >= ? ORDER BY json_extract(dados, '$.data') DESC, id DESC LIMIT " + limite).bind(COL_PUB, ini).all();
    const v = await visaoDePubs(env, auth, await lerCfg(env), escopo), janela = results.map((r) => JSON.parse(r.dados));
    /* publicações mais antigas que a janela (até os 400 dias guardados) que ainda não foram resolvidas por ninguém: entram sempre, para uma pendência velha não sumir da tela só por ser velha */
    const antigas = (await env.DB.prepare("SELECT dados FROM docs WHERE colecao = ? AND json_extract(dados, '$.data') < ? AND coalesce(json_extract(dados, '$.lida'), 0) = 0 AND json_extract(dados, '$.tratadas') IS NULL ORDER BY json_extract(dados, '$.data') DESC LIMIT 2000").bind(COL_PUB, ini).all()).results.map((r) => JSON.parse(r.dados)).filter((d) => v.ve(d) && !estadoDaPessoa(d, v.uid, v.papel).lida);
    const todas = janela.concat(antigas);
    /* "fora da sua visão": no modo Minhas, publicações do escritório que ninguém abriu, tratou ou marcou "não é prazo" ainda (selo de segurança do proprietário) */
    const ninguemViu = (d) => !d.lida && !d.semPrazo && !(Array.isArray(d.tratadas) && d.tratadas.length) && !Object.values(d.lidaPor || {}).some((x) => x === true) && !Object.values(d.semPrazoPor || {}).some((x) => x === true);
    const fora = ehDono(auth) && escopo ? janela.filter((d) => !v.ve(d) && ninguemViu(d)).length : 0;
    const visiveis = todas.filter(v.ve);
    return json({ pubs: visiveis.slice(0, MAX_LISTA + antigas.length).map(v.como), fora, truncado: results.length >= limite || visiveis.length > MAX_LISTA + antigas.length, antigas: antigas.length });
  }
  if (acao === 'buscar' && m === 'POST') {
    const b = await request.json().catch(() => ({}));
    const dias = Math.min(Math.max(parseInt(b && b.dias, 10) || 0, 0), 120) || undefined;
    return json({ ok: true, ...(await lerDjen(env, { dias })) });
  }
  if (acao === 'oabs' && m === 'PUT') {
    const b = await request.json().catch(() => null);
    if (!b || !Array.isArray(b.oabs) || b.oabs.length > MAX_OABS) return erro(400, 'invalid', 'Lista de OABs inválida.');
    const cfg = await lerCfg(env), antigas = new Map(cfg.oabs.map((o) => [o.id, o])), vistos = new Set(), novas = [];
    for (const x of b.oabs) {
      const numero = String((x && x.numero) || '').replace(/\D/g, '').slice(0, 7), uf = String((x && x.uf) || '').toUpperCase();
      if (!numero || !/^[A-Z]{2}$/.test(uf)) return erro(400, 'invalid', 'Informe o número da OAB e a UF.');
      let id = /^[A-Za-z0-9]{2,20}$/.test((x && x.id) || '') ? x.id : 'o' + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
      if (vistos.has(id)) id = 'o' + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
      vistos.add(id);
      const ant = antigas.get(id), mesma = ant && ant.numero === numero && ant.uf === uf;
      novas.push({ id, nome: String(x.nome || '').trim().slice(0, 60) || ('OAB ' + numero + '/' + uf), numero, uf, ativo: x.ativo !== false, escopo: x.escopo === 'conjunto' ? 'conjunto' : 'tudo', avisar: x.avisar !== false, principal: !!(ant ? ant.principal : x.principal), ultima: mesma ? ant.ultima : undefined, erro: mesma ? (ant.erro || '') : '' });
    }
    if (!novas.some((o) => o.principal) && novas.length) novas[0].principal = true;
    cfg.oabs = novas; await gravarCfg(env, cfg);
    return json({ ok: true, oabs: novas });
  }
  if (acao === 'marcar' && m === 'POST') {
    const b = await request.json().catch(() => null);
    if (!b || !Array.isArray(b.ids) || b.ids.length > 300) return erro(400, 'invalid', 'Pedido inválido.');
    const ids = b.ids.map(String).filter((id) => /^\d{1,20}$/.test(id)), cmds = [], dono = ehDono(auth), v = await visaoDePubs(env, auth, await lerCfg(env), ''), podeSemPrazo = dono || v.papel === 'advogado' || v.papel === 'estagiario';
    const quem = { uid: v.uid, nome: nomeDe(auth), papel: v.papel }, agora = new Date().toISOString();
    for (const lote of em100(ids)) {
      const { results } = await env.DB.prepare('SELECT id, dados FROM docs WHERE colecao = ? AND id IN (' + lote.map(() => '?').join(',') + ')').bind(COL_PUB, ...lote).all();
      for (const r of results) {
        const d = JSON.parse(r.dados); if (!v.ve(d)) continue;   // só o que a pessoa vê
        const marcarLida = (valor) => { d.lidaPor = { ...(d.lidaPor || {}), [quem.uid]: valor }; d.lidaNomes = { ...(d.lidaNomes || {}), [quem.uid]: quem.nome }; d.lidaEm = { ...(d.lidaEm || {}), [quem.uid]: agora }; if (v.papel === 'proprietario') d.lida = valor; };   // a leitura é de cada pessoa
        if (typeof b.lida === 'boolean') marcarLida(b.lida);
        else if (b.lida === null && d.lidaPor) { const { [quem.uid]: _x, ...resto } = d.lidaPor; d.lidaPor = resto; if (v.papel === 'proprietario') d.lida = false; }   // volta ao automático (lida só se alguém tratou)
        if (typeof b.semPrazo === 'boolean' && podeSemPrazo) d.semPrazoPor = { ...(d.semPrazoPor || {}), [quem.uid]: b.semPrazo };
        else if (b.semPrazo === null && d.semPrazoPor) { const { [quem.uid]: _y, ...resto } = d.semPrazoPor; d.semPrazoPor = resto; }   // "não é prazo" vale só para quem marcou
        if (b.tratada === true) {   // criou prazo, audiência ou tarefa a partir da publicação: os colegas veem como lida (regra no topo deste bloco)
          const como = ['prazo', 'audiencia', 'tarefa', 'delegada'].includes(b.como) ? b.como : 'prazo';
          d.tratadas = [...(Array.isArray(d.tratadas) ? d.tratadas : []).filter((t) => t.uid !== quem.uid), { ...quem, em: agora, como }].slice(-6);
          marcarLida(true);
        } else if (b.tratada === false && Array.isArray(d.tratadas)) d.tratadas = d.tratadas.filter((t) => t.uid !== quem.uid);
        cmds.push(gravar(env, COL_PUB, r.id, d));
      }
    }
    for (let k = 0; k < cmds.length; k += 50) await env.DB.batch(cmds.slice(k, k + 50));
    return json({ ok: true, alteradas: cmds.length });
  }
  if (acao === 'advogados' && m === 'POST') return json({ ok: true, ...(await completarAdvogados(env, await lerCfg(env))) });
  if (acao === 'processo' && m === 'GET') {
    const n = (u.searchParams.get('numero') || '').replace(/\D/g, '');
    if (n.length < 15 || n.length > 25) return erro(400, 'invalid', 'Número de processo inválido.');
    if (!ehDono(auth) && normalizarUsuario(auth.usuario).papel === 'advogado' && !(await escopoDoAdvogado(env, auth)).processos.has(n)) return erro(403, 'forbidden', 'Você só consulta processos em que está cadastrado.');
    const res = await consultarFlex(new URLSearchParams({ numeroProcesso: n, pagina: '1' }));
    if (res.status !== 200 || !res.json) return json({ ok: false, motivo: res.erro || ('O Diário Oficial respondeu ' + res.status) });
    const itens = (Array.isArray(res.json.items) ? res.json.items : []).slice().sort((a, b) => String(b.data_disponibilizacao).localeCompare(String(a.data_disponibilizacao)));
    if (!itens.length) return json({ ok: true, achou: false });
    const d = { ativo: '', passivo: '', natureza: '', assunto: '' }, ult = itens[0];
    for (const i of itens) { const x = extrairDados(htmlParaTexto(i.texto)); for (const k of ['ativo', 'passivo', 'natureza', 'assunto']) if (!d[k] && x[k]) d[k] = x[k]; if (d.valorCausa == null && x.valorCausa) d.valorCausa = x.valorCausa; }
    return json({ ok: true, achou: true, dados: { ...d, tribunal: String(ult.siglaTribunal || '').slice(0, 12), orgao: String(ult.nomeOrgao || '').slice(0, 100), classe: String(ult.nomeClasse || '').slice(0, 80), ultimaPublicacao: String(ult.data_disponibilizacao || '').slice(0, 10), comunicacoes: itens.length } });
  }
  if (acao === 'texto' && m === 'GET') {
    const id = u.searchParams.get('id') || '';
    if (!/^\d{1,20}$/.test(id)) return erro(400, 'invalid', 'Identificador inválido.');
    const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL_PUB, id).first();
    if (!r) return erro(404, 'not_found', 'Publicação não encontrada.');
    const d = JSON.parse(r.dados);
    if (!ehDono(auth) && !(await visaoDePubs(env, auth, await lerCfg(env), '')).ve(d)) return erro(404, 'not_found', 'Publicação não encontrada.');
    const p = new URLSearchParams({ dataDisponibilizacaoInicio: d.data, dataDisponibilizacaoFim: d.data, itensPorPagina: '100', pagina: '1' });
    if (d.processo) p.set('numeroProcesso', d.processo);
    else { const cfg = await lerCfg(env), o = cfg.oabs.find((x) => d.oabs.includes(x.id)) || cfg.oabs[0]; p.set('numeroOab', o.numero); p.set('ufOab', o.uf); }
    const res = await consultarFlex(p);
    const item = res.json && Array.isArray(res.json.items) ? res.json.items.find((i) => String(i.id) === id) : null;
    if (!item) return json({ ok: false, trecho: d.trecho, link: d.link, motivo: res.erro || (res.status !== 200 ? 'O Diário Oficial respondeu ' + res.status : 'O tribunal não mostra mais esta publicação.') });
    const texto = htmlParaTexto(item.texto);
    const sugT = sugerirPrazo(texto);
    return json({ ok: true, texto, link: d.link || item.link || '', sug: sugT, aud: sugerirAudiencia(texto), pc: pcDe(d, texto, sugT) });
  }
  return erro(404, 'not_found', 'Não encontrado.');
}
