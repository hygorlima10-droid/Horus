// Contrato de honorários cadastrado (registro só de honorários, fora da aba Iniciais): quem cadastra, quem vê e quem registra pagamento.
// Estagiária cadastra; advogado vinculado (que consta nos responsáveis) registra pagamento; quem não está no registro nem o enxerga; estagiária não marca pagamento.
// Grupo 'permissoes':  node test/rodar.mjs honorarios-contrato-permissoes
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), bruno = quem('bruno'), caio = quem('caio');
const agora = new Date().toISOString();
const base = (extra) => ({ tipo: 'inicial', cliente: 'TESTE-HP Cliente', nomeAcao: 'Contrato de teste', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', valorHonorarios: 200, formaPagamento: 'parcelado', avista: null, observacoes: '', concluido: false, doProcesso: true, contrato: true, minutaId: 'm-hp', criadoEm: agora, atualizadoEm: agora, advogados: [{ oab: '11111/GO', nome: 'Ana' }], parcelas: [{ numero: 1, valor: 100, data: '2026-12-10', pago: false }, { numero: 2, valor: 100, data: '2027-01-10', pago: false }], ...extra });
for (const d of (await dono('GET', '/api/db/casos')).j.docs || []) if (/TESTE-HP /.test(d.data.cliente || '')) await dono('DELETE', '/api/db/casos/' + d.id);

const c1 = await caio('POST', '/api/db/casos', base({}));
check(c1.s === 200 && !!c1.j.id, 'a estagiária cadastra os honorários de um contrato');
const id = c1.j.id;
const marca = (p) => ({ ...base({}), parcelas: [{ numero: 1, valor: 100, data: '2026-12-10', pago: true, dataRecebimento: '2026-12-10', recebidoEm: '2026-12-10T10:00:00Z' }, { numero: 2, valor: 100, data: '2027-01-10', pago: false }] });
check((await caio('PUT', '/api/db/casos/' + id, marca())).s === 403, 'a estagiária NÃO registra pagamento nele');
check((await bruno('GET', '/api/db/casos')).j.docs.every((d) => d.id !== id), 'o advogado que não está no registro nem o enxerga');
check((await bruno('PUT', '/api/db/casos/' + id, marca())).s !== 200, 'e não registra pagamento nele');
check((await ana('GET', '/api/db/casos')).j.docs.some((d) => d.id === id), 'a advogada vinculada enxerga o contrato');
check((await ana('PUT', '/api/db/casos/' + id, marca())).s === 200, 'a advogada vinculada REGISTRA o pagamento');
const dep = (await dono('GET', '/api/db/casos')).j.docs.find((d) => d.id === id);
check(dep && dep.data.parcelas[0].pago === true && dep.data.contrato === true && dep.data.doProcesso === true, 'o pagamento ficou gravado e o registro continua sendo contrato');

// a tela: a estagiária vê a seção Honorários e não vê o botão de registrar pagamento
const cli = (await dono('POST', '/api/db/clientes', { nome: 'TESTE-HP Cliente', telefone: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [] })).j.id;
await dono('PUT', '/api/db/casos/' + id, { ...dep.data, clienteIds: [cli], parcelas: [{ numero: 1, valor: 100, data: '2026-12-10', pago: false }, { numero: 2, valor: 100, data: '2027-01-10', pago: false }] });
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addCookies([{ name: 'sessao', value: TOK.caio, url: B }]);
const p = await ctx.newPage(); await p.route(/fonts\./, (r) => r.abort());
await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000);
await p.evaluate((i) => window.__horusTeste.abrirPerfilCliente(i), cli); await p.waitForTimeout(1200);
const v = await p.evaluate(() => { const s = document.querySelector('#perfilBody [data-pn="hon"]'), b = document.querySelector('#perfilBody .hn-card [data-pf="docbaixa"]'); return { sec: !!s && /Contrato de teste/.test(s.innerText), cards: document.querySelectorAll('#perfilBody .hn-card').length, bt: b ? getComputedStyle(b).display : 'sem' }; });
check(v.sec && v.cards === 1, 'a estagiária vê a seção Honorários com o contrato na ficha do cliente');
check(v.bt === 'none' || v.bt === 'sem', 'e o botão "Registrar pagamento" não aparece para ela (' + v.bt + ')');
check(await p.locator('#perfilBody .hn-card [data-pf="doccobrar"]').count() === 0 && await p.locator('#perfilBody .pf-acts [data-pf="cobrar"]').count() === 0, 'a estagiária também não tem o botão "Cobrar" (nem no cartão nem no cabeçalho)');
// permissão "ver totais": a estagiária (sem ela, por padrão) não vê os totais na ficha; a advogada (com ela, por padrão) vê
const sem = await p.evaluate(() => ({ kpis: document.querySelectorAll('#perfilBody .pr-kpis').length, resumoTot: document.querySelectorAll('#perfilBody .cli-resumo').length, resumoTxt: document.querySelector('#perfilBody [data-pn="resumo"]').innerText }));
const aten = (sem.resumoTxt.split(/próximos passos/i)[0] || '');
check(sem.kpis === 0 && sem.resumoTot === 0 && !/R\$/.test(aten), 'sem a permissão de ver totais, a estagiária não vê os números do cabeçalho, os 4 totais nem valores no "Precisa de atenção" (' + JSON.stringify({ k: sem.kpis, r: sem.resumoTot, a: aten.replace(/\s+/g, ' ').slice(0, 120) }) + ')');
check(v.cards === 1, 'mas vê o cartão do honorário que ela lançou');
const cA = await br.newContext({ viewport: { width: 390, height: 844 } }); await cA.addCookies([{ name: 'sessao', value: TOK.ana, url: B }]);
const pa = await cA.newPage(); await pa.route(/fonts\./, (r) => r.abort()); await pa.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await pa.goto(B + '/'); await pa.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await pa.waitForTimeout(3000);
await pa.evaluate((i) => window.__horusTeste.abrirPerfilCliente(i), cli); await pa.waitForTimeout(1200);
check(await pa.evaluate(() => document.querySelectorAll('#perfilBody .pr-kpis').length) === 1 && /A receber/i.test(await pa.evaluate(() => (document.querySelector('#perfilBody .pr-kpis') || {}).innerText || '')), 'a advogada (com a permissão por padrão) vê os números do cabeçalho');
await br.close();
await dono('DELETE', '/api/db/casos/' + id); await dono('DELETE', '/api/db/clientes/' + cli);
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
