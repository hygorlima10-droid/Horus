// Configurações › Advogados e escritório: dados do escritório, perfil de cada advogado (qualificação, OAB, WhatsApp, sociedade) e a assinatura tratada (fundo removido, recortada).
// Use: node test/rodar.mjs escritorio-tela
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.79' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const limpar = async () => { for (const d of (await api('GET', '/api/db/escritorio')).j.docs || []) await api('DELETE', '/api/db/escritorio/' + d.id); };
await limpar();
const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\.|viacep/, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);

console.log('\n— a linha nas Configurações');
await page.evaluate(() => window.__horusTeste.cfRender && window.__horusTeste.cfRender());
check(await page.evaluate(() => { const l = document.querySelector('#cfWrap [data-cf="advogados"]'); return !!l && /Advogados e escritório/.test(l.textContent); }), 'Configurações tem a linha "Advogados e escritório"');
await page.evaluate(() => window.__horusTeste.esqAbrir()); await page.waitForTimeout(1500);
check(await vis('#overlayEsq.show'), 'a tela abre');

console.log('\n— dados do escritório');
await page.click('#overlayEsq [data-esq="firma"]'); await page.waitForTimeout(300);
await page.fill('#esqf_nome', 'Escritório Teste'); await page.fill('#esqfe_cep', '75650079'); check(await page.inputValue('#esqfe_cep') === '75.650-079', 'o CEP ganha máscara');
await page.fill('#esqfe_log', 'Rua Exemplo'); await page.fill('#esqfe_num', '100'); await page.fill('#esqfe_bai', 'Centro'); await page.fill('#esqfe_cid', 'Cidade'); await page.selectOption('#esqfe_uf', 'GO');
await page.fill('#esqf_tel', '(64) 3513-1414'); await page.fill('#esqf_mail', 'contato@exemplo.com'); await page.fill('#esqf_local', 'Morrinhos');
await page.click('#overlayEsqF [data-esq="salvar"]'); await page.waitForTimeout(1200);
const fd = (await api('GET', '/api/db/escritorio')).j.docs.find(d => d.id === 'firma');
check(!!fd && fd.data.nome === 'Escritório Teste' && fd.data.end.cep === '75.650-079' && fd.data.end.uf === 'GO' && fd.data.local === 'Morrinhos', 'os dados do escritório foram gravados no documento "firma"');
check(/Rua Exemplo, n\.º 100, Centro, Cidade-GO, CEP: 75\.650-079/.test(await page.locator('#overlayEsqC').innerText()), 'o cartão do escritório mostra o endereço em uma linha');

console.log('\n— a lista de advogados e o cadastro');
const lista = await page.evaluate(() => window.__horusTeste.esqLista().map(x => x.id));
check(lista.length >= 1 && /^adv-\d+-[A-Z]{2}$/.test(lista[0]), 'os advogados com OAB cadastrada nas Publicações aparecem sozinhos: ' + lista.join(', '));
const id1 = lista[0]; const [, n1, u1] = id1.match(/^adv-(\d+)-([A-Z]{2})$/);
await page.click('#overlayEsq [data-esq="adv"][data-id="' + id1 + '"]'); await page.waitForTimeout(300);
check(await page.evaluate(() => document.getElementById('esqf_oabn').readOnly && document.getElementById('esqf_oabuf').disabled), 'a OAB de quem já está nas Publicações não é editada aqui');
await page.click('#esqf_sexo [data-value="M"]'); check(await page.inputValue('#esqf_nac') === 'brasileiro', 'escolher o sexo sugere a nacionalidade');
await page.selectOption('#esqf_ec', 'casado'); await page.fill('#esqf_zap', '(64) 99999-1111');
check(await page.evaluate(() => document.getElementById('esqf_endbox').hidden), 'o endereço profissional usa o do escritório por padrão');
await page.fill('#esqf_socc', '11222333000181'); check(await page.inputValue('#esqf_socc') === '11.222.333/0001-81', 'o CNPJ ganha máscara');
await page.fill('#esqf_socn', 'Sociedade Teste Individual de Advocacia'); await page.fill('#esqf_socc', '11.222.333/0001-80');
await page.click('#overlayEsqF [data-esq="salvar"]'); await page.waitForTimeout(400);
check(/CNPJ da sociedade não confere/.test(await page.locator('#esqf_erro').innerText()), 'CNPJ errado: avisa e não salva');
await page.fill('#esqf_socc', '11222333000181');

