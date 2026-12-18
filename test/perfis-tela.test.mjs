// Perfis personalizados (tela): o proprietário cria um perfil em Configurações › Usuários, marca as caixas por grupo, dá o perfil a uma pessoa,
// ajusta uma caixa só dela, e a pessoa passa a ver (ou não) as abas conforme as caixas. Banco semeado do grupo 'perfis':  node test/rodar.mjs perfis-tela
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8827';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', sara: 'tok-sec-sara-0000000000000000000000008' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch(), erros = [];
const abrir = async (tok, vp) => {
  const ctx = await br.newContext({ viewport: vp || { width: 1280, height: 900 } });
  await ctx.addCookies([{ name: 'sessao', value: tok, url: B }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => erros.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text()); });
  await page.route(/fonts\./, (x) => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await page.goto(B + '/'); await page.waitForTimeout(3500);
  return page;
};
const api = async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK.dono, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { s: x.status, j: await x.json().catch(() => null) }; };
const SHOTS = process.env.SHOTS;

/* ---- o proprietário cria o perfil pela tela ---- */
const dono = await abrir(TOK.dono);
const C = () => dono.locator('#overlayUsuariosC'), txt = async () => await C().textContent();
const abrirGrupos = async () => { for (let i = 0; i < 8; i++) { const h = dono.locator('[data-us="grupo"][aria-expanded="false"]').first(); if (!(await h.count())) break; await h.click(); } };
await dono.click('[data-tab="configuracoes"]'); await dono.waitForTimeout(400);
await dono.click('[data-cf="usuarios"]'); await dono.waitForSelector('#overlayUsuarios.show .pb-card');
let t = await txt(); check(t.includes('Perfis de acesso (0)') && t.includes('Criar perfil'), 'a lista tem a seção "Perfis de acesso" e o botão Criar perfil');
await dono.click('[data-us="novo-perfil"]'); await dono.waitForSelector('#usPfNome');
await dono.click('[data-us="pf-salvar"]'); check((await txt()).includes('Dê um nome'), 'perfil sem nome é recusado');
await dono.fill('#usPfNome', 'Advogado júnior'); await dono.click('[data-us="pf-base"][data-k="advogado"]');
t = await txt(); check(t.includes('Abas que a pessoa abre') && t.includes('Avisos na Central de atenção') && t.includes('Ferramentas') && t.includes('Dinheiro e cobrança'), 'seis grupos de caixas à vista');
check(await dono.locator('#usPfNome').inputValue() === 'Advogado júnior', 'trocar o ponto de partida não apaga o nome');
await abrirGrupos();
const n = await dono.locator('[data-usc]').count(); check(n >= 50, 'mais de 50 caixas para escolher (' + n + ')');
check(await dono.locator('[data-usc="acordos.ver"]').isChecked() && await dono.locator('[data-usc="acordos.editar"]').isChecked(), 'advogado parte com acordos ligado');
await dono.click('[data-usc="acordos.ver"]');
check(!(await dono.locator('[data-usc="acordos.ver"]').isChecked()) && !(await dono.locator('[data-usc="acordos.editar"]').isChecked()), 'desligar "ver" desliga também "editar" da mesma área');
await dono.click('[data-usc="excluir"]'); await dono.click('[data-usc="excluir"]');   // liga e desliga: continua desligado, e o selo some
t = await txt(); check(t.includes('mudou'), 'caixas diferentes do ponto de partida ganham o selo "mudou"');
await dono.setViewportSize({ width: 390, height: 844 }); await dono.waitForTimeout(300);
check(await dono.evaluate(() => { const c = document.querySelector('#overlayUsuariosC'); return c.scrollWidth <= c.clientWidth + 1; }), 'celular (390 px): o editor de perfil não estoura a largura');
if (SHOTS) await dono.screenshot({ path: SHOTS + '/perfil-editor-celular.png' });
await dono.setViewportSize({ width: 1280, height: 900 }); await dono.waitForTimeout(300);
if (SHOTS) await dono.screenshot({ path: SHOTS + '/perfil-editor.png' });
await dono.click('[data-us="pf-salvar"]'); await dono.waitForSelector('[data-us="abrir-perfil"]');
t = await txt(); check(t.includes('Perfis de acesso (1)') && t.includes('Advogado júnior') && t.includes('ninguém usa ainda'), 'o perfil aparece na lista');
let r = await api('GET', '/api/usuarios/perfis'); const pf = r.j.perfis[0];
check(pf && pf.caps['acordos.ver'] === false && pf.caps['acordos.editar'] === false && pf.caps['iniciais.ver'] === true, 'o servidor guardou as caixas do perfil');

