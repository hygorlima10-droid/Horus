// Testa o menu lateral enxuto e a aba Configurações: grupos do menu, itens que saíram do menu, linhas da aba abrindo as telas de antes,
// e a Cobrança de clientes separada do Relatório do Murilo.
// Suba antes (banco novo):
//   npx wrangler d1 execute controle-juridico --local --persist-to /tmp/dev-data-pub --file schema.sql
//   npx wrangler dev --local --persist-to /tmp/dev-data-pub --var SENHA:senha-de-teste-123 --port 8812
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.54' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
await fetch(B + '/api/db/config/backup', { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ ultimoEm: new Date().toISOString() }) });
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { /* sem armazenamento */ } });
const page = await ctx.newPage(); const erros = []; page.on('pageerror', x => erros.push(x.message)); await page.route(/fonts\./, x => x.abort());
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const vis = s => page.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0; }, s);
const t = s => page.evaluate(s => (document.querySelector(s) || {}).innerText || '', s);
await page.click('#menuBtn'); await page.waitForTimeout(500);
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/cfg-menu.png' });
const itens = await page.evaluate(() => Array.from(document.querySelectorAll('#drawer .dr-nav > *')).filter(e => e.getClientRects().length > 0).map(e => (e.classList.contains('dr-grp') ? '## ' : '') + e.innerText.trim().replace(/\n.*/, '')));
check(itens.join('|') === 'Início|## DIA A DIA|Conversas|Agenda|Processos|Delegadas|Publicações|Clientes|## PEÇAS E CONFERÊNCIA|Iniciais|Revisões|Próximos passos|## FERRAMENTAS|Termos de Acordo|Alvarás|Minutas|Atualização|Notas fiscais|Atendimentos|Arquivados|Cobrança de clientes|## FINANCEIRO|Resumo|Hygor (PJ)|Pessoa física|Construção|Extratos do banco|## SISTEMA|Configurações|Desfazer última ação|Sair', 'menu lateral: ' + itens.join(' | '));
check(!(await vis('#backupBtn')) && !(await vis('#exportBtn')) && !(await vis('#abrirLembretesBtn')), 'Backup, Exportar CSV e Lembretes saíram do menu (os botões originais ficam escondidos)');
// Cobrança de clientes: abre a tela de cobrança no modo "clientes próprios"
await page.click('#abrirCobrancaMenuBtn'); await page.waitForTimeout(800);
check(await vis('#overlayRelMurilo.show') && !(await vis('#relModoSeg')), 'Cobrança de clientes abre a tela de cobrança, sem o seletor Murilo/Clientes próprios');
check(await page.evaluate(() => document.querySelector('#relModoSeg .seg-btn.active, #relModoSeg .active') ? document.querySelector('#relModoSeg .active').getAttribute('data-value') === 'proprio' : true), 'no modo clientes próprios');
await page.click('#closeRelMurilo'); await page.waitForTimeout(300);
// o Relatório do Murilo saiu do menu e mora em Finanças › Mais (proposta D)
check(!(await vis('#abrirRelMuriloBtn')) && !(await vis('#abrirFechamentoBtn')), 'Relatório do Murilo e Fechamento do mês não aparecem mais no menu lateral');
await page.click('#menuBtn'); await page.waitForTimeout(400);
await page.click('#drawer [data-tab="financeiro"][data-fin="resumo"]'); await page.waitForTimeout(900);
await page.click('#headFinanceiro [data-mf-aba="mais"]'); await page.waitForTimeout(500);
await page.click('#finMais [data-mf-ir="murilo"]'); await page.waitForTimeout(800);
check(await vis('#overlayRelMurilo.show') && /Murilo/i.test(await t('#relMuriloTitulo')), 'Relatório do Murilo abre no modo do Murilo: ' + (await t('#relMuriloTitulo')));
await page.click('#closeRelMurilo'); await page.waitForTimeout(300);
// aba Configurações
await page.click('#menuBtn'); await page.waitForTimeout(400);
await page.click('#drawer [data-tab="configuracoes"]'); await page.waitForTimeout(800);
check(await vis('#cfWrap') && /Configurações/.test(await t('#tituloTela')), 'a aba Configurações abre com o título certo');
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/cfg-aba.png' });
const linhas = await t('#cfWrap');
check(/Notificações e lembretes do iPhone/.test(linhas) && /Backup e restauração/.test(linhas) && /Exportar lista \(CSV\)/.test(linhas) && /Lixeira/.test(linhas) && /Registro de ações/.test(linhas) && !/em breve/.test(linhas) && await vis('#cfWrap [data-cf="lixeira"]') && await vis('#cfWrap [data-cf="registro"]'), 'as linhas da aba: notificações, backup, exportar, lixeira e registro de ações (todas ativas)');
check(!/Reservado para as próximas fases/.test(linhas) && !/Perfis e permissões/.test(linhas) && /Usuários[^]*convidar pessoas/.test(linhas), 'Usuários é item de verdade e o bloco "Reservado para as próximas fases" foi removido');
check(await page.evaluate(() => Array.from(document.querySelectorAll('#cfWrap button')).every(b => b.closest('.pb-painel'))), 'todas as linhas ficam dentro de cartões');
await page.click('#cfWrap [data-cf="backup"]'); await page.waitForTimeout(700);
check(await vis('#overlayBackup.show'), 'a linha Backup e restauração abre a tela de backup de antes');
await page.click('#closeModalBackup'); await page.waitForTimeout(300);
await page.click('#cfWrap [data-cf="notif"]'); await page.waitForTimeout(700);
check(await vis('#overlayLembretes.show'), 'a linha Notificações abre a tela de lembretes de antes');
await page.click('#ntFechar'); await page.waitForTimeout(300);
// tipos de prazo: a lista do sistema e o cadastro de tipos novos (ex.: memoriais)
const api = async (m, p, b) => { const r = await fetch(B + '/api/' + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
check(/Peças e tipos de prazo/.test(await t('#cfWrap')), 'as Configurações têm a linha "Peças e tipos de prazo"');
await page.click('#cfWrap [data-cf="pecas"]'); await page.waitForTimeout(1200);
check(await vis('#overlayPcs.show') && /Cadastrar novo tipo de prazo/i.test(await t('#pcsCorpo')) && /Seus tipos de prazo \(0\)/i.test(await t('#pcsCorpo')), 'a linha abre a tela com o cadastro de tipos de prazo e a lista dos seus (vazia)');
const nSis = Number(((await page.evaluate(() => document.querySelector('#pcsCorpo details summary').innerText)).match(/\((\d+)\)/) || [])[1]);
check(nSis >= 30, 'a lista de peças do sistema aparece, com ' + nSis + ' peças');
await page.evaluate(() => { document.querySelector('#pcsCorpo details').open = true; }); await page.waitForTimeout(200);
check(/Contestação/.test(await t('#pcsSisLista')) && /15 dias úteis · CPC 335/.test(await t('#pcsSisLista')), 'a lista traz cada peça com o prazo e a base legal (Contestação: 15 dias úteis · CPC 335)');
await page.fill('#pcsBusca', 'réplica'); await page.waitForTimeout(300);
check(/Réplica/.test(await t('#pcsSisLista')) && !/Contestação\n/.test(await t('#pcsSisLista')), 'a busca filtra a lista do sistema');
await page.fill('#pcsBusca', ''); await page.waitForTimeout(200);
await page.fill('#pcs_nt_peca', 'Memoriais (alegações finais)'); await page.fill('#pcs_nt_dias', '15'); await page.fill('#pcs_nt_base', 'CPC 364, §2º');
await page.click('[data-pcs="tnovo"]'); await page.waitForTimeout(1200);
check(/Seus tipos de prazo \(1\)/i.test(await t('#pcsCorpo')) && /Memoriais \(alegações finais\)/i.test(await t('#pcsCorpo')) && /15 dias úteis · CPC 364/.test(await t('#pcsCorpo')), 'o tipo novo aparece na lista dos seus');
const salvos = ((await api('GET', 'db/pecasAprendidas')).j.docs || []).filter((d) => d.data.tipo === 'manual');
check(salvos.length === 1 && salvos[0].data.peca === 'Memoriais (alegações finais)' && salvos[0].data.dias === 15 && salvos[0].data.contagem === 'uteis' && salvos[0].data.base === 'CPC 364, §2º', 'o tipo ficou salvo no servidor (escritório todo)');
await page.fill('#pcs_nt_peca', 'memoriais (ALEGAÇÕES finais)'); await page.click('[data-pcs="tnovo"]'); await page.waitForTimeout(500);
check(/Seus tipos de prazo \(1\)/i.test(await t('#pcsCorpo')), 'cadastrar o mesmo nome de novo não duplica (ignora acento e maiúsculas)');
await page.fill('#pcs_nt_peca', 'Contestação'); await page.click('[data-pcs="tnovo"]'); await page.waitForTimeout(500);
check(/Seus tipos de prazo \(1\)/i.test(await t('#pcsCorpo')), 'nome que já existe na lista do sistema também não duplica');
await page.fill('#pcs_nt_peca', 'Razões finais em audiência'); await page.fill('#pcs_nt_dias', '0'); await page.click('[data-pcs="tnovo"]'); await page.waitForTimeout(500);
check(/Seus tipos de prazo \(1\)/i.test(await t('#pcsCorpo')), 'prazo inválido (0 dias) não cadastra');
const idm = salvos[0].id;
await page.fill('#pcs_td_' + idm, '10'); await page.selectOption('#pcs_tc_' + idm, 'corridos'); await page.click('[data-pcs="tsalvar"]'); await page.waitForTimeout(1000);
const ed = ((await api('GET', 'db/pecasAprendidas')).j.docs || []).filter((d) => d.data.tipo === 'manual')[0];
check(ed && ed.data.dias === 10 && ed.data.contagem === 'corridos' && /10 dias corridos/.test(await t('#pcsCorpo')), 'dá para ajustar o prazo e a contagem de um tipo seu');
check(await page.evaluate(() => (window.__horusTeste.pbNomesPecas() || [])[0]) === 'Memoriais (alegações finais)', 'o tipo novo é sugerido primeiro ao digitar a peça na Agenda');
await page.click('[data-pcs="tapagar"]'); await page.waitForTimeout(200); await page.click('[data-pcs="tapagar"]'); await page.waitForTimeout(1000);
check(/Seus tipos de prazo \(0\)/i.test(await t('#pcsCorpo')) && ((await api('GET', 'db/pecasAprendidas')).j.docs || []).filter((d) => d.data.tipo === 'manual').length === 0, 'apagar tira o tipo da lista e do servidor');
await page.click('#pcsX'); await page.waitForTimeout(300); if (await page.locator('.fp-desc').count()) await page.click('.fp-desc [data-fp=descartar]');
check(!(await vis('#fabNew')) && !(await vis('#mesNav')), 'a aba Configurações não mostra o botão “+” nem o seletor de mês');
await page.click('#menuBtn'); await page.waitForTimeout(400); await page.click('#drawer [data-tab="processos"]'); await page.waitForTimeout(600);
check(!(await vis('#cfWrap')), 'voltar para outra aba esconde as Configurações');
check(erros.length === 0, 'sem erros na página: ' + erros.join(' | '));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
