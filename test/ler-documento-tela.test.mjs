// Ler dados de documentos (cliente/ler-documento.js + cliente/extrator-pessoa.js): folha "Conferir dados lidos", as 4 portas (menu ⋯ do documento, folha da minuta,
// ao escanear, cadastro do cliente), trava de pessoa, campo já preenchido só troca se marcado, CEP conferido na base (mock), nada de IA nem rede.
// Grupo 'documentos' (porta 8825):  node test/rodar.mjs ler-documento-tela   (FOTOS=<pasta> grava os prints). Documentos 100% sintéticos.
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
import { bibliotecas, temBibliotecas } from './_cdn.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8825', FOTOS = process.env.FOTOS || '';
const TOK = { dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = async (m, p, b, cab = {}) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK.dono, ...(b instanceof Uint8Array ? {} : { 'content-type': 'application/json' }), ...cab }, body: b === undefined ? undefined : (b instanceof Uint8Array ? b : JSON.stringify(b)) }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const enc = (s) => new TextEncoder().encode(s);
// PDF com texto de verdade (uma linha por Tj), como o de uma CNH digital ou de uma conta de luz
const pdfTexto = (linhas) => { const c = 'BT /F1 14 Tf\n' + linhas.map((l, i) => '1 0 0 1 40 ' + (780 - i * 22) + ' Tm (' + l.replace(/[()\\]/g, '') + ') Tj').join('\n') + '\nET'; const o = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', '<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']; let s = '%PDF-1.4\n', off = []; o.forEach((x, i) => { off.push(s.length); s += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; }); const xr = s.length; s += 'xref\n0 ' + (o.length + 1) + '\n0000000000 65535 f \n' + off.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (o.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF'; return enc(s); };
const envia = (nome, bytes, cli, cat) => api('POST', '/api/documentos', bytes, { 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent(nome), 'x-cliente': cli, 'x-categoria': cat || 'identidade' });
const agora = new Date().toISOString();
const ficha = async (id) => ((await api('GET', '/api/db/clientes')).j.docs || []).find((d) => d.id === id)?.data || {};

await api('PUT', '/api/db/clientes/ld-a', { nome: 'Joana Pereira Lima', pagador: 'cliente', criadoEm: agora });
await api('PUT', '/api/db/clientes/ld-b', { nome: 'Marcos Antonio Rocha', pagador: 'cliente', criadoEm: agora, qual: { sexo: 'M', nacionalidade: 'brasileiro', cpf: '111.444.777-35', cep: '75.650-000', logradouro: 'Rua Antiga', cidade: 'Morrinhos', uf: 'GO' } });
await api('PUT', '/api/db/clientes/ld-c', { nome: 'Joana Pereira Lima', pagador: 'cliente', criadoEm: agora });
await api('PUT', '/api/db/clientes/ld-ma', { nome: 'Joana Pereira Lima', pagador: 'cliente', criadoEm: agora });
await api('PUT', '/api/db/clientes/ld-mc', { nome: 'Joana Pereira Lima', pagador: 'cliente', criadoEm: agora });
const CNH = ['REPUBLICA FEDERATIVA DO BRASIL', 'CARTEIRA NACIONAL DE HABILITACAO', '2 e 1 NOME E SOBRENOME', 'JOANA PEREIRA LIMA', '3 DATA, LOCAL E UF DE NASCIMENTO', '01/01/1985', '4d CPF 529.982.247-25', '4b DOC. IDENTIDADE / ORG. EMISSOR / UF', '2345678 SSP GO'];
const LUZ = ['ENEL DISTRIBUICAO GOIAS', 'FATURA DE ENERGIA ELETRICA', 'CLIENTE: JOANA PEREIRA LIMA', 'RUA DAS FLORES, 123 QD 4 LT 5', 'SETOR BUENO', '74215-030 GOIANIA - GO', 'UNIDADE CONSUMIDORA 12345 VENCIMENTO 10/12/2026'];
const OUTRA = ['CARTEIRA NACIONAL DE HABILITACAO', 'NOME E SOBRENOME', 'CARLOS EDUARDO MENDES', '4d CPF 111.444.777-35', 'DOC. IDENTIDADE / ORG. EMISSOR / UF', '9876543 SSP GO'];
for (const id of ['ld-a', 'ld-c']) { await envia('CNH digital.pdf', pdfTexto(CNH), id); await envia('Conta de luz.pdf', pdfTexto(LUZ), id, 'residencia'); await envia('RG de outra pessoa.pdf', pdfTexto(OUTRA), id); }
for (const id of ['ld-ma', 'ld-mc']) await envia('CNH digital.pdf', pdfTexto(CNH), id);
await envia('CNH do Marcos.pdf', pdfTexto(['CARTEIRA NACIONAL DE HABILITACAO', 'NOME E SOBRENOME', 'MARCOS ANTONIO ROCHA', '4d CPF 529.982.247-25', 'DOC. IDENTIDADE / ORG. EMISSOR / UF', '1357924 SSP GO']), 'ld-b');

