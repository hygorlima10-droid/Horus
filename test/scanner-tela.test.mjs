// Escaneador (cliente/scanner.js): botão único "Scanner" (Foto simples | Escanear documento), palpite de cantos, endireitar, filtros, várias páginas, PDF guardado na ficha.
// Grupo 'documentos' (porta 8825):  node test/rodar.mjs scanner-tela   (FOTOS=<pasta> grava os prints)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditar, relatar } from './_layout.mjs';
import { bibliotecas, temBibliotecas } from './_cdn.mjs';
const rq = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = rq('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8825', FOTOS = process.env.FOTOS || '';
const TOK = { dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const dir = mkdtempSync(join(tmpdir(), 'sc-'));
const CL = 'cl1';
const br = await chromium.launch(); const erros = [];
// foto sintética de uma folha torta sobre uma mesa escura, com texto, sombra e uma pergunta de leitura: "CONTRATO DE HONORARIOS"
const desenhar = (variante) => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d');
  x.fillStyle = '#4a3b2a'; x.fillRect(0, 0, 1600, 1200);
  const q = variante === 2 ? [[400, 120], [1200, 180], [1260, 1080], [330, 1000]] : [[300, 150], [1250, 220], [1200, 1050], [250, 980]];
  x.beginPath(); x.moveTo(...q[0]); x.lineTo(...q[1]); x.lineTo(...q[2]); x.lineTo(...q[3]); x.closePath(); x.fillStyle = '#f4f1ea'; x.fill();
  x.save(); x.clip();
  const ax = (q[1][0] - q[0][0]) / 950, ay = (q[1][1] - q[0][1]) / 950, bx = (q[3][0] - q[0][0]) / 830, by = (q[3][1] - q[0][1]) / 830;
  x.setTransform(ax, ay, bx, by, q[0][0], q[0][1]); x.fillStyle = '#111';
  x.font = 'bold 56px Arial'; x.fillText(variante === 2 ? 'PROCURACAO AD JUDICIA' : 'CONTRATO DE HONORARIOS', 60, 120);
  x.font = '36px Arial'; for (let i = 0; i < 12; i++) x.fillText('Clausula ' + (i + 1) + ': o contratante pagara os honorarios na forma ajustada.', 60, 200 + i * 52);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const g = x.createLinearGradient(250, 0, 1250, 0); g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 1600, 1200);   // sombra no lado esquerdo
  x.restore();
  return c.toDataURL('image/jpeg', 0.9);
};
const jpg = async (p, v) => Buffer.from((await p.evaluate(desenhar, v)).split(',')[1], 'base64');
const txt = (p, s) => p.evaluate((q) => ((document.querySelector(q) || { innerText: '' }).innerText || '').replace(/\s+/g, ' '), s);
for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel });
  await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]); if (temBibliotecas()) await bibliotecas(ctx);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, (x) => x.abort());
  p.on('dialog', (d) => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForTimeout(3000);
  await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CL); await p.waitForTimeout(1500);
  await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1500);
  const foto = async (n) => { if (FOTOS) await p.screenshot({ path: FOTOS + '/sc-' + n + '-' + vn + '.png' }); };
  const antes = await p.locator('#perfilBody .prp.on .dk-lin').count();
  // botão único
  check(await p.locator('#perfilBody .prp.on .dk-bar .dk-scn summary').count() === 1 && /Scanner/.test(await txt(p, '#perfilBody .prp.on .dk-scn summary')), 'a barra tem o botão único "Scanner"');
  check(!/Fotografar/.test(await txt(p, '#perfilBody .prp.on .dk-bar')), 'não há mais o botão "Fotografar" solto');
  await p.click('#perfilBody .prp.on .dk-scn summary'); await p.waitForTimeout(300);
  check(await p.locator('#perfilBody .prp.on .dk-scn [data-dk="escanear"]').isVisible() && await p.locator('#perfilBody .prp.on .dk-scn [data-dk="foto"]').isVisible(), 'o Scanner abre as duas opções: Escanear documento e Foto simples');
  await foto('menu');
  await p.click('#perfilBody .prp.on .dk-scn [data-dk="escanear"]'); await p.waitForSelector('#scOv', { timeout: 5000 });
  check(/Escanear documento/.test(await txt(p, '#scOv .sc-top')) && await p.locator('#scOv [data-sc="camera"]').count() === 1, 'abre o escaneador, com Fotografar a página');
  check(await p.getAttribute('#scCam', 'capture') === 'environment', 'usa a câmera traseira do celular');
  await foto('lista-vazia');
  // 1ª página: foto torta
  await p.setInputFiles('#scCam', { name: 'p1.jpg', mimeType: 'image/jpeg', buffer: await jpg(p, 1) });
  await p.waitForSelector('#scAjImg', { timeout: 10000 }); await p.waitForTimeout(500);
  const pts = await p.getAttribute('#scPoly', 'points'); const q = pts.split(' ').map((s) => s.split(',').map(Number));
  const esp = [[300, 150], [1250, 220], [1200, 1050], [250, 980]];   // cantos reais da folha (foto de 1600x1200 → reduzida? não: fica ≤2200)
  const dim = await p.evaluate(() => { const s = document.getElementById('scAjSvg').getAttribute('viewBox').split(' '); return [+s[2], +s[3]]; });
  const k = dim[0] / 1600;
  const dist = q.map((c, i) => Math.hypot(c[0] - esp[i][0] * k, c[1] - esp[i][1] * k));
  check(q.length === 4 && Math.max(...dist) < 45 * k, 'o app achou as 4 pontas da folha sozinho (erro máximo ' + Math.round(Math.max(...dist)) + ' px)');
  check(await p.locator('#scOv .sc-al').count() === 4, 'há 4 cantos para arrastar');
  const alvo = await p.evaluate(() => { const r = document.querySelector('#scOv .sc-al[data-i="0"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  check((await p.evaluate(() => document.querySelector('#scOv .sc-al').getBoundingClientRect().width)) >= 44, 'os cantos têm 44 px (dá para tocar)');
  await foto('ajuste');
  await p.mouse.move(alvo[0], alvo[1]); await p.mouse.down(); await p.mouse.move(alvo[0] + 30, alvo[1] + 30, { steps: 4 }); await p.mouse.up();
  const q2 = (await p.getAttribute('#scPoly', 'points')).split(' ')[0].split(',').map(Number);
  check(Math.hypot(q2[0] - q[0][0], q2[1] - q[0][1]) > 10, 'arrastar o canto 1 move o canto');
  await p.click('#scOv [data-sc="auto"]'); await p.waitForTimeout(200);
  check((await p.getAttribute('#scPoly', 'points')) === pts, '"Achar a folha" volta ao palpite automático');
  // recortar → resultado (filtro Documento)
  await p.click('#scOv [data-sc="recortar"]'); await p.waitForSelector('#scRes canvas', { timeout: 10000 }); await p.waitForTimeout(400);
  const est = await p.evaluate(() => {
    const c = document.querySelector('#scRes canvas'), x = c.getContext('2d'), W = c.width, H = c.height, d = x.getImageData(0, 0, W, H).data; let esc = 0, n = 0, cantos = 0;
    for (let i = 0; i < d.length; i += 16) { n++; if (d[i] < 90) esc++; }
    const pt = (px, py) => { const o = (py * W + px) * 4; return d[o]; };
    const brancos = [[8, 8], [W - 9, 8], [8, H - 9], [W - 9, H - 9], [W >> 1, 6], [10, H >> 1]].map(([a, b]) => pt(a, b));
    return { W, H, frEsc: esc / n, brancos };
  });
  check(Math.abs(est.W / est.H - 950 / 830) < 0.12, 'a folha saiu endireitada, com a proporção certa (' + est.W + '×' + est.H + ')');
  check(est.frEsc > 0.015 && est.frEsc < 0.2, 'o texto ficou preto (' + (est.frEsc * 100).toFixed(1) + '% de pixels escuros)');
  check(est.brancos.every((v) => v > 215), 'o fundo ficou branco, sombra e mesa fora (' + est.brancos.join(',') + ')');
  await foto('resultado-documento');
  await p.click('#scOv [data-sc="filtro"][data-v="cinza"]'); await p.waitForTimeout(300);
  const cz = await p.evaluate(() => { const c = document.querySelector('#scRes canvas'); const d = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 40, 40).data; let ok = true; for (let i = 0; i < d.length; i += 4) if (d[i] !== d[i + 1] || d[i] !== d[i + 2]) ok = false; return ok; });
  check(cz && await p.locator('#scChips [data-v="cinza"].on').count() === 1, 'filtro Cinza: sem cor');
  await p.click('#scOv [data-sc="filtro"][data-v="cor"]'); await p.waitForTimeout(300);
  check(await p.locator('#scChips [data-v="cor"].on').count() === 1, 'filtro Colorido');
  await p.click('#scOv [data-sc="filtro"][data-v="doc"]'); await p.waitForTimeout(300);
  await p.click('#scOv [data-sc="usar"]'); await p.waitForSelector('#scGrade .sc-mini', { timeout: 10000 }); await p.waitForTimeout(300);
  check(await p.locator('#scGrade .sc-mini').count() === 1 && /1 página/.test(await txt(p, '#scOv .sc-top')), 'a página entra na lista (1 página)');
  // 2ª página pela galeria
  await p.setInputFiles('#scGal', { name: 'p2.jpg', mimeType: 'image/jpeg', buffer: await jpg(p, 2) });
  await p.waitForSelector('#scAjImg', { timeout: 10000 });
  await p.click('#scOv [data-sc="recortar"]'); await p.waitForSelector('#scRes canvas', { timeout: 10000 });
  await p.click('#scOv [data-sc="usar"]'); await p.waitForFunction(() => document.querySelectorAll('#scGrade .sc-mini').length === 2, null, { timeout: 10000 });
  check(/2 páginas/.test(await txt(p, '#scOv .sc-top')), 'segunda página: "2 páginas"');
  await p.selectOption('#scCat', { index: 1 }); const cat = await p.inputValue('#scCat');
  check(await p.isChecked('#scOcr'), 'a leitura do texto (OCR) vem ligada');
  if (cel || !temBibliotecas()) await p.uncheck('#scOcr');   // no celular testa o caminho sem leitura (mais rápido)
  await foto('lista-2');
  relatar(check, vn + ': layout do escaneador', await auditar(p, '#scOv', { celular: cel }));
  // guardar
  const esperaPost = p.waitForResponse((r) => r.url().endsWith('/api/documentos') && r.request().method() === 'POST', { timeout: 150000 });
  await p.click('#scOv [data-sc="guardar"]'); const rsp = await esperaPost; const doc = await rsp.json();
  check(rsp.status() === 201 && /^Documento escaneado \d\d-\d\d-\d{4}\.pdf$/.test(doc.nome) && doc.tipo === 'pdf', 'guardou um PDF "' + doc.nome + '" na ficha');
  check(doc.categoria === cat, 'na categoria escolhida (' + cat + ')');
  await p.waitForTimeout(1500);
  check(await p.locator('#scOv').count() === 0 && await p.locator('#perfilBody .prp.on .dk-lin').count() === antes + 1, 'o escaneador fecha e o documento aparece na lista');
  const bytes = Buffer.from(await (await fetch(B + '/api/documentos/' + doc.id + '/arquivo', { headers: { cookie: 'sessao=' + TOK.dono } })).arrayBuffer());
  const f = join(dir, 'esc-' + vn + '.pdf'); writeFileSync(f, bytes);
  const py = execFileSync('python3', ['-I', '-c', 'import sys,pypdf;r=pypdf.PdfReader(sys.argv[1]);print(len(r.pages), [int(float(p.mediabox.width)) for p in r.pages][:2])', f]).toString().trim();
  check(/^2 /.test(py), 'o PDF tem 2 páginas e abre em leitor externo (' + py + ')');
  const tx = execFileSync('python3', ['-I', '-c', 'import sys,pypdf;r=pypdf.PdfReader(sys.argv[1]);print(" || ".join((pg.extract_text() or "").replace("\\n"," ") for pg in r.pages))', f]).toString();
  if (!cel && temBibliotecas()) check(/CONTRATO/i.test(tx) && /honorarios/i.test(tx) && /PROCURACAO/i.test(tx), 'o PDF tem texto pesquisável nas duas páginas (OCR): "' + tx.slice(0, 70).trim() + '…"');
  else check(tx.replace(/[|\s]/g, '') === '', 'sem a leitura, o PDF fica só com as imagens');
  check(await p.locator('#scOc').count() === 0, 'a barra de leitura some ao terminar');
  if (!cel && temBibliotecas()) {
    const api = (q) => fetch(B + '/api/documentos?cliente=' + CL + q, { headers: { cookie: 'sessao=' + TOK.dono } }).then((r) => r.json());
    const l0 = await api(''); const d0 = l0.itens.find((d) => d.id === doc.id);
    check(!!d0 && d0.temTexto === true && d0.texto === undefined, 'a lista diz que o documento tem texto pesquisável, sem mandar o texto todo');
    check((await api('&q=procuracao')).itens.some((d) => d.id === doc.id) && (await api('&q=PROCURAÇÃO+judicia')).itens.some((d) => d.id === doc.id), 'busca pelo conteúdo (sem diferenciar acento e maiúscula) acha o documento');
    check((await api('&q=zzqxyk')).itens.length === 0 && (await api('&q=procuracao+zzqxyk')).itens.length === 0, 'palavra que não está no texto não acha nada (todas as palavras precisam constar)');
    check((await api('&q=procuracao')).itens.every((d) => d.temTexto), 'só volta quem tem texto lido');
    // busca pelo campo da ficha (aparece a partir de 8 documentos)
    for (let i = 0; i < 8; i++) await fetch(B + '/api/documentos', { method: 'POST', headers: { cookie: 'sessao=' + TOK.dono, 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent('Nota ' + i + '.txt'), 'x-cliente': CL }, body: Buffer.from('nota numero ' + i) });
    await p.reload(); await p.waitForTimeout(3000); await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CL); await p.waitForTimeout(1500);
    await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForSelector('#perfilBody .prp.on .dk-q', { timeout: 8000 });
    await p.fill('#perfilBody .prp.on .dk-q', 'procuracao judicia'); await p.waitForTimeout(1500);
    const nomes = await p.evaluate(() => Array.from(document.querySelectorAll('#perfilBody .prp.on .dk-lin .dk-nm b')).map((b) => b.textContent));
    check(nomes.length === 1 && /Documento escaneado/.test(nomes[0]), 'no campo de busca da ficha, o texto lido faz o documento aparecer mesmo sem a palavra no nome (' + nomes.join(' | ') + ')');
    check(/texto pesquisável/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'a linha mostra "texto pesquisável"');
    await foto('busca-texto');
    await p.evaluate(() => { try { window.__horusTeste.dkBuscarExtra('procuracao'); } catch (e) { } }); await p.waitForTimeout(1800);
    const ex = await p.evaluate(() => window.__horusTeste.dkBuscarExtra('procuracao'));
    check(ex.some((x) => /achado no texto/.test(x.sub)), 'a busca do Início também acha pelo texto lido');
  }
  // abrir pelo visualizador
  await p.locator('#perfilBody .prp.on .dk-abre', { hasText: 'Documento escaneado' }).first().click(); await p.waitForSelector('#vzOv', { timeout: 5000 });
  if (temBibliotecas()) { await p.waitForFunction(() => document.querySelectorAll('#vzOv .vz-pg canvas').length >= 1, null, { timeout: 20000 }).catch(() => { }); check(await p.evaluate(() => document.querySelectorAll('#vzOv .vz-pg').length) === 2, 'abre na janela de conferência com 2 páginas'); }
  await foto('conferir'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // cancelar: × pergunta e descarta
  await p.click('#perfilBody .prp.on .dk-scn summary'); await p.click('#perfilBody .prp.on .dk-scn [data-dk="escanear"]'); await p.waitForSelector('#scOv');
  await p.click('#scOv [data-sc="fechar"]'); await p.waitForTimeout(300);
  check(await p.locator('#scOv').count() === 0, '× fecha o escaneador vazio');
  // Foto simples continua (bandeja → PDF)
  await p.click('#perfilBody .prp.on .dk-scn summary'); await p.click('#perfilBody .prp.on .dk-scn [data-dk="foto"]');
  await p.setInputFiles('#perfilBody .prp.on .dk-cam', { name: 'f.jpg', mimeType: 'image/jpeg', buffer: await jpg(p, 1) }); await p.waitForTimeout(500);
  check(await p.locator('#perfilBody .prp.on .dk-foto .dk-fo').count() === 1, '"Foto simples" continua: a foto vai para a bandeja');
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
