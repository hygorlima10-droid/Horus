// Fase F: segurança dos honorários de contrato. Registro de ações e lixeira com o nome certo ("Contrato de honorários"), a lixeira devolve o registro idêntico (ligação com a minuta inclusive),
// e o backup/restauração do app leva as minutas, o escritório e as ligações contrato ↔ honorários (minutaId / casoId).
// Grupo 'principal':  node test/rodar.mjs fase-f-seguranca
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.97' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async x => ({ s: x.status, j: await x.json().catch(() => ({})) }));
const agora = new Date().toISOString();
const caso = (extra) => ({ tipo: 'inicial', cliente: 'TESTE-FF Cliente', clienteIds: [], nomeAcao: 'Ação de teste', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', valorHonorarios: 1000, formaPagamento: 'avista', avista: { data: '2027-03-01', pago: false }, parcelas: null, observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora, ...extra });
const reg = async () => (await f('GET', '/api/auditoria')).j.itens || [];
const lix = async () => (await f('GET', '/api/lixeira')).j.itens || [];
for (const c of ['casos', 'minutas', 'escritorio']) for (const d of (await f('GET', '/api/db/' + c)).j.docs || []) if (c !== 'casos' || /TESTE-FF /.test(d.data.cliente || '')) if (c === 'casos' || /TESTE-FF|ff-/.test(d.id + JSON.stringify(d.data).slice(0, 200))) await f('DELETE', '/api/db/' + c + '/' + d.id);
await f('POST', '/api/lixeira/esvaziar', {});

console.log('\n— nome certo no registro de ações e na lixeira');
const ct = (await f('POST', '/api/db/casos', caso({ nomeAcao: 'Contrato do teste', doProcesso: true, contrato: true, minutaId: 'ff-m1' }))).j.id;
const av = (await f('POST', '/api/db/casos', caso({ nomeAcao: 'Honorários avulsos', doProcesso: true }))).j.id;
const ini = (await f('POST', '/api/db/casos', caso({ nomeAcao: 'Inicial comum' }))).j.id;
const rot = async (id) => ((await reg()).find(x => x.id === id) || {}).rotulo;
check(await rot(ct) === 'Contrato de honorários' && await rot(av) === 'Honorários do processo' && await rot(ini) === 'Inicial', 'o registro de ações chama de "Contrato de honorários", "Honorários do processo" e "Inicial" cada um pelo nome (' + [await rot(ct), await rot(av), await rot(ini)].join(' | ') + ')');
const antes = (await f('GET', '/api/db/casos')).j.docs.find(d => d.id === ct).data;
await f('DELETE', '/api/db/casos/' + ct);
const it = (await lix()).find(x => x.id === ct);
check(!!it && it.rotulo === 'Contrato de honorários', 'apagar o contrato: a lixeira o chama de "Contrato de honorários" (' + (it && it.rotulo) + ')');
const rs = await f('POST', '/api/lixeira/restaurar', { chave: it.chave });
const volta = (await f('GET', '/api/db/casos')).j.docs.find(d => d.id === ct);
check(rs.j.ok && volta && volta.data.minutaId === 'ff-m1' && volta.data.contrato === true && volta.data.doProcesso === true && JSON.stringify(volta.data) === JSON.stringify(antes), 'restaurar da lixeira devolve o registro idêntico, com a ligação à minuta (minutaId) e as marcas de contrato');

console.log('\n— quem atualizou pelo contrato fica registrado');
await f('PUT', '/api/db/casos/' + ct, { ...antes, valorHonorarios: 1200, alteradoVia: 'contrato (minuta)' });
const ult = (await reg()).find(x => x.id === ct && x.op === 'alterou');
check(!!ult && (ult.mud || []).some(m => m.c === 'alteradoVia' && /contrato/.test(m.d)) && (ult.mud || []).some(m => m.c === 'valorHonorarios'), 'a alteração pelo contrato aparece no registro de ações, com o valor e a origem "contrato (minuta)"');

console.log('\n— backup e restauração do app mantêm as ligações');
await f('PUT', '/api/db/minutas/ff-m1', { cid: 'x', clienteNome: 'TESTE-FF Cliente', outros: [], outrosNomes: [], modelo: 'contrato', titulo: 'Contrato de honorários', processo: '', atendimentoId: '', casoId: ct, f: { data: '2026-12-02', acao: 'Contrato do teste' }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: agora, atualizadoEm: agora, geradoEm: agora, geradas: 1 });
await f('PUT', '/api/db/escritorio/ff-firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(64) 3513-1414' });
const dia = (await f('POST', '/api/backups/agora')).j.dia; const arq = (await f('GET', '/api/backups/' + dia)).j;
const cArq = (arq.casos || []).find(c => c.id === ct), mArq = (arq.minutas || []).find(m => m.id === 'ff-m1');
check(!!cArq && cArq.minutaId === 'ff-m1' && cArq.contrato === true && !!mArq && mArq.casoId === ct && Array.isArray(arq.escritorio) && arq.escritorio.some(e => e.id === 'ff-firma'), 'o arquivo de backup traz o contrato (minutaId), a minuta (casoId) e o cadastro do escritório');
await f('DELETE', '/api/db/casos/' + ct); await f('DELETE', '/api/db/minutas/ff-m1'); await f('DELETE', '/api/db/escritorio/ff-firma');
check(!(await f('GET', '/api/db/casos')).j.docs.some(d => d.id === ct) && !(await f('GET', '/api/db/minutas')).j.docs.some(d => d.id === 'ff-m1'), 'depois de apagar tudo, o contrato e a minuta não existem mais');
const ap = await f('POST', '/api/restaurar/aplicar', { confirmar: true, arquivo: arq });
const c2 = (await f('GET', '/api/db/casos')).j.docs.find(d => d.id === ct), m2 = (await f('GET', '/api/db/minutas')).j.docs.find(d => d.id === 'ff-m1'), e2 = (await f('GET', '/api/db/escritorio')).j.docs.find(d => d.id === 'ff-firma');
check(ap.j.ok && !!c2 && c2.data.minutaId === 'ff-m1' && !!m2 && m2.data.casoId === ct && !!e2, 'restaurar o backup devolve o contrato, a minuta e o escritório, com a ligação intacta (' + JSON.stringify(ap.j).slice(0, 120) + ')');
for (const id of [ct, av, ini]) await f('DELETE', '/api/db/casos/' + id); await f('DELETE', '/api/db/minutas/ff-m1'); await f('DELETE', '/api/db/escritorio/ff-firma');
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
