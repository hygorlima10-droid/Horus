// Minutas guardadas (coleção `minutas`): o proprietário vê todas; o advogado só as que ele gerou (ou do processo dele); o estagiário não vê nem grava; cada um apaga as próprias.
// Banco semeado do grupo 'permissoes':  node test/rodar.mjs minutas-permissoes
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), caio = quem('caio');
const doc = (t) => ({ cid: 'c-x', clienteNome: 'Cliente ' + t, modelo: 'procuracao', titulo: 'Procuração', outros: [], f: { data: '2026-12-01' }, criadoEm: new Date().toISOString() });
for (const id of ['mt-dono', 'mt-ana']) await dono('DELETE', '/api/db/minutas/' + id);
let r = await dono('PUT', '/api/db/minutas/mt-dono', doc('do dono')); check(r.s === 200, 'o proprietário guarda uma minuta');
r = await ana('PUT', '/api/db/minutas/mt-ana', doc('da Ana')); check(r.s === 200, 'a advogada guarda a dela');
r = await caio('PUT', '/api/db/minutas/mt-caio', doc('do estagiário')); check(r.s === 403, 'o estagiário não guarda (403)');
r = await dono('GET', '/api/db/minutas'); const ids = (r.j.docs || []).map((d) => d.id);
check(r.s === 200 && ids.includes('mt-dono') && ids.includes('mt-ana'), 'o proprietário vê as duas');
const da = (r.j.docs || []).find((d) => d.id === 'mt-ana'), dd = (r.j.docs || []).find((d) => d.id === 'mt-dono');
check(!!da && !!da.data.criadoPor && !!dd && da.data.criadoPor !== dd.data.criadoPor, 'o servidor carimba quem gerou (autor diferente em cada uma)');
r = await ana('GET', '/api/db/minutas'); const ia = (r.j.docs || []).map((d) => d.id);
check(r.s === 200 && ia.includes('mt-ana') && !ia.includes('mt-dono'), 'a advogada vê só a dela');
r = await caio('GET', '/api/db/minutas'); check(r.s === 200 && (r.j.docs || []).length === 0, 'o estagiário não vê nenhuma');
r = await ana('PUT', '/api/db/minutas/mt-dono', { ...doc('invadida') }); check(r.s === 404 || r.s === 403, 'a advogada não altera a do proprietário (' + r.s + ')');
r = await ana('PUT', '/api/db/minutas/mt-ana', { ...doc('da Ana'), criadoPor: 'outra-pessoa', titulo: 'Contrato' }); check(r.s === 200, 'a advogada atualiza a própria');
r = await dono('GET', '/api/db/minutas'); const da2 = (r.j.docs || []).find((d) => d.id === 'mt-ana'); check(da2.data.criadoPor === da.data.criadoPor && da2.data.titulo === 'Contrato', 'o autor não muda, mesmo se o pedido tentar trocar');
r = await caio('DELETE', '/api/db/minutas/mt-ana'); check(r.s === 403 || r.s === 404, 'o estagiário não apaga (' + r.s + ')');
r = await ana('DELETE', '/api/db/minutas/mt-dono'); check(r.s === 403 || r.s === 404, 'a advogada não apaga a do proprietário (' + r.s + ')');
r = await ana('DELETE', '/api/db/minutas/mt-ana'); check(r.s === 200 || r.s === 204, 'a advogada apaga a própria, sem depender da permissão de excluir');
r = await dono('DELETE', '/api/db/minutas/mt-dono'); check(r.s === 200 || r.s === 204, 'o proprietário apaga a dele');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
