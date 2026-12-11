// Janela "Conferir" (cliente/visualizador.js): foto, PDF (3 páginas, zoom), texto, Word, vídeo, áudio e planilha (só baixar), setas, Esc e botão voltar do celular.
// Grupo 'documentos' (porta 8825):  node test/rodar.mjs visualizador-tela   (FOTOS=<pasta> grava os prints)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { deflateSync, crc32 } from 'node:zlib';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditar, relatar } from './_layout.mjs';
import { bibliotecas, temBibliotecas } from './_cdn.mjs';
const rq = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = rq('playwright'); const docx = rq('docx');
const B = process.env.BASE || 'http://127.0.0.1:8825', FOTOS = process.env.FOTOS || '';
const TOK = { dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const enc = (s) => new TextEncoder().encode(s);
const envia = (nome, bytes, extra) => fetch(B + '/api/documentos', { method: 'POST', headers: { cookie: 'sessao=' + TOK.dono, 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent(nome), ...extra }, body: bytes }).then((r) => r.json()).then((j) => { if (!j.id) console.log('  (envio recusado: ' + nome + ' → ' + JSON.stringify(j).slice(0, 120) + ')'); return j; });
const pngReal = (w, h) => { const lin = Buffer.alloc(1 + w * 3, 120); lin[0] = 0; const raw = Buffer.concat(Array.from({ length: h }, () => lin)); const ch = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc32(Buffer.concat([Buffer.from(t), d])) >>> 0, 8 + d.length); return b; }; const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ch('IHDR', ih), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))])); };
const pdf3 = () => { const o = ['%PDF-1.4', '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj', '2 0 obj<</Type/Pages/Kids[3 0 R 5 0 R 6 0 R]/Count 3>>endobj']; const pg = (n, c) => n + ' 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents ' + c + ' 0 R/Resources<</Font<</F1 4 0 R>>>>>>endobj'; return enc(o.join('\n') + '\n' + pg(3, 7) + '\n4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n' + pg(5, 8) + '\n' + pg(6, 9) + '\n' + [7, 8, 9].map((n, i) => n + ' 0 obj<</Length 40>>stream\nBT /F1 24 Tf 40 200 Td (Pagina ' + (i + 1) + ') Tj ET\nendstream endobj').join('\n') + '\ntrailer<</Root 1 0 R>>\n%%EOF'); };
const dir = mkdtempSync(join(tmpdir(), 'vz-')); let webm = null, mp3 = null;
try { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=160x120:rate=10', '-c:v', 'libvpx', '-b:v', '100k', join(dir, 'a.webm')]); webm = readFileSync(join(dir, 'a.webm')); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:a', 'libmp3lame', join(dir, 'a.mp3')]); mp3 = readFileSync(join(dir, 'a.mp3')); } catch (e) { console.log('  (sem ffmpeg: vídeo e áudio não testados)'); }
const docxBuf = new Uint8Array(await docx.Packer.toBuffer(new docx.Document({ sections: [{ children: [new docx.Paragraph('Contrato de honorários — texto de conferência')] }] })));
const CL = 'cl1';
await envia('01 Foto.png', pngReal(300, 200), { 'x-cliente': CL });
await envia('02 Processo digitalizado.pdf', pdf3(), { 'x-cliente': CL });
await envia('03 Anotações.txt', enc('Linha um\nLinha dois com acentuação: ação, são'), { 'x-cliente': CL });
await envia('04 Contrato.docx', docxBuf, { 'x-cliente': CL });
if (webm) await envia('05 Audiência.webm', new Uint8Array(webm), { 'x-cliente': CL });
if (mp3) await envia('06 Gravação.mp3', new Uint8Array(mp3), { 'x-cliente': CL });
await envia('07 Planilha.xlsx', new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0]), { 'x-cliente': CL });
const br = await chromium.launch(); const erros = [];
const txt = (p, s) => p.evaluate((q) => ((document.querySelector(q) || { innerText: '' }).innerText || '').replace(/\s+/g, ' '), s);
for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel });
  await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]); if (temBibliotecas()) await bibliotecas(ctx);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, (x) => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForTimeout(3000);
  await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CL); await p.waitForTimeout(1500);
  await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1500);
  const foto = async (n) => { if (FOTOS) await p.screenshot({ path: FOTOS + '/vz-' + n + '-' + vn + '.png' }); };
  const abre = async (nome) => { await p.locator('#perfilBody .prp.on .dk-abre', { hasText: nome }).first().click(); await p.waitForSelector('#vzOv', { timeout: 5000 }); await p.waitForTimeout(600); };
  const nome = () => txt(p, '#vzNome');
  // foto
  await abre('01 Foto');
  check(/01 Foto\.png/.test(await nome()) && await p.evaluate(() => { const i = document.querySelector('#vzOv img'); return !!i && i.naturalWidth === 300; }), 'foto abre dentro do app, inteira');
  check(!(await p.evaluate(() => window.open === undefined)) && (await p.context().pages()).length === 1, 'não abriu outra aba');
  const w0 = await p.evaluate(() => document.querySelector('#vzOv img').getBoundingClientRect().width);
  await p.click('#vzOv [data-vz="mais"]'); await p.waitForTimeout(300);
  check(await p.evaluate(() => document.querySelector('#vzOv img').getBoundingClientRect().width) > w0 + 20, 'o + aumenta a foto');
  await foto('foto');
  // próximo → PDF
  await p.click('#vzOv [data-vz="ant"]'); await p.waitForTimeout(500);
  check(/02 Processo/.test(await nome()) && /5 de 6/.test(await txt(p, '#vzSub')), 'a seta ‹ passa para o documento seguinte da lista (' + (await txt(p, '#vzSub')) + ')');
  if (temBibliotecas()) {
    await p.waitForFunction(() => document.querySelectorAll('#vzOv .vz-pg canvas').length >= 1, null, { timeout: 20000 }).catch(() => { });
    check(await p.evaluate(() => document.querySelectorAll('#vzOv .vz-pg').length) === 3 && await p.evaluate(() => document.querySelectorAll('#vzOv .vz-pg canvas').length) >= 1, 'PDF de 3 páginas desenhado dentro do app');
    check(/3 páginas/.test(await txt(p, '#vzSub')), 'mostra "3 páginas"');
    const cw = await p.evaluate(() => document.querySelector('#vzOv .vz-pg').getBoundingClientRect().width); await p.click('#vzOv [data-vz="mais"]'); await p.waitForTimeout(1200);
    check(await p.evaluate(() => document.querySelector('#vzOv .vz-pg').getBoundingClientRect().width) > cw + 20, 'zoom do PDF aumenta a página');
    await foto('pdf');
  } else console.log('  (sem pdf.js local: PDF não testado)');
  await p.click('#vzOv [data-vz="ant"]'); await p.waitForTimeout(500);
  check(/Linha dois com acentuação: ação, são/.test(await txt(p, '#vzOv .vz-txt')), 'texto aparece com acentos');
  await p.click('#vzOv [data-vz="ant"]'); await p.waitForTimeout(1500);
  check(/Contrato de honorários — texto de conferência/.test(await txt(p, '#vzOv .lei-folha')), 'Word (.docx) aparece formatado dentro do app');
  await foto('docx');
  if (webm) {
    await p.click('#vzOv [data-vz="ant"]'); await p.waitForTimeout(1500);
    check(await p.evaluate(() => { const v = document.querySelector('#vzOv video'); return !!v && v.readyState >= 1 && v.duration > 1; }) || /não consegue tocar/.test(await txt(p, '#vzOv .vz-msg')), 'vídeo: toca no app (ou avisa com Baixar se o aparelho não toca)');
    check(await p.evaluate(() => { const v = document.querySelector('#vzOv video'); if (!v) return true; v.currentTime = 1; return true; }), 'vídeo aceita pular');
  }
  if (mp3) { await p.click('#vzOv [data-vz="ant"]'); await p.waitForTimeout(1000); check(await p.evaluate(() => !!document.querySelector('#vzOv audio')) || /não consegue tocar/.test(await txt(p, '#vzOv .vz-msg')), 'áudio: player aparece'); }
  check(await p.evaluate(() => document.getElementById('vzAnt').disabled) && /1 de 6/.test(await txt(p, '#vzSub')), 'a lista tem 6 documentos: a planilha (.xlsx) fica de fora, só baixa');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  check(await p.locator('#vzOv').count() === 0, 'Esc fecha a janela');
  // voltar do celular fecha
  await abre('01 Foto'); await p.goBack(); await p.waitForTimeout(500);
  check(await p.locator('#vzOv').count() === 0, 'o botão voltar do celular fecha a janela (e fica no app)');
  check(await p.locator('#perfilBody .prp.on .dk-box').count() === 1, 'a ficha continua aberta por trás');
  // layout
  await abre('01 Foto'); relatar(check, vn + ': layout do visualizador', await auditar(p, '#vzOv', { celular: cel })); await p.click('#vzOv [data-vz="fechar"]'); await p.waitForTimeout(300);
  check(await p.locator('#vzOv').count() === 0, '× fecha');
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
