// Setas para andar entre as abas das fichas (processo e cliente), dispensar alertas da Central de atenção por 5 dias
// (some, volta depois de 5 dias, "Mostrar de novo") e audiência sem o campo "Assunto" (o título sai do tipo).
// Grupo 'principal':  node test/rodar.mjs abas-setas-dispensar
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.95' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86400000).toISOString().slice(0, 10);
const agora = new Date().toISOString();
const limpar = async () => {
  for (const c of ['minutas', 'atendimentos']) for (const d of (c === 'atendimentos' ? (await api('GET', '/api/atendimentos')).j.itens : (await api('GET', '/api/db/minutas')).j.docs) || []) { if (c === 'atendimentos' ? /TESTE-SD /.test(d.titulo || '') : /TESTE-SD /.test((d.data || {}).clienteNome || '')) await api('DELETE', c === 'atendimentos' ? '/api/atendimentos/' + d.id : '/api/db/minutas/' + d.id); }
  for (const c of ['casos', 'clientes']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-SD /.test(d.data.cliente || d.data.nome || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
const qual = { sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'casado', profissao: 'comerciante', cpf: '529.982.247-25', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Fazenda Exemplo', numero: 's/n', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' };
const NOME = 'TESTE-SD Maria Aparecida dos Santos Oliveira da Silva';
const idC = (await api('POST', '/api/db/clientes', { nome: NOME, telefone: '(64) 99999-0000', email: 'maria.aparecida@exemplo.com.br', pagador: 'cliente', obs: 'Cliente antiga, prefere WhatsApp.', arquivado: false, criadoEm: agora, atualizadoEm: agora, qual,
  notas: [{ id: 'n1', data: agora, texto: 'Ligou dizendo que paga na sexta', canal: 'ligacao' }], promessas: [{ id: 'p1', data: dia(-10), obs: 'pix até sexta', cumprida: false, criadoEm: agora }], cobrancas: [{ id: 'c1', data: dia(-5), valor: 2000, canal: 'whatsapp' }] })).j.id;
const caso = (extra) => ({ tipo: 'inicial', cliente: NOME, clienteIds: [idC], numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora, ...extra });
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação de Cobrança contra o Banco X', valorHonorarios: 6000, formaPagamento: 'parcelado', avista: null, parcelas: [{ numero: 1, valor: 2000, data: dia(-40), pago: true, dataRecebimento: dia(-40) }, { numero: 2, valor: 2000, data: dia(-12), pago: false }, { numero: 3, valor: 2000, data: dia(30), pago: false }] }));
const idCt = (await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação de Rescisão Contratual', valorHonorarios: 4000, formaPagamento: 'avista', avista: { data: dia(60), pago: false }, parcelas: null, doProcesso: true, contrato: true, minutaId: 'fa-m1' }))).j.id;
const mk = (id, extra) => api('PUT', '/api/db/minutas/' + id, { cid: idC, clienteNome: NOME, outros: [], outrosNomes: [], modelo: 'contrato', titulo: 'Contrato de honorários', processo: '', atendimentoId: '', f: { data: dia(0), acao: 'Ação de Rescisão Contratual' }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: agora, atualizadoEm: agora, geradoEm: agora, geradas: 1, ...extra });
await mk('fa-m1', {}); await mk('fa-m2', { f: { data: dia(0), acao: 'Ação sem cadastro de honorários' } });
await api('POST', '/api/db/minutas/fa-m3', {}).catch(() => { });
await api('PUT', '/api/db/minutas/fa-m3', { cid: idC, clienteNome: NOME, outros: [], outrosNomes: [], modelo: 'procuracao', titulo: 'Procuração', processo: '', atendimentoId: '', f: { data: dia(0) }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: agora, atualizadoEm: agora, geradoEm: agora, geradas: 1 });
await api('POST', '/api/atendimentos', { titulo: 'TESTE-SD Consulta sobre o contrato', clienteId: idC });
const N = '5442775-02.2025.8.09.0025';
await api('POST', '/api/db/processos', { numero: N, partes: 'TESTE-SD Autor x Réu', orgao: 'TJGO · Caldas Novas - 3ª Vara Criminal', clienteIds: [idC], honorarios: 'sem', arquivado: false, origem: 'manual', criadoEm: agora });
const br = await chromium.launch(); const erros = [];
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' });
const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, x => x.abort());
await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await p.goto(B + '/'); await p.fill('input[name=senha]', SENHA); await p.click('button[type=submit]'); await p.waitForTimeout(3500);

// 1) setas nas abas da ficha do cliente (celular: não cabem as 8 abas)
await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idC); await p.waitForTimeout(1800);
const seta = (ap, l) => p.evaluate(({ ap, l }) => { const b = document.querySelector(ap + ' .md-aseta[data-lado="' + l + '"]'); return !!b && !b.hidden && b.offsetParent !== null; }, { ap, l });
const rol = (ap) => p.evaluate((ap) => document.querySelector(ap + ' .md-abas').scrollLeft, ap);
await p.waitForTimeout(300);
check(await seta('#pfAbas', 'd') && !(await seta('#pfAbas', 'e')), 'ficha do cliente: no começo só aparece a seta para a direita');
if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/sd-ficha.png' });
const aba0 = await p.locator('#pfAbas [role=tab][aria-selected=true]').innerText();
await p.click('#pfAbas .md-aseta[data-lado="d"]'); await p.waitForTimeout(700);
check(await rol('#pfAbas') > 20 && await seta('#pfAbas', 'e'), 'tocar na seta da direita rola as abas e mostra a seta da esquerda');
check((await p.locator('#pfAbas [role=tab][aria-selected=true]').innerText()) === aba0, 'a seta só anda; a aba aberta continua a mesma');
for (let i = 0; i < 4; i++) { if (!(await seta('#pfAbas', 'd'))) break; await p.click('#pfAbas .md-aseta[data-lado="d"]'); await p.waitForTimeout(600); }
check(!(await seta('#pfAbas', 'd')) && await seta('#pfAbas', 'e'), 'no fim das abas a seta da direita some');
await p.click('#pfAbas .md-aseta[data-lado="e"]'); await p.waitForTimeout(700);
check(await seta('#pfAbas', 'd'), 'a seta da esquerda volta para trás (e a da direita reaparece)');
await p.click('#pfAbas [data-v="dados"]'); await p.waitForTimeout(400);
check(await p.locator('#perfilBody .prp.on[data-pn="dados"]').count() === 1, 'depois de usar as setas, tocar numa aba ainda a abre');
await p.keyboard.press('Escape'); await p.evaluate(() => { document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')); });

// 2) setas na ficha do processo
await p.evaluate((n) => window.__horusTeste.prAbrir(n), N.replace(/\D/g, '')); await p.waitForTimeout(1500);
check(await p.locator('#prAbas .md-abas').count() === 1, 'a ficha do processo abriu com a barra de abas');
check(await seta('#prAbas', 'd') && !(await seta('#prAbas', 'e')), 'ficha do processo: seta para a direita no começo');
await p.click('#prAbas .md-aseta[data-lado="d"]'); await p.waitForTimeout(700);
check(await rol('#prAbas') > 20 && await seta('#prAbas', 'e'), 'ficha do processo: a seta rola as abas');
const rotulos = await p.locator('#prAbas [role=tab]').allInnerTexts();
check(rotulos.length >= 6, 'a ficha do processo tem várias abas: ' + rotulos.map(x => x.replace(/\s+/g, ' ')).join(' | '));
await p.evaluate(() => { document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')); });

// 3) dispensar alerta da Central de atenção
await p.reload(); await p.waitForTimeout(3500);
const nAlertas = () => p.evaluate(() => document.querySelectorAll('#atencaoLista .up-chip, #atencaoLista .stall-chip').length);
const nBot = () => p.locator('#atencaoLista .pa-soneca').count();
const n0 = await nAlertas();
check(n0 >= 1 && await nBot() === n0, 'a Central tem ' + n0 + ' alerta(s) e cada um tem o botão "Dispensar por 5 dias"');
if (process.env.FOTOS) { await p.evaluate(() => document.getElementById('atencaoSection').scrollIntoView()); await p.waitForTimeout(300); await p.screenshot({ path: process.env.FOTOS + '/sd-central.png' }); }
const textoAlerta = await p.locator('#atencaoLista .pa-soneca').first().innerText();
check(/5 dias/.test(textoAlerta), 'o botão diz o prazo: ' + textoAlerta);
const chave = await p.locator('#atencaoLista .pa-soneca').first().getAttribute('data-pa-soneca');
await p.locator('#atencaoLista .pa-soneca').first().click(); await p.waitForTimeout(500);
const n1 = await nAlertas();
check(n1 === n0 - 1, 'dispensar tira o alerta da lista (' + n0 + ' → ' + n1 + ')');
check(!(await p.locator('#atencaoLista .pa-soneca[data-pa-soneca="' + chave + '"]').count()), 'o alerta dispensado não aparece mais');
check(await p.evaluate(() => /dispensado/.test(document.getElementById('atencaoDisp').innerText)), 'aparece "1 alerta dispensado · Mostrar de novo"');
const salvo = await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('horus.central.dispensados.v1')); return JSON.parse(localStorage.getItem(k) || '{}'); });
const ate = salvo[chave], esperado = dia(5);
check(ate === esperado, 'fica dispensado até ' + esperado + ' (5 dias): ' + ate);
await p.reload(); await p.waitForTimeout(3500);
check(await nAlertas() === n1, 'depois de recarregar o alerta continua dispensado');
// passados os 5 dias, ele volta
await p.evaluate((k) => { const kk = Object.keys(localStorage).find(x => x.startsWith('horus.central.dispensados.v1')); const o = JSON.parse(localStorage.getItem(kk)); o[k] = new Date(Date.now() - 3 * 3600e3 - 86400000).toISOString().slice(0, 10); localStorage.setItem(kk, JSON.stringify(o)); }, chave);
await p.reload(); await p.waitForTimeout(3500);
check(await nAlertas() === n0, 'passados os 5 dias o alerta volta sozinho');
// botão que nasce vazio e ganha texto depois ("Ver todos (N)" do Início) não pode ficar do tamanho de um botão de ícone
{ const larg = await p.evaluate(async () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-text'; document.getElementById('atencaoSection').appendChild(b); await new Promise(r => setTimeout(r, 200)); b.textContent = 'Ver todos (23)'; await new Promise(r => setTimeout(r, 300)); const w = b.getBoundingClientRect().width, t = b.getAttribute('data-bt'); b.remove(); return { w, t }; });
  check(larg.w > 80 && larg.t !== 'ic', '"Ver todos (N)" (botão que nasce vazio) tem a largura do texto, não a de um botão de ícone: ' + JSON.stringify(larg)); }
// "Mostrar de novo"
await p.locator('#atencaoLista .pa-soneca').first().click(); await p.waitForTimeout(500);
await p.click('[data-pa-soneca-voltar]'); await p.waitForTimeout(500);
check(await nAlertas() === n0, '"Mostrar de novo" devolve os alertas dispensados');
// clicar no botão não abre o alerta
await p.locator('#atencaoLista .pa-soneca').first().click(); await p.waitForTimeout(500);
check(await p.evaluate(() => !document.querySelector('.overlay.show')) , 'dispensar não abre a ficha do alerta');

// 4) audiência sem "Assunto"
await p.reload(); await p.waitForTimeout(3000);
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('[data-tab],[data-aba],.nav-item,button')).find(x => /^\s*Agenda\s*$/.test(x.innerText || '')); if (b) b.click(); });
await p.waitForTimeout(1200);
await p.click('[data-ag="novo"]'); await p.waitForTimeout(400);
await p.click('[data-age="tipo"][data-v="audiencia"]'); await p.waitForTimeout(300);
check(await p.evaluate(() => { const b = document.getElementById('age_tit_box'); return !!b && getComputedStyle(b).display === 'none'; }), 'audiência: o campo "Assunto" não aparece');
check(await p.evaluate(() => getComputedStyle(document.getElementById('age_aud_box')).display !== 'none'), 'audiência: Tipo e Modalidade continuam na ficha');
await p.click('[data-age="tipo"][data-v="prazo"]'); await p.waitForTimeout(300);
check(await p.evaluate(() => getComputedStyle(document.getElementById('age_tit_box')).display !== 'none'), 'prazo: o campo da peça continua aparecendo');
await p.click('[data-age="tipo"][data-v="audiencia"]'); await p.waitForTimeout(300);
await p.fill('#age_data', dia(9)); await p.selectOption('#age_audtipo', 'Conciliação'); await p.selectOption('#age_mod', 'online').catch(() => { });
await p.click('[data-age="salvar"]'); await p.waitForTimeout(1200);
const ag = (await api('GET', '/api/db/agenda')).j.docs.map(d => d.data).find(d => d.tipo === 'audiencia' && d.data === dia(9));
check(ag && ag.titulo === 'Audiência de conciliação' && ag.audTipo === 'Conciliação', 'salva sem pedir assunto; o título sai do tipo: ' + (ag && ag.titulo));
await p.click('[data-ag="novo"]'); await p.waitForTimeout(400);
await p.click('[data-age="tipo"][data-v="audiencia"]'); await p.waitForTimeout(300);
await p.fill('#age_data', dia(10)); await p.click('[data-age="salvar"]'); await p.waitForTimeout(1200);
const ag2 = (await api('GET', '/api/db/agenda')).j.docs.map(d => d.data).find(d => d.tipo === 'audiencia' && d.data === dia(10));
check(ag2 && ag2.titulo === 'Audiência', 'sem tipo informado, o título fica só "Audiência": ' + (ag2 && ag2.titulo));

for (const d of (await api('GET', '/api/db/agenda')).j.docs || []) if (/^Audiência/.test(d.data.titulo || '') && [dia(9), dia(10)].includes(d.data.data)) await api('DELETE', '/api/db/agenda/' + d.id);
for (const c of ['casos', 'clientes', 'processos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-SD /.test(d.data.cliente || d.data.nome || d.data.partes || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
check(erros.length === 0, 'sem erros na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close();
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