const br = await chromium.launch(); const erros = [];
const txt = (p, s) => p.evaluate((q) => ((document.querySelector(q) || { innerText: '' }).innerText || '').replace(/\s+/g, ' '), s);
// foto sintética de um RG/CNH: letras grandes e pretas num fundo branco (o OCR é o do escaneador, Tesseract)
const desenharRg = () => { const c = document.createElement('canvas'); c.width = 1500; c.height = 1000; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1500, 1000); x.fillStyle = '#000'; x.font = 'bold 54px Arial';
  const l = ['REGISTRO GERAL 1234567', 'NOME', 'LUCAS HENRIQUE MARTINS', 'CPF 529.982.247-25', 'SEXO M', 'NACIONALIDADE BRASILEIRO']; l.forEach((t, i) => x.fillText(t, 70, 130 + i * 140)); return c.toDataURL('image/jpeg', 0.92); };
for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel });
  await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]); if (temBibliotecas()) await bibliotecas(ctx);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.route(/fonts\./, (x) => x.abort());
  await p.route(/viacep\.com\.br/, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cep: '74215-030', logradouro: 'Rua das Flores', bairro: 'Setor Bueno', localidade: 'Goiânia', uf: 'GO' }) }));
  await p.route(/brasilapi|awesomeapi/, (x) => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForTimeout(3000);
  const ver = async (t = 20000) => { try { await p.waitForSelector('#lpOv .lp-fl', { timeout: t }); } catch (e) { console.log('  (folha: ' + (await txt(p, '#lpOv')) + ')'); console.log('  (medidas: ' + JSON.stringify(await p.evaluate(() => { const g = (i) => { const e = document.getElementById(i); if (!e) return null; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return [Math.round(r.width), Math.round(r.height), c.display, c.flex, c.overflow]; }; return { corpo: g('lpCorpo'), topo: g('lpTopo'), pe: g('lpPe'), card: g('lpOv') && document.querySelector('#lpOv .ld-card') ? [Math.round(document.querySelector('#lpOv .ld-card').getBoundingClientRect().height)] : null }; })) + ')'); console.log('  (html: ' + (await p.evaluate(() => (document.getElementById('lpCorpo') || {}).innerHTML)).slice(0, 600) + ')'); await p.screenshot({ path: '/tmp/claude-0/ld/debug.png' }); throw e; } };
  const foto = async (n) => { if (FOTOS) await p.screenshot({ path: FOTOS + '/lp-' + n + '-' + vn + '.png' }); };
  const sufixo = vn === 'desktop' ? 'a' : 'c';   // cada visão usa um cliente (a gravação do desktop não atrapalha o celular)
  const CID = 'ld-' + sufixo;
  await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CID); await p.waitForTimeout(1500);
  await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1500);

  // ── porta 2: menu ⋯ do documento (PDF com texto: sem OCR)
  const linha = (nome) => p.locator('#perfilBody .prp.on .dk-lin', { hasText: nome }).first();
  await linha('CNH').locator('summary').click(); await p.waitForTimeout(200);
  check(await linha('CNH').locator('[data-dk="ler"]').count() === 1 && /Ler dados do documento/.test(await linha('CNH').locator('.dk-menu').innerText()), 'o menu ⋯ do documento tem "Ler dados do documento"');
  await linha('CNH').locator('[data-dk="ler"]').click(); await ver();
  const f1 = await txt(p, '#lpOv');
  check(/Conferir dados lidos/.test(f1) && /CNH/.test(f1) && /Joana Pereira Lima/.test(f1) && /confere com o cadastro/.test(f1), 'a folha abre com o tipo (CNH), o nome lido e "confere com o cadastro"');
  check(/CPF/.test(f1) && /529\.982\.247-25/.test(await p.inputValue('#lpOv [data-lpv="cpf"]')) && await p.locator('#lpOv .lp-fl', { hasText: 'CPF' }).locator('.lp-s-provado').count() === 1, 'CPF lido com o selo "conferido" (dígitos verificadores)');
  check(await p.inputValue('#lpOv [data-lpv="rg"]') === '2345678' && await p.inputValue('#lpOv [data-lpv="rgOrgao"]') === 'SSP/GO' && await p.locator('#lpOv .lp-fl', { hasText: 'RG (número)' }).locator('.lp-s-lido').count() === 1, 'RG e órgão lidos, o RG com selo "lido" (não há conta para provar o RG)');
  check(await p.locator('#lpOv [data-lpk]:checked').count() === 3 && /Preencher a ficha \(3\)/.test(await txt(p, '#lpAplicar')), 'já vêm marcados os 3 campos vazios na ficha (CPF, RG, órgão)');
  await foto('conferir');
  relatar(check, vn + ': layout da folha de conferência', await auditar(p, '#lpOv', { celular: cel }));
  await p.fill('#lpOv [data-lpv="rg"]', '2345679'); await p.waitForTimeout(100);   // a pessoa corrige o RG antes de aplicar
  await p.click('#lpAplicar'); await p.waitForFunction(() => !document.getElementById('lpOv'), null, { timeout: 8000 }); await p.waitForTimeout(500);
  let cl = await ficha(CID); const q1 = cl.qual || {};
  check(q1.cpf === '529.982.247-25' && q1.rg === '2345679' && q1.rgOrgao === 'SSP/GO', 'gravou na ficha só o que foi marcado, com o RG corrigido pela pessoa (' + [q1.cpf, q1.rg, q1.rgOrgao].join(' | ') + ')');
  check(!q1.sexo && !q1.logradouro, 'sexo e endereço continuam vazios (não foram lidos nem deduzidos)');

  // ── trava de pessoa: documento de outra pessoa
  await linha('outra pessoa').locator('summary').click(); await linha('outra pessoa').locator('[data-dk="ler"]').click(); await ver();
  check(/O nome do documento é outro/.test(await txt(p, '#lpOv')) && /Carlos Eduardo Mendes/.test(await txt(p, '#lpOv')), 'documento de outra pessoa: avisa que o nome é outro');
  check(await p.locator('#lpOv [data-lpk]:checked').count() === 0, 'nada vem marcado quando é outra pessoa');
  await p.click('#lpAplicar'); await p.waitForTimeout(300);
  check(/Marque ao menos um dado/.test(await txt(p, '#lpOv')) && await p.locator('#lpOv').count() === 1, 'sem marcar nada, não preenche (pede para marcar)');
  await p.click('#lpOv [data-lp="fechar"]'); await p.waitForTimeout(200);
  cl = await ficha(CID); check(((cl.qual || {}).cpf) === '529.982.247-25', 'a ficha continuou com o CPF certo');

  // ── comprovante de residência: CEP conferido na base (mock) traz rua, bairro, cidade e UF
  await linha('Conta de luz').locator('summary').click(); await linha('Conta de luz').locator('[data-dk="ler"]').click(); await ver(); await p.waitForTimeout(1200);
  const f3 = await txt(p, '#lpOv');
  check(/comprovante de residência/.test(f3) && await p.inputValue('#lpOv [data-lpv="cep"]') === '74.215-030' && await p.locator('#lpOv .lp-fl', { hasText: 'CEP' }).locator('.lp-s-provado').count() === 1, 'comprovante: CEP lido e conferido na base dos Correios');
  check(await p.inputValue('#lpOv [data-lpv="logradouro"]') === 'Rua das Flores' && await p.inputValue('#lpOv [data-lpv="numero"]') === '123' && await p.inputValue('#lpOv [data-lpv="bairro"]') === 'Setor Bueno' && await p.inputValue('#lpOv [data-lpv="cidade"]') === 'Goiânia' && await p.inputValue('#lpOv [data-lpv="uf"]') === 'GO', 'rua, bairro, cidade e UF vêm da base; o número 123 vem do documento (' + (await p.locator('#lpOv [data-lpv]').evaluateAll((l) => l.map((i) => i.dataset.lpv + '=' + i.value).join(' | '))) + ')');
  check(!/RG \(número\)/.test(f3), 'comprovante nunca produz RG');
  await foto('comprovante');
  await p.click('#lpAplicar'); await p.waitForFunction(() => !document.getElementById('lpOv'), null, { timeout: 8000 }); await p.waitForTimeout(500);
  cl = await ficha(CID); const q2 = cl.qual || {};
  check(q2.cep === '74.215-030' && q2.logradouro === 'Rua das Flores' && q2.numero === '123' && q2.cidade === 'Goiânia' && q2.uf === 'GO' && q2.cpf === '529.982.247-25', 'endereço gravado e o CPF anterior preservado (' + JSON.stringify(q2) + ')');

  // ── campo já preenchido só troca se a pessoa marcar (cliente ld-b já tem CPF e endereço)
  if (vn === 'desktop') {
    await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), 'ld-b'); await p.waitForTimeout(1200);
    await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1200);
    await linha('CNH do Marcos').locator('summary').click(); await linha('CNH do Marcos').locator('[data-dk="ler"]').click(); await ver();
    const lc = p.locator('#lpOv .lp-fl', { hasText: 'CPF' });
    check(/na ficha: 111\.444\.777-35 \(marque para trocar\)/.test(await lc.innerText().then((t) => t.replace(/\s+/g, ' '))) && await lc.locator('[data-lpk]').isChecked() === false, 'CPF diferente do que já está na ficha: mostra os dois e NÃO vem marcado');
    check(await p.locator('#lpOv .lp-fl', { hasText: 'RG (número)' }).locator('[data-lpk]').isChecked(), 'RG (vazio na ficha) vem marcado');
    await p.click('#lpAplicar'); await p.waitForFunction(() => !document.getElementById('lpOv'), null, { timeout: 8000 }); await p.waitForTimeout(500);
    cl = await ficha('ld-b'); check(cl.qual.cpf === '111.444.777-35' && cl.qual.rg === '1357924', 'o CPF antigo ficou (não foi trocado sem marcar) e o RG novo entrou');
    await linha('CNH do Marcos').locator('summary').click(); await linha('CNH do Marcos').locator('[data-dk="ler"]').click(); await ver();
    await p.locator('#lpOv .lp-fl', { hasText: 'CPF' }).locator('[data-lpk]').check(); await p.click('#lpAplicar'); await p.waitForFunction(() => !document.getElementById('lpOv'), null, { timeout: 8000 }); await p.waitForTimeout(500);
    cl = await ficha('ld-b'); check(cl.qual.cpf === '529.982.247-25', 'marcando o CPF, ele é trocado');
    await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CID); await p.waitForTimeout(1200);
  }

  // ── porta 3: folha da minuta ("Ler de um documento" ao lado de "Completar")
  await p.evaluate((id) => { document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')); window.__horusTeste.mnNova({ cid: id, modelo: 'procuracao' }); }, 'ld-m' + sufixo); await p.waitForTimeout(1500);
  const faltaTxt = () => txt(p, '#overlayMn .esq-card'); check(/falta:[^]*CPF/.test(await faltaTxt()), 'antes: a minuta diz que falta o CPF');
  const btn = p.locator('#overlayMn [data-mna="ler"]').first();
  check(await btn.count() === 1 && /Ler de um documento/.test(await btn.innerText()), 'a folha da minuta mostra "Ler de um documento" quando falta dado');
  await btn.click(); await p.waitForSelector('#lpOv .lp-doc button', { timeout: 8000 });
  check(await p.locator('#lpOv [data-lp="doc"]').count() === 1 && await p.locator('#lpOv [data-lp="escanear"]').count() === 1, 'a escolha lista os PDFs/fotos do cliente e oferece "Escanear agora"');
  await foto('escolher');
  await p.locator('#lpOv [data-lp="doc"]', { hasText: 'CNH digital' }).first().click(); await p.waitForSelector('#lpOv .lp-fl, #lpOv .ld-aviso', { timeout: 20000 }); await p.waitForTimeout(500);
  await p.locator('#lpOv').evaluate((o) => o.querySelectorAll('[data-lpk]').forEach((c) => { if (!c.checked && !c.disabled) c.click(); }));
  await p.click('#lpAplicar').catch(() => { }); await p.waitForFunction(() => !document.getElementById('lpOv'), null, { timeout: 8000 }).catch(() => { }); await p.waitForTimeout(600);
  check(await p.locator('#lpOv').count() === 0 && !/CPF/.test(await faltaTxt()) && /sexo/.test(await faltaTxt()), 'depois de preencher, a minuta já não lista o CPF como faltando; o sexo continua faltando (a CNH não traz sexo e o app não deduz do nome)');
  await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));

  // ── porta 4: cadastro (cliente novo): escolher uma FOTO, OCR no aparelho, nome e dados vão para o formulário
  await p.evaluate(() => { document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')); window.__horusTeste.fichas.abrirClienteEdit({}); }); await p.waitForTimeout(800);
  check(await p.locator('#cfq_ler').count() === 1 && /Preencher lendo um documento/.test(await p.locator('#cfq_ler').innerText()), 'o cadastro do cliente tem "Preencher lendo um documento"');
  await p.locator('#cfq_ler').scrollIntoViewIfNeeded(); await p.click('#cfq_ler'); await p.waitForSelector('#lpOv [data-lp="arquivo-form"]', { timeout: 5000 });
  check(await p.locator('#lpOv [data-lp="escanear-form"]').count() === 1 && /não é guardado/.test(await txt(p, '#lpOv')), 'oferece escanear ou escolher arquivo, e avisa que o documento não é guardado');
  const jpg = Buffer.from((await p.evaluate(desenharRg)).split(',')[1], 'base64');
  await p.setInputFiles('#lpArq', { name: 'rg.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await p.waitForSelector('#lpOv .lp-fl', { timeout: 120000 });
  const f5 = await txt(p, '#lpOv'); await foto('cadastro-foto');
  check(/Lucas Henrique Martins/i.test(f5) || await p.locator('#lpOv [data-lpv="nome"]').count() === 1, 'a foto foi lida (OCR no aparelho) e o nome apareceu: ' + (await p.locator('#lpOv [data-lpv="nome"]').count() ? await p.inputValue('#lpOv [data-lpv="nome"]') : '(sem nome)'));
  check(await p.inputValue('#lpOv [data-lpv="cpf"]') === '529.982.247-25', 'o CPF da foto foi lido e conferido pelos dígitos');
  await p.click('#lpAplicar'); await p.waitForFunction(() => !document.getElementById('lpOv'), null, { timeout: 8000 }); await p.waitForTimeout(400);
  check(await p.inputValue('#cfq_cpf') === '529.982.247-25' && (await p.inputValue('#cliNomeInput')).length > 5, 'o cadastro foi preenchido (CPF e nome) e ainda precisa ser salvo pela pessoa');
  check(await p.locator('#overlayClienteEdit.show').count() === 1, 'o cadastro continua aberto, para conferir e salvar');
  await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));

  // ── porta 1: ao terminar de escanear na ficha do cliente
  if (vn === 'desktop') {
    await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), 'ld-a'); await p.waitForTimeout(1200);
    await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1200);
    await p.click('#perfilBody .prp.on .dk-scn summary'); await p.click('#perfilBody .prp.on .dk-scn [data-dk="escanear"]'); await p.waitForSelector('#scOv', { timeout: 5000 });
    await p.setInputFiles('#scCam', { name: 'rg.jpg', mimeType: 'image/jpeg', buffer: jpg });
    await p.waitForSelector('#scAjImg', { timeout: 10000 }); await p.click('#scOv [data-sc="inteira"]').catch(() => { }); await p.click('#scOv [data-sc="recortar"]'); await p.waitForSelector('#scRes canvas', { timeout: 10000 });
    await p.click('#scOv [data-sc="usar"]'); await p.waitForSelector('#scGrade .sc-mini', { timeout: 10000 });
    await p.click('#scOv [data-sc="guardar"]');
    await p.waitForSelector('#lpOv', { timeout: 120000 }); await ver();
    check(await p.locator('#scOv').count() === 0 && /Conferir dados lidos/.test(await txt(p, '#lpOv')) && await p.inputValue('#lpOv [data-lpv="cpf"]') === '529.982.247-25', 'ao terminar de escanear um documento com dados, a folha de conferência abre sozinha');
    check(/O nome do documento é outro/.test(await txt(p, '#lpOv')), 'e, como o nome do documento (Lucas…) não é o da cliente, avisa e nada vem marcado');
    await p.click('#lpOv [data-lp="fechar"]');
  }
  check(await p.locator('#lpOv').count() === 0, 'a folha fecha pelo ×/Cancelar');
}
console.log('\n— erros de página'); check(erros.length === 0, 'nenhum erro de página: ' + erros.slice(0, 3).join(' | '));
await br.close();
console.log(falhas ? '\nFALHAS: ' + falhas : '\nTudo certo.'); process.exit(falhas ? 1 : 0);