console.log('\n— a assinatura tratada');
const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#f2efe6'; x.fillRect(0, 0, 600, 300); x.strokeStyle = '#1b2a6b'; x.lineWidth = 6; x.beginPath(); x.moveTo(120, 190); x.bezierCurveTo(180, 90, 260, 250, 330, 140); x.bezierCurveTo(380, 80, 420, 210, 470, 150); x.stroke(); return c.toDataURL('image/png').split(',')[1]; });
await page.setInputFiles('#esqf_arq', { name: 'assinatura.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await page.waitForTimeout(800);
check(await vis('#esqf_assin .esq-prev img'), 'a prévia da assinatura tratada aparece');
const t = await page.evaluate(() => new Promise((ok) => { const img = document.querySelector('#esqf_assin .esq-prev img'); const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data; let tr = 0, op = 0; for (let k = 3; k < d.length; k += 4) { if (d[k] < 10) tr++; else if (d[k] > 200) op++; } ok({ w: i.width, h: i.height, cantoA: d[3], transp: tr / (d.length / 4), opaco: op / (d.length / 4), tam: img.src.length }); }; i.src = img.src; }));
check(t.cantoA === 0 && t.transp > 0.6 && t.opaco > 0.02 && t.w < 600 && t.h < 300, 'fundo removido (canto transparente, ' + Math.round(t.transp * 100) + '% transparente), traço opaco e recortado: ' + t.w + '×' + t.h);
check(t.tam < 240000, 'tamanho pequeno para guardar no registro: ' + Math.round(t.tam / 1024) + ' KB');
if (process.env.FOTOS) { await page.evaluate(() => document.querySelector('#esqf_assin').scrollIntoView()); await page.screenshot({ path: process.env.FOTOS + '/advogado-assinatura.png' }); }
await page.click('#overlayEsqF [data-esq="salvar"]'); await page.waitForTimeout(1200);
const ad = (await api('GET', '/api/db/escritorio')).j.docs.find(d => d.id === id1);
check(!!ad && ad.data.sexo === 'M' && ad.data.nacionalidade === 'brasileiro' && ad.data.estadoCivil === 'casado' && ad.data.whatsapp === '(64) 99999-1111' && ad.data.oab.numero === n1 && ad.data.oab.uf === u1 && ad.data.sociedade.cnpj === '11.222.333/0001-81' && /^data:image\/png;base64,/.test(ad.data.assinatura), 'o perfil foi gravado em ' + id1 + ' com a assinatura em PNG');
const sai = await page.evaluate((a) => window.__horusTeste.qlAdvParaMinuta(a, null), ad.data);
check(sai.advogado.estadoCivil === 'casado' && sai.assinatura === ad.data.assinatura, 'qlAdvParaMinuta entrega o advogado e a assinatura prontos para o motor de minutas');
await page.waitForTimeout(300); const txt = await page.locator('#overlayEsqC').innerText();
check(/falta: .*nome|falta:/i.test(txt) || /dados completos/i.test(txt), 'a lista mostra a situação do cadastro');

console.log('\n— outro advogado (à mão) e remover a assinatura');
await page.click('#overlayEsq [data-esq="outro"]'); await page.waitForTimeout(300);
await page.fill('#esqf_nome', 'Teste Manual'); await page.click('#overlayEsqF [data-esq="salvar"]'); await page.waitForTimeout(300);
check(/número e a UF da OAB/.test(await page.locator('#esqf_erro').innerText()), 'sem OAB: avisa');
await page.fill('#esqf_oabn', '88888'); await page.selectOption('#esqf_oabuf', 'GO'); check(await page.inputValue('#esqf_oabn') === '88.888', 'o número da OAB ganha o ponto de milhar');
await page.click('#overlayEsqF [data-esq="salvar"]'); await page.waitForTimeout(1200);
check(!!(await api('GET', '/api/db/escritorio')).j.docs.find(d => d.id === 'adv-88888-GO'), 'o advogado criado à mão é gravado em adv-88888-GO');
await page.click('#overlayEsq [data-esq="adv"][data-id="' + id1 + '"]'); await page.waitForTimeout(300);
await page.click('#overlayEsqF [data-esq="semassin"]'); await page.click('#overlayEsqF [data-esq="salvar"]'); await page.waitForTimeout(1200);
check(!(await api('GET', '/api/db/escritorio')).j.docs.find(d => d.id === id1).data.assinatura, 'remover a assinatura apaga a imagem do perfil');
check(erros.length === 0, 'nenhum erro no navegador' + (erros.length ? ': ' + erros.join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