/* ---- dar o perfil à Ana e ajustar uma caixa só dela ---- */
await dono.click('[data-us="abrir"][data-k="u2"]'); await dono.waitForSelector('#usPerfilFicha');
await dono.selectOption('#usPerfilFicha', pf.id); await dono.waitForTimeout(700);
r = await api('GET', '/api/usuarios/u2'); check(r.j.perfilId === pf.id && r.j.caps['acordos.ver'] === false, 'Ana recebe o perfil (acordos desligado)');
await abrirGrupos(); await dono.waitForSelector('[data-usc="alvaras.ver"]');
await dono.click('[data-usc="alvaras.ver"]'); await dono.waitForTimeout(700);
r = await api('GET', '/api/usuarios/u2'); check(r.j.caps['alvaras.ver'] === false && r.j.caps['iniciais.ver'] === true, 'desligar uma caixa na ficha grava só para ela');
if (SHOTS) await dono.screenshot({ path: SHOTS + '/ficha-ana.png', fullPage: true });
await dono.click('[data-us="caixas-padrao"]'); await dono.waitForTimeout(700);
r = await api('GET', '/api/usuarios/u2'); check(r.j.caps['alvaras.ver'] === true && r.j.caps['acordos.ver'] === false, '"Voltar ao padrão do perfil" desfaz só os ajustes pessoais');
r = await api('GET', '/api/usuarios/u2'); await api('PUT', '/api/usuarios/u2', { caps: { ...r.j.caps, 'alvaras.ver': false, 'alvaras.editar': false } });   // ajuste pessoal: sem Alvarás
const ana = await abrir(TOK.ana);
const vis = (pg, tab) => pg.evaluate((tb) => { const e = document.querySelector('#drawer [data-tab="' + tb + '"]'); return !!e && getComputedStyle(e).display !== 'none'; }, tab);
check(!(await vis(ana, 'acordos')) && !(await vis(ana, 'alvaras')) && (await vis(ana, 'peticoes')) && (await vis(ana, 'clientes')), 'Ana não vê Acordos (perfil) nem Alvarás (ajuste dela) no menu; vê Iniciais e Clientes');
check(await ana.evaluate(() => window.__horusTeste.ppTelaPermitida('acordos') === false && window.__horusTeste.ppTelaPermitida('peticoes') === true), 'e não abre Acordos nem por atalho');
if (SHOTS) await ana.screenshot({ path: SHOTS + '/ana-menu.png' });

/* ---- a secretária ganha a aba Publicações por uma caixa ---- */
const sara0 = await abrir(TOK.sara, { width: 390, height: 844 });
check(!(await vis(sara0, 'publicacoes')) && !(await sara0.evaluate(() => window.__horusTeste.ppTelaPermitida('publicacoes'))), 'secretária sem a caixa: Publicações fechada');
await sara0.context().close();
r = await api('GET', '/api/usuarios/u7'); await api('PUT', '/api/usuarios/u7', { caps: { ...r.j.caps, 'publicacoes.ver': true } });
const sara = await abrir(TOK.sara, { width: 390, height: 844 });
check(await sara.evaluate(() => window.__horusTeste.ppTelaPermitida('publicacoes') === true && window.__horusTeste.ppTelaPermitida('acordos') === false), 'com a caixa ligada a secretária abre Publicações (e continua sem Acordos)');
check(await sara.evaluate(() => document.documentElement.classList.contains('nc-acordos-ver') && !document.documentElement.classList.contains('nc-publicacoes-ver')), 'a página marca só as caixas desligadas');
await api('PUT', '/api/usuarios/u7', { caps: {} });

/* ---- excluir o perfil pela tela ---- */
await dono.click('[data-us="voltar"]'); await dono.waitForSelector('[data-us="abrir-perfil"]'); await dono.click('[data-us="abrir-perfil"]');
await dono.waitForSelector('[data-us="pf-excluir"]'); await dono.click('[data-us="pf-excluir"]'); check((await txt()).includes('Confirmar: excluir o perfil') && (await txt()).includes('1 pessoa usa'), 'excluir pede confirmação e avisa quantas pessoas usam');
await dono.click('[data-us="pf-excluir-ok"]'); await dono.waitForTimeout(800);
r = await api('GET', '/api/usuarios/perfis'); check(r.j.perfis.length === 0, 'perfil excluído');
r = await api('GET', '/api/usuarios/u2'); check(!r.j.perfilId, 'Ana voltou ao padrão de advogado');
check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
