// Calculadora de prazos: (1) atalho na aba Processos e no cabeçalho da ficha do processo (fica fácil de achar); (2) o atalho da ficha leva o número do processo até o prazo criado na Agenda;
// (3) layout da calculadora no celular (390), tablet (768) e desktop (1280): campos sem sobreposição (no celular os dois campos ficam um embaixo do outro), em cada modo e regime.
// Grupo 'principal':  node test/rodar.mjs calculadora-prazos-atalhos
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.98' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const NUM = '0007777-88.2026.8.09.0002', NUMD = NUM.replace(/\D/g, '');
const limpar = async () => { for (const d of (await api('GET', '/api/db/processos')).j.docs || []) if (d.data.numero === NUM) await api('DELETE', '/api/db/processos/' + d.id); for (const d of (await api('GET', '/api/db/agenda')).j.docs || []) if (/TESTE-CP /.test(d.data.titulo || '') || (d.data.processo || '') === NUMD) await api('DELETE', '/api/db/agenda/' + d.id); };
await limpar();
await api('POST', '/api/db/processos', { numero: NUM, partes: 'TESTE-CP Maria x Banco Y', orgao: 'TJGO · 2ª Vara Cível', classe: 'Procedimento comum', clienteIds: [], honorarios: 'sem', arquivado: false, origem: 'manual' });

const br = await chromium.launch(); const erros = [];
for (const [vn, w, h, cel] of [['celular', 390, 844, true], ['tablet', 768, 1024, false], ['desktop', 1280, 900, false]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\.|viacep/, x => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.fill('input[name=senha]', SENHA); await p.click('button[type=submit]'); await p.waitForTimeout(3800);
  const foto = async (n) => { if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/cp-' + vn + '-' + n + '.png' }); };
  const aud = async (rot, nome) => { await p.waitForTimeout(300); await foto(nome); relatar(check, vn + ': ' + rot, await auditar(p, '#overlayPz .modal', { celular: cel })); };
  if (vn === 'celular') {
    await p.evaluate(() => document.querySelector('#drawer [data-tab="processos"]').click()); await p.waitForTimeout(1200);
    check(await p.locator('#bodyProcessos [data-pr="calc"], [data-pr="calc"]').count() >= 1, 'a aba Processos tem o botão "Calculadora de prazos"');
    await p.locator('[data-pr="calc"]').first().click(); await p.waitForTimeout(700);
    check(await p.evaluate(() => document.getElementById('overlayPz').classList.contains('show')), 'o botão da aba Processos abre a calculadora');
    await p.evaluate(() => document.getElementById('overlayPz').classList.remove('show'));
    await p.evaluate((n) => window.__horusTeste.prAbrir(n), NUMD); await p.waitForTimeout(900);
    check(await p.locator('#prCorpo .pr-calc-rapido [data-prf="prazo-calc"]').count() === 1 && await p.locator('#prCorpo .pr-calc-rapido [data-prf="prazo-calc"]').isVisible(), 'a ficha do processo tem o botão "Calculadora de prazos" no cabeçalho, sempre à vista');
    await p.locator('#prCorpo [data-prf="aba"][data-v="hon"]').click(); await p.waitForTimeout(300);
    check(await p.locator('#prCorpo .pr-calc-rapido [data-prf="prazo-calc"]').isVisible(), 'e ele continua à vista em qualquer aba da ficha');
    await p.locator('#prCorpo .pr-calc-rapido [data-prf="prazo-calc"]').click(); await p.waitForTimeout(800);
    check(await p.evaluate(() => document.getElementById('overlayPz').classList.contains('show')), 'o atalho da ficha abre a calculadora');
    await p.fill('#pz_data', '2026-03-09'); await p.waitForTimeout(500);
    await p.click('#overlayPz [data-pz="criar"]'); await p.waitForTimeout(1500);
    const prov = await p.evaluate(() => (document.getElementById('age_proc') || {}).value || '');
    check(prov.replace(/\D/g, '') === NUMD, 'o prazo criado pela calculadora do processo já nasce ligado ao processo (' + prov + ')');
    await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
  }
  // layout da calculadora em cada situação
  await p.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await p.waitForTimeout(1200);
  await p.evaluate(() => { const m = document.querySelector('[data-ag="menu"]'); if (m && !document.querySelector('[data-ag="calc"]')) m.click(); const b = document.querySelector('[data-ag="calc"]'); if (b) b.click(); }); await p.waitForTimeout(700);
  check(await p.evaluate(() => document.getElementById('overlayPz').classList.contains('show')), vn + ': a calculadora abre pela Agenda');
  await p.fill('#pz_data', '2026-12-07'); await aud('calculadora: Publicação no DJe (o caso da foto)', 'dje');
  check(await p.evaluate(() => { const a = document.getElementById('pz_data').getBoundingClientRect(), b = document.getElementById('pz_dias').getBoundingClientRect(); return a.right <= b.left + 1 || a.bottom <= b.top + 1; }), vn + ': o campo de data e o de prazo não se sobrepõem');
  await p.click('#overlayPz [data-pz="modo"][data-v="ciencia"]'); await p.waitForTimeout(300); await p.fill('#pz_data', '2026-12-07'); await aud('calculadora: ciência direta', 'ciencia');
  await p.click('#overlayPz [data-pz="modo"][data-v="inicio"]'); await p.waitForTimeout(300); await p.fill('#pz_data', '2026-12-07'); await aud('calculadora: contar a partir de…', 'inicio');
  await p.check('#pz_dobro'); await p.fill('#pz_extra', '2026-12-24'); await p.click('#overlayPz [data-pz="extra-add"]'); await p.waitForTimeout(400); await aud('calculadora: em dobro e dia sem expediente adicionado', 'dobro-extra');
  await p.selectOption('#pz_regime', 'custom'); await p.waitForTimeout(500); await aud('calculadora: regime personalizado (contagem, recesso, prorrogação)', 'custom');
  await p.click('#overlayPz [data-pz="mem"]').catch(() => { }); await p.waitForTimeout(400); await aud('calculadora: memória de cálculo aberta', 'memoria');
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
