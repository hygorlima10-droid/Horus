// Escaneador em lote (cliente/scanner.js): câmera contínua (câmera falsa do navegador), várias páginas em sequência, recorte automático em
// fundo colorido, conferência no fim, filtro para todas, PDF com todas as páginas; e o caminho sem câmera direta (uma foto por toque).
// Grupo 'documentos' (porta 8825):  node test/rodar.mjs scanner-lote-tela   (FOTOS=<pasta> grava os prints)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditar, relatar } from './_layout.mjs';
const rq = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = rq('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8825', FOTOS = process.env.FOTOS || '';
const TOK = { dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const dir = mkdtempSync(join(tmpdir(), 'scl-'));
const CL = 'cl1';
// cena sintética: folha azul-clara sobre carpete listrado vermelho/bege (o caso que o reconhecimento antigo errava)
const W = 1280, H = 960, Q = [[430, 90], [850, 120], [880, 870], [400, 840]];
const desenhar = ([W, H, Q]) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#c8a98a' : '#9a2f2f'; x.fillRect(0, i * H / 24, W, H / 24 + 1); }
  for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? 'rgba(80,40,40,.18)' : 'rgba(255,240,220,.12)'; x.fillRect(i * W / 40, 0, W / 40, H); }
  x.beginPath(); x.moveTo(...Q[0]); x.lineTo(...Q[1]); x.lineTo(...Q[2]); x.lineTo(...Q[3]); x.closePath(); x.fillStyle = '#cfe0f5'; x.fill();
  x.save(); x.clip();
  const ax = (Q[1][0] - Q[0][0]) / 600, ay = (Q[1][1] - Q[0][1]) / 600, bx = (Q[3][0] - Q[0][0]) / 800, by = (Q[3][1] - Q[0][1]) / 800;
  x.setTransform(ax, ay, bx, by, Q[0][0], Q[0][1]); x.fillStyle = '#10243f'; x.font = 'bold 40px Arial'; x.fillText('MANIFESTO DE ASSINATURAS', 30, 80);
  x.font = '26px Arial'; for (let i = 0; i < 20; i++) x.fillText('Linha ' + (i + 1) + ' do documento assinado digitalmente.', 30, 150 + i * 34);
  x.restore();
  return c.toDataURL('image/jpeg', 0.92);
};
// vídeo da câmera falsa: a mesma cena, em MJPEG
const pg0 = await (await chromium.launch()).newPage(); await pg0.setContent('<body></body>');
const jpg = Buffer.from((await pg0.evaluate(desenhar, [W, H, Q])).split(',')[1], 'base64'); await pg0.context().browser().close();
writeFileSync(join(dir, 'cena.jpg'), jpg);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', join(dir, 'cena.jpg'), '-t', '2', '-r', '10', '-f', 'mjpeg', join(dir, 'cena.mjpeg')]);
const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + join(dir, 'cena.mjpeg')] });
const erros = [];
const txt = (p, s) => p.evaluate((q) => ((document.querySelector(q) || { innerText: '' }).innerText || '').replace(/\s+/g, ' '), s);
const abrir = async (p, foto) => {
  await p.goto(B + '/'); await p.waitForTimeout(3000);
  await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CL); await p.waitForTimeout(1500);
  await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1500);
  await p.click('#perfilBody .prp.on .dk-scn summary'); await p.click('#perfilBody .prp.on .dk-scn [data-dk="escanear"]'); await p.waitForSelector('#scOv', { timeout: 5000 });
};
for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, permissions: ['camera'] });
  await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, (x) => x.abort());
  p.on('dialog', (d) => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  const foto = async (n) => { if (FOTOS) await p.screenshot({ path: FOTOS + '/scl-' + n + '-' + vn + '.png' }); };
  const antes = null;
  await abrir(p);
  check(await p.locator('#scOv [data-sc="lote"]').count() === 1 && /Escanear em lote/.test(await txt(p, '#scPe')), 'a tela inicial tem o botão "Escanear em lote"');
  // --- câmera contínua
  await p.click('#scOv [data-sc="lote"]'); await p.waitForSelector('#scVid', { timeout: 5000 });
  await p.waitForFunction(() => { const o = document.getElementById('scObt'), v = document.getElementById('scVid'); return o && !o.disabled && v && v.videoWidth > 0; }, null, { timeout: 15000 });
  check(/Escanear em lote/.test(await txt(p, '#scOv .sc-top')) && await p.locator('#scObt').isVisible(), 'abre a câmera contínua com o botão redondo de disparo');
  check((await p.evaluate(() => document.getElementById('scObt').getBoundingClientRect().width)) >= 64, 'o botão de disparo é grande (dá para tocar sem olhar)');
  await foto('camera');
  relatar(check, vn + ': layout da câmera em lote', await auditar(p, '#scOv', { celular: cel }));
  for (let i = 1; i <= 3; i++) {
    await p.waitForFunction(() => { const o = document.getElementById('scObt'); return o && !o.disabled; }, null, { timeout: 15000 });
    await p.click('#scObt');
    await p.waitForFunction((n) => /^(\d+) página/.test((document.getElementById('scLoteN') || { textContent: '' }).textContent) && +RegExp.$1 >= n - 1, i, { timeout: 15000 });
  }
  await p.waitForFunction(() => /^3 páginas$/.test((document.getElementById('scLoteN') || { textContent: '' }).textContent.trim()), null, { timeout: 30000 });
  check(true, 'três fotos em sequência, o contador mostra "3 páginas"');
  check(await p.locator('#scLoteMini img').count() === 1, 'a miniatura da última página aparece ao lado do contador');
  await foto('camera-3');
  await p.click('#scLoteOk'); await p.waitForSelector('#scGrade .sc-mini', { timeout: 10000 });
  check(await p.locator('#scGrade .sc-mini').count() === 3 && /3 páginas/.test(await txt(p, '#scOv .sc-top')), 'ao concluir, as 3 páginas estão na conferência');
  check(await p.evaluate(() => !document.getElementById('scVid')) && await p.evaluate(() => true), 'a câmera foi desligada');
  check(await p.locator('#scTodas [data-v="doc"].on').count() === 1 && await p.locator('#scTodas [data-sc="filtrotodas"]').count() === 3, 'há o filtro "para todas as páginas" (Documento já escolhido)');
  check(await p.locator('#scGrade .sc-mini i').count() === 0, 'nenhuma página ficou marcada "Conferir": a folha azul sobre o carpete foi reconhecida sozinha nas 3');
  await foto('conferencia');
  relatar(check, vn + ': layout da conferência', await auditar(p, '#scOv', { celular: cel }));
  // --- abrir uma página: cantos achados sozinhos
  await p.click('#scGrade .sc-mini[data-i="1"]'); await p.waitForSelector('#scAjImg', { timeout: 10000 }); await p.waitForTimeout(400);
  const pts = (await p.getAttribute('#scPoly', 'points')).split(' ').map((s) => s.split(',').map(Number));
  const dim = await p.evaluate(() => { const s = document.getElementById('scAjSvg').getAttribute('viewBox').split(' '); return [+s[2], +s[3]]; });
  const dist = pts.map((c, i) => Math.hypot(c[0] / dim[0] - Q[i][0] / W, c[1] / dim[1] - Q[i][1] / H) * Math.hypot(W, H));
  check(pts.length === 4 && Math.max(...dist) < 40, 'os 4 cantos caíram na folha azul sobre o carpete (erro máximo ' + Math.round(Math.max(...dist)) + ' px de 1600)');
  await foto('ajuste');
  await p.click('#scOv [data-sc="recortar"]'); await p.waitForSelector('#scRes canvas', { timeout: 10000 });
  await p.click('#scOv [data-sc="usar"]'); await p.waitForSelector('#scGrade .sc-mini', { timeout: 10000 });
  check(await p.locator('#scGrade .sc-mini').count() === 3, 'ajustar uma página e usar de novo mantém as 3 páginas');
  // abrir e cancelar
  await p.click('#scGrade .sc-mini[data-i="0"]'); await p.waitForSelector('#scAjImg'); await p.click('#scOv [data-sc="fechar"]'); await p.waitForSelector('#scGrade .sc-mini');
  check(await p.locator('#scGrade .sc-mini').count() === 3, 'abrir e fechar sem usar não perde a página');
  // --- filtro para todas
  const cinza = (src) => p.evaluate(async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, Math.abs(d[i] - d[i + 1]), Math.abs(d[i + 1] - d[i + 2])); return m; }, src);
  const thumbs = () => p.evaluate(() => Array.from(document.querySelectorAll('#scGrade .sc-mini img')).map((i) => i.src));
  const t0 = await thumbs(); check((await Promise.all(t0.map(cinza))).every((m) => m <= 6), 'com o filtro Documento as páginas saem sem cor');
  await p.click('#scTodas [data-v="cor"]'); await p.waitForFunction(() => !document.querySelector('#scTodas button[disabled]') && document.querySelector('#scTodas [data-v="cor"].on'), null, { timeout: 30000 });
  const t1 = await thumbs(); check(t1.length === 3 && (await Promise.all(t1.map(cinza))).every((m) => m > 12), 'Colorido aplicado às 3 páginas de uma vez (todas voltaram a ter cor)');
  await foto('filtro-cor');
  await p.click('#scTodas [data-v="cinza"]'); await p.waitForFunction(() => !document.querySelector('#scTodas button[disabled]') && document.querySelector('#scTodas [data-v="cinza"].on'), null, { timeout: 30000 });
  const t2 = await thumbs(); check(t2.length === 3 && (await Promise.all(t2.map(cinza))).every((m) => m <= 6) && t2[0] !== t1[0], 'Cinza aplicado às 3 páginas de uma vez');
  // --- guardar como PDF (3 páginas)
  await p.uncheck('#scOcr');
  const esperaPost = p.waitForResponse((r) => r.url().endsWith('/api/documentos') && r.request().method() === 'POST', { timeout: 60000 });
  await p.click('#scOv [data-sc="guardar"]'); const rsp = await esperaPost; const doc = await rsp.json();
  check(rsp.status() === 201 && doc.tipo === 'pdf', 'guardou o PDF do lote na ficha');
  const bytes = Buffer.from(await (await fetch(B + '/api/documentos/' + doc.id + '/arquivo', { headers: { cookie: 'sessao=' + TOK.dono } })).arrayBuffer());
  const f = join(dir, 'lote-' + vn + '.pdf'); writeFileSync(f, bytes);
  const py = execFileSync('python3', ['-I', '-c', 'import sys,pypdf;r=pypdf.PdfReader(sys.argv[1]);print(len(r.pages))', f]).toString().trim();
  check(py === '3', 'o PDF tem as 3 páginas (' + py + ')');
  // --- sem câmera direta: cai no "uma foto por toque", já recortada
  const p2 = await ctx.newPage(); p2.on('pageerror', (e) => erros.push(e.message)); await p2.route(/fonts\.|viacep|brasilapi|awesomeapi/, (x) => x.abort());
  await p2.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('negado'), { name: 'NotAllowedError' })); });
  await abrir(p2);
  await p2.click('#scOv [data-sc="lote"]'); await p2.waitForSelector('#scOv .sc-aviso', { timeout: 8000 });
  check(/bloqueada/.test(await txt(p2, '#scOv .sc-aviso')) && await p2.locator('#scOv [data-sc="camlote"]').count() === 1, 'câmera bloqueada: o app avisa e oferece "Fotografar a próxima"');
  const tirar = async (nome) => { const [fc] = await Promise.all([p2.waitForEvent('filechooser'), p2.click('#scOv [data-sc="camlote"]')]); await fc.setFiles({ name: nome, mimeType: 'image/jpeg', buffer: jpg }); };
  await tirar('a.jpg');
  await p2.waitForSelector('#scGrade .sc-mini', { timeout: 15000 });
  check(await p2.locator('#scAjImg').count() === 0 && await p2.locator('#scGrade .sc-mini').count() === 1, 'a foto do lote entra direto na conferência, já recortada (sem passar pelo ajuste)');
  await tirar('b.jpg');
  await p2.waitForFunction(() => document.querySelectorAll('#scGrade .sc-mini').length === 2, null, { timeout: 15000 });
  check(await p2.locator('#scGrade .sc-mini i').count() === 0, 'e o recorte automático acertou também nas fotos do celular');
  await p2.close();
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
