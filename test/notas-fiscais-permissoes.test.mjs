// Notas fiscais (fase 1): a coleção notasFiscais é só do proprietário. Advogado e estagiário recebem 403 em tudo.  node test/rodar.mjs notas-fiscais-permissoes
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) {} return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), caio = quem('caio');

console.log('\n— o proprietário grava, lê e apaga');
const doc = { rk: 'c1|parcela|1|2026-12-10|100000', status: 'emitida', numero: '15', valor: 1000, cliente: 'Cliente de Teste', data: '2026-12-10', envios: [] };
check((await dono('PUT', '/api/db/notasFiscais/r-teste1', doc)).s === 200, 'proprietário grava uma nota');
check((await dono('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'Advogado de Teste', cnpj: '11.222.333/0001-81', assinatura: 'a1' } })).s === 200, 'proprietário grava a configuração');
const l = await dono('GET', '/api/db/notasFiscais');
check(l.s === 200 && l.j.docs.map((d) => d.id).sort().join(',') === 'cfg,r-teste1', 'proprietário lê as duas');
check((await dono('PUT', '/api/db/notasFiscais/r-teste2', { ...doc, status: 'dispensada', motivo: 'sem-servico' })).s === 200, 'proprietário grava uma dispensa');

console.log('\n— advogada e estagiário: tudo fechado (403)');
for (const [nome, u] of [['advogada', ana], ['estagiário', caio]]) {
  check((await u('GET', '/api/db/notasFiscais')).s === 403, nome + ' não lista as notas');
  check((await u('GET', '/api/db/notasFiscais/r-teste1')).s === 403, nome + ' não abre uma nota');
  check((await u('GET', '/api/db/notasFiscais/cfg')).s === 403, nome + ' não abre a configuração (CNPJ, assinatura)');
  check((await u('PUT', '/api/db/notasFiscais/r-x', doc)).s === 403, nome + ' não grava nota');
  check((await u('POST', '/api/db/notasFiscais', doc)).s === 403, nome + ' não cria nota');
  check((await u('DELETE', '/api/db/notasFiscais/r-teste1')).s === 403, nome + ' não apaga nota');
  check((await u('POST', '/api/lote', { ops: [{ acao: 'gravar', colecao: 'notasFiscais', id: 'r-y', dados: doc }] })).s === 403, nome + ' não grava nota pelo lote');
}
check((await dono('GET', '/api/db/notasFiscais')).j.docs.some((d) => d.id === 'r-teste1'), 'a nota continua lá depois das tentativas');

console.log('\n— backup e rótulo');
const bk = await dono('GET', '/api/backup');
check(bk.s === 200 && bk.j && JSON.stringify(bk.j).includes('"notasFiscais"'), 'o backup do proprietário inclui as notas fiscais');
check((await ana('GET', '/api/backup')).s === 403, 'advogada não baixa o backup');

console.log('\n— limpeza');
check((await dono('DELETE', '/api/db/notasFiscais/r-teste1')).s === 200 && (await dono('DELETE', '/api/db/notasFiscais/r-teste2')).s === 200 && (await dono('DELETE', '/api/db/notasFiscais/cfg')).s === 200, 'proprietário apaga');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
