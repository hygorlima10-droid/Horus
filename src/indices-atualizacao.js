/* Índices oficiais da ATUALIZAÇÃO MONETÁRIA (aba "Atualização"), buscados sozinhos no Banco Central (SGS) e guardados em docs('_indices', 'atualizacao').
   Séries mensais em % ao mês, desde jul/1994 (Plano Real): IPCA, INPC, IGP-M, IGP-DI, IPCA-15, IPCA-E, Selic acumulada, TR e a TAXA LEGAL (Selic − IPCA, art. 406 do Código Civil, a partir de set/2024).
   Primeira vez: busca o histórico inteiro de cada série (uma chamada por série); depois, só os últimos meses, juntando ao que já está guardado.
   Cada série falha sozinha: se uma não responde, as outras seguem e o que já estava guardado é mantido. Atualizado pelo robô diário (cron) e, na hora, quando alguém abre a aba com os dados velhos. */
const COL = '_indices', ID = 'atualizacao';
const TTL_OK = 20 * 3600e3, TTL_ERRO = 3600e3, RECENTES = 14;   // meses buscados nas atualizações seguintes
export const SERIES = { ipca: 433, inpc: 188, igpm: 189, igpdi: 190, ipca15: 7478, ipcae: 10764, selic: 4390, tr: 7811, taxalegal: 29543, salminimo: 1619 };   // salminimo: valor do salário mínimo em reais (pensão alimentícia), não percentual
const INICIO = { taxalegal: '01/09/2024' };
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const get = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };

/* BCB devolve [{data: "01/10/2026", valor: "0.35"}]: vira { "2026-10": 0.35 } */
export function lerSerie(linhas, limite = 400) {
  const o = {};
  for (const x of Array.isArray(linhas) ? linhas : []) {
    const m = /^\d{2}\/(\d{2})\/(\d{4})$/.exec((x && x.data) || ''), v = Number(x && x.valor);
    if (m && isFinite(v) && v > -50 && v < limite) o[m[2] + '-' + m[1]] = v;
  }
  return o;
}
export async function lerAtualizacao(env) {
  const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL, ID).first();
  return r ? JSON.parse(r.dados) : { series: {} };
}
const gravar = (env, d) => env.DB.prepare('INSERT INTO docs (colecao, id, dados, atualizado) VALUES (?, ?, ?, ?) ON CONFLICT(colecao, id) DO UPDATE SET dados = excluded.dados, atualizado = excluded.atualizado').bind(COL, ID, JSON.stringify(d), new Date().toISOString()).run();
const dmy = (d) => String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear();

export async function buscarAtualizacao(env) {
  const d = await lerAtualizacao(env), agora = new Date(), erros = {}, bcb = (env.BCB_URL || 'https://api.bcb.gov.br').replace(/\/$/, '');
  d.series = d.series || {};
  const hoje = dmy(agora), recente = dmy(new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - RECENTES, 1)));
  await Promise.all(Object.keys(SERIES).map(async (k) => {
    try {
      const tem = d.series[k] && Object.keys(d.series[k]).length > 12, ini = tem ? recente : (INICIO[k] || '01/07/1994');
      const novos = lerSerie(await get(`${bcb}/dados/serie/bcdata.sgs.${SERIES[k]}/dados?formato=json&dataInicial=${ini}&dataFinal=${hoje}`), k === 'salminimo' ? 1e7 : 400);
      if (!Object.keys(novos).length) throw new Error('resposta sem dados');
      d.series[k] = Object.assign({}, d.series[k] || {}, novos);
    } catch (e) { erros[k] = String((e && e.message) || e).slice(0, 120); }
  }));
  d.atualizadoEm = Object.keys(erros).length < Object.keys(SERIES).length ? agora.toISOString() : d.atualizadoEm || null;
  d.tentativaEm = agora.toISOString(); d.erros = erros;
  await gravar(env, d);
  return d;
}
const precisa = (d) => { const t = Date.parse(d.tentativaEm || ''); if (!t) return true; return Date.now() - t > (d.erros && Object.keys(d.erros).length ? TTL_ERRO : TTL_OK); };
export async function atualizacaoAtual(env, forcar) {
  const d = await lerAtualizacao(env);
  const faltam = Object.keys(SERIES).some((k) => !(d.series && d.series[k] && Object.keys(d.series[k]).length) && !(d.erros && d.erros[k]));   // série nova (ex.: salário mínimo) que ainda não foi buscada
  if (forcar || faltam || precisa(d)) { try { return await buscarAtualizacao(env); } catch (e) { console.error('índices da atualização', e); } }
  return d;
}
export async function atualizacaoRotas(request, env) {
  if (request.method !== 'GET') return json({ error: 'method', mensagem: 'Só leitura.' }, 405);
  const forcar = new URL(request.url).searchParams.get('atualizar') === '1', d = await atualizacaoAtual(env, forcar);
  return json({ series: d.series || {}, atualizadoEm: d.atualizadoEm || null, erros: d.erros || {} });
}
