// Índices oficiais da atualização monetária (src/indices-atualizacao.js): leitura das séries do Banco Central, primeira busca (histórico inteiro), buscas seguintes (só os meses recentes,
// juntando ao que já está guardado), falha de uma série sem derrubar as outras e a rota.   node test/rodar.mjs indices-atualizacao
import http from 'node:http';
import { lerSerie, buscarAtualizacao, atualizacaoAtual, lerAtualizacao, atualizacaoRotas, SERIES } from '../src/indices-atualizacao.js';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
{
  const l = lerSerie([{ data: '01/10/2026', valor: '0.35' }, { data: '01/09/2026', valor: '-0.25' }, { data: 'x', valor: '1' }, { data: '01/08/2026', valor: 'abc' }, { data: '01/07/2026', valor: '900' }, { data: '01/06/2026', valor: '0.0000' }]);
  check(l['2026-10'] === 0.35 && l['2026-09'] === -0.25 && l['2026-06'] === 0 && Object.keys(l).length === 3, 'lê mês e variação (inclusive negativa e zero); linha ruim ou absurda é ignorada');
  check(lerSerie([{ data: '01/01/2026', valor: '1621.00' }], 1e7)['2026-01'] === 1621 && Object.keys(lerSerie([{ data: '01/01/2026', valor: '1621.00' }])).length === 0, 'o limite de 400% vale para índices; o salário mínimo tem o limite dele');
  check(Object.keys(lerSerie({ erro: 1 })).length === 0 && Object.keys(lerSerie(null)).length === 0, 'resposta que não é lista não derruba');
}
{
  const docs = new Map();
  const env = { DB: { prepare(sql) { return { bind(...a) { return { async first() { const r = docs.get(a[0] + '|' + a[1]); return r ? { dados: r } : null; }, async run() { docs.set(a[0] + '|' + a[1], a[2]); return {}; } }; } }; } } };
  const pedidos = []; let quebrar = null;
  const srv = http.createServer((q, r) => {
    pedidos.push(q.url); r.setHeader('content-type', 'application/json');
    const cod = Number((/sgs\.(\d+)/.exec(q.url) || [])[1]);
    if (cod === quebrar) { r.statusCode = 500; return r.end('x'); }
    const ini = /dataInicial=(\d\d)\/(\d\d)\/(\d{4})/.exec(q.url), dados = [];
    const a0 = Number(ini[3]), m0 = Number(ini[2]); let y = a0, m = m0;
    for (let i = 0; i < 400 && (y < 2026 || (y === 2026 && m <= 10)); i++) { dados.push({ data: '01/' + String(m).padStart(2, '0') + '/' + y, valor: cod === 1619 ? '1621.00' : String((cod % 10) / 10 + m / 100) }); if (++m > 12) { m = 1; y++; } }
    r.end(JSON.stringify(dados));
  });
  await new Promise((ok) => srv.listen(8894, '127.0.0.1', ok));
  env.BCB_URL = 'http://127.0.0.1:8894';
  let d = await buscarAtualizacao(env);
  const ks = Object.keys(SERIES);
  check(ks.every((k) => d.series[k] && Object.keys(d.series[k]).length > 0) && Object.keys(d.erros).length === 0, 'primeira busca: guarda as ' + ks.length + ' séries');
  check(pedidos.filter((u) => /dataInicial=01\/07\/1994/.test(u)).length === ks.length - 1 && pedidos.some((u) => /sgs\.29543.*dataInicial=01\/09\/2024/.test(u)), 'primeira busca: histórico desde jul/1994 (a taxa legal, desde set/2024)');
  check(Object.keys(d.series.ipca).length > 380 && d.series.ipca['1994-07'] !== undefined && d.series.ipca['2026-10'] !== undefined, 'o IPCA vai de 07/1994 a 10/2026');
  check((await lerAtualizacao(env)).series.ipca['2026-10'] === d.series.ipca['2026-10'], 'o que foi buscado fica no banco');
  check(d.series.salminimo['2026-10'] === 1621 && !d.erros.salminimo, 'o salário mínimo (em reais, 1.621,00) também é guardado, sem cair no limite dos percentuais');
  const n = pedidos.length; await atualizacaoAtual(env, false);
  check(pedidos.length === n, 'sem forçar, dados de hoje não são buscados de novo');
  pedidos.length = 0; await atualizacaoAtual(env, true);
  check(pedidos.length === ks.length && pedidos.every((u) => !/dataInicial=01\/07\/1994/.test(u)), 'forçando, busca só os meses recentes (não o histórico inteiro)');
  quebrar = 433; pedidos.length = 0; d = await buscarAtualizacao(env);
  check(d.erros.ipca && !d.erros.inpc && d.series.ipca['1994-07'] !== undefined && d.series.inpc['2026-10'] !== undefined, 'uma série fora do ar: guarda o erro e MANTÉM o que já tinha; as outras seguem');
  const m = pedidos.length; await atualizacaoAtual(env, false);
  check(pedidos.length === m, 'depois de uma falha, não fica tentando a cada abertura (espera ~1 hora)');
  const r = await atualizacaoRotas(new Request('http://x/api/indices-atualizacao'), env), j = await r.json();
  check(r.status === 200 && j.series.ipca['2026-10'] !== undefined && j.erros.ipca, 'a rota devolve as séries e os erros');
  check((await atualizacaoRotas(new Request('http://x/api/indices-atualizacao', { method: 'POST' }), env)).status === 405, 'a rota é só de leitura');
  srv.close();
}
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
