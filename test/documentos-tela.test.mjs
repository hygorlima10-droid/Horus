// Documentos na tela (D2, D3 e D4): aba Documentos da ficha do cliente (enviar vários, arrastar e soltar, filtro por categoria, renomear, mudar categoria,
// marcar assinada, lixeira), "Gerados pelo Horus" com a situação da cópia assinada, "Guardar na ficha" e "Anexar assinada" nas minutas, aviso na Central de atenção,
// e a aba Documentos da ficha do processo (a procuração do cliente aparece marcada "do cliente"). Confere também o layout no desktop e no celular.
// Grupo 'documentos' (porta 8825):  node test/rodar.mjs documentos-tela     (FOTOS=<pasta> grava os prints)
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8825', FOTOS = process.env.FOTOS || '';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = async (n, m, p, b, cab = {}) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], ...(b instanceof Uint8Array ? {} : { 'content-type': 'application/json' }), ...cab }, body: b === undefined ? undefined : (b instanceof Uint8Array ? b : JSON.stringify(b)) }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const enc = (s) => new TextEncoder().encode(s);
const PDF = (t) => enc('%PDF-1.4\n' + (t || 'conteudo') + '\n%%EOF');
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const envia = (n, nome, bytes, extra = {}) => api(n, 'POST', '/api/documentos', bytes, { 'content-type': 'application/octet-stream', 'x-nome': encodeURIComponent(nome), ...extra });
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86400000).toISOString();
const P1 = '0000001-11.2024.8.09.0001', P1d = P1.replace(/\D/g, '');

// ---- dados: uma procuração já guardada pelo escritório (cliente Um) e duas minutas geradas há 10 dias
const CLI = { desktop: ['cl1', 'Cliente Um'], celular: ['cl3', 'Cliente Tres'] };
for (const [id] of Object.values(CLI)) await envia('dono', 'Procuração antiga.pdf', PDF('proc antiga'), { 'x-cliente': id, 'x-categoria': 'procuracao' });
const mk = (id, modelo, titulo, extra) => api('dono', 'PUT', '/api/db/minutas/' + id, { cid: 'cl1', clienteNome: 'Cliente Um', outros: [], outrosNomes: [], modelo, titulo, processo: '', atendimentoId: '', f: { data: dia(-10).slice(0, 10), acao: 'Ação de teste' }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: dia(-10), atualizadoEm: dia(-10), geradoEm: dia(-10), geradas: 1, ...extra });
await mk('dt-m1', 'contrato', 'Contrato de honorários'); await mk('dt-m2', 'procuracao', 'Procuração');
await mk('dt-m1c', 'contrato', 'Contrato de honorários', { cid: 'cl3', clienteNome: 'Cliente Tres' }); await mk('dt-m2c', 'procuracao', 'Procuração', { cid: 'cl3', clienteNome: 'Cliente Tres' });

const br = await chromium.launch(); const erros = [];
async function abrir(quem, larg, alt, cel) {
  const ctx = await br.newContext({ viewport: { width: larg, height: alt }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo' });
  await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(quem + ': ' + e.message)); await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, (x) => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForTimeout(3000); return p;
}
const txt = (p, s) => p.evaluate((q) => ((document.querySelector(q) || { innerText: '' }).innerText || '').replace(/\s+/g, ' '), s);
const foto = async (p, n) => { if (FOTOS) await p.screenshot({ path: FOTOS + '/dt-' + n + '.png' }); };
const linhas = (p) => p.locator('#perfilBody .prp.on .dk-lin').count();
const arq = (nome, bytes, mime) => ({ name: nome, mimeType: mime, buffer: Buffer.from(bytes) });

for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  console.log('\n══ ' + vn + ' — ficha do cliente (dono) ══');
  const p = await abrir('dono', w, h, cel);
  const R = '#overlayClientePerfil .modal';
  const CID = CLI[vn][0], M2 = cel ? 'dt-m2c' : 'dt-m2';
  await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), CID); await p.waitForTimeout(1500);
  const abas = (await p.locator('#pfAbas [role=tab]').allInnerTexts()).map((x) => x.replace(/\s+/g, ' '));
  check(abas.some((a) => /^Documentos/.test(a)) && !abas.some((a) => /^Minutas/.test(a)), 'a aba "Minutas" virou "Documentos" (' + abas.join(' | ') + ')');
  await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1200);
  check(await p.locator('#perfilBody .prp.on .dk-box').count() === 1 && await p.locator('#perfilBody .prp.on [data-dk="enviar"]').count() === 1, 'a aba tem o botão "Enviar arquivo"');
  check(/Procuração antiga\.pdf/.test(await txt(p, '#perfilBody .prp.on')) && await linhas(p) === 1, 'a procuração já guardada aparece na lista');
  await p.waitForFunction(() => /Minutas \(2\)/.test((document.querySelector('#perfilBody .prp.on') || { innerText: '' }).innerText), null, { timeout: 10000 }).catch(() => { });
  check(/Gerados pelo Horus/i.test(await txt(p, '#perfilBody .prp.on')) && /Minutas \(2\)/.test(await txt(p, '#perfilBody .prp.on')), 'as minutas geradas continuam na aba, em "Gerados pelo Horus" — ' + (await txt(p, '#perfilBody .prp.on')).slice(-300));
  const nTexto = await txt(p, '#perfilBody .prp.on');
  check(!/Nenhum documento ainda/.test(nTexto), 'sem texto de "nenhum documento" quando há documento');

  // enviar dois arquivos de uma vez (a categoria sai do nome do arquivo)
  await p.setInputFiles('#perfilBody .prp.on .dk-file', [arq('RG frente.png', PNG, 'image/png'), arq('Contrato assinado Maria.pdf', PDF('contrato'), 'application/pdf')]);
  await p.waitForFunction(() => document.querySelectorAll('#perfilBody .prp.on .dk-lin').length === 3, null, { timeout: 15000 }).catch(() => { });
  check(await linhas(p) === 3, 'dois arquivos enviados de uma vez entram na lista (3 no total)');
  let t = await txt(p, '#perfilBody .prp.on .dk-lista');
  check(/RG frente\.png[^]*Documentos pessoais/.test(t) && /Contrato assinado Maria\.pdf[^]*Contrato de honorários/.test(t), 'a categoria foi escolhida pelo nome (RG → Documentos pessoais; contrato → Contrato de honorários)');
  check(/Enviados|enviados/.test(await txt(p, '#perfilBody .prp.on .dk-st')), 'mensagem "arquivos enviados"');
  check(/^Documentos\s*3/.test((await p.locator('#pfAbas [data-v="doc"]').innerText()).replace(/\s+/g, ' ')), 'a aba mostra o número 3');
  await foto(p, vn + '-cliente-lista');
  relatar(check, vn + ': layout da aba Documentos do cliente', await auditar(p, R, { celular: cel }));

  // arrastar e soltar (computador)
  if (!cel) {
    await p.evaluate(() => { const bx = document.querySelector('#perfilBody .prp.on .dk-box'); const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0x25, 0x45, 0x4f, 0x46])], 'Prova arrastada.pdf', { type: 'application/pdf' })); bx.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); bx.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); });
    await p.waitForFunction(() => document.querySelectorAll('#perfilBody .prp.on .dk-lin').length === 4, null, { timeout: 15000 }).catch(() => { });
    check(await linhas(p) === 4 && /Prova arrastada\.pdf/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'arrastar e soltar um arquivo na área também envia');
  } else {
    await p.setInputFiles('#perfilBody .prp.on .dk-file', [arq('Prova arrastada.pdf', PDF('prova'), 'application/pdf')]);
    await p.waitForFunction(() => document.querySelectorAll('#perfilBody .prp.on .dk-lin').length === 4, null, { timeout: 15000 }).catch(() => { });
    check(await linhas(p) === 4, 'no celular o botão "Enviar arquivo" envia (4 na lista)');
  }
  // arquivo não aceito
  await p.setInputFiles('#perfilBody .prp.on .dk-file', [arq('pagina.html', enc('<html><script>alert(1)</script></html>'), 'text/html')]);
  await p.waitForSelector('#perfilBody .prp.on .dk-erro', { timeout: 10000 }).catch(() => { });
  check(/não é aceito|Não enviei/.test(await txt(p, '#perfilBody .prp.on .dk-erro')) && await linhas(p) === 4, 'HTML é recusado com mensagem clara e a lista não muda');

  // filtro por categoria
  const chips = await p.locator('#perfilBody .prp.on .dk-chips button').allInnerTexts();
  check(chips.length >= 3 && /^Todos/.test(chips[0]), 'filtro por categoria: ' + chips.join(' | '));
  await p.click('#perfilBody .prp.on .dk-chips [data-v="pessoais"]'); await p.waitForTimeout(200);
  check(await linhas(p) === 1 && /RG frente/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'filtrar "Documentos pessoais" mostra só o RG');
  await p.click('#perfilBody .prp.on .dk-chips [data-v=""]'); await p.waitForTimeout(200);

  // renomear, mudar categoria, marcar assinada
  const linhaRG = () => p.locator('#perfilBody .prp.on .dk-lin', { hasText: 'RG frente' });
  await linhaRG().locator('.dk-mais summary').click(); await linhaRG().locator('[data-dk="ren"]').click();
  await p.fill('#dkNovoNome', 'RG do cliente'); await p.click('[data-dk="ren-ok"]'); await p.waitForTimeout(1200);
  check(/RG do cliente\.png/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'renomear mantém a extensão (RG do cliente.png)');
  await p.locator('#perfilBody .prp.on .dk-lin', { hasText: 'RG do cliente' }).locator('.dk-mais summary').click(); await p.locator('#perfilBody .prp.on .dk-lin', { hasText: 'RG do cliente' }).locator('[data-dk="cat"]').click();
  await p.selectOption('#dkNovaCat', 'provas'); await p.click('[data-dk="cat-ok"]'); await p.waitForTimeout(1200);
  check(/RG do cliente\.png[^]*Provas/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'mudar a categoria funciona');
  await p.locator('#perfilBody .prp.on .dk-lin', { hasText: 'Contrato assinado Maria' }).locator('.dk-mais summary').click(); await p.locator('#perfilBody .prp.on .dk-lin', { hasText: 'Contrato assinado Maria' }).locator('[data-dk="assina"]').click(); await p.waitForTimeout(1200);
  check(/Contrato assinado Maria\.pdf[^]*Assinada ✓/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'marcar como assinada mostra "Assinada ✓"');
  // a minuta de contrato passa a ter cópia assinada (documento assinado do mesmo cliente e categoria)
  await p.waitForTimeout(500);

  // excluir → lixeira → restaurar
  const lin = () => p.locator('#perfilBody .prp.on .dk-lin', { hasText: 'Prova arrastada' });
  await lin().locator('.dk-mais summary').click(); await lin().locator('[data-dk="exc"]').click();
  check(/lixeira por 30 dias/.test(await txt(p, '#perfilBody .prp.on .dk-lin')) || /30 dias/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'excluir pede confirmação e avisa dos 30 dias');
  await foto(p, vn + '-cliente-excluir');
  await p.click('[data-dk="exc-ok"]'); await p.waitForTimeout(1500);
  check(await linhas(p) === 3 && !/Prova arrastada/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'o documento excluído sai da lista');
  await p.click('#perfilBody .prp.on [data-dk="lixeira"]'); await p.waitForTimeout(1500);
  check(/Prova arrastada/.test(await txt(p, '#perfilBody .prp.on .dk-lista')) && /na lixeira desde/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'a lixeira mostra o documento, com a data em que foi excluído');
  await p.locator('#perfilBody .prp.on .dk-lin .dk-mais summary').first().click(); await p.locator('#perfilBody .prp.on [data-dk="restaurar"]').first().click(); await p.waitForTimeout(1500);
  await p.click('#perfilBody .prp.on [data-dk="lixeira"]').catch(() => { }); await p.waitForTimeout(1200);
  check(/Prova arrastada/.test(await txt(p, '#perfilBody .prp.on .dk-lista')), 'restaurar devolve o documento à lista');

  // D3: situação da minuta
  const gerados = await txt(p, '#perfilBody .prp.on');
  check(/Cópia assinada guardada/.test(gerados) && /PDF ainda não guardado na ficha/.test(gerados), 'minutas: o contrato mostra "Cópia assinada guardada" e a procuração "PDF ainda não guardado"');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('#perfilBody .prp.on [data-dkm="anexar"]').first().click()]);
  await fc.setFiles([arq('Procuracao assinada.pdf', PDF('assinada'), 'application/pdf')]); await p.waitForTimeout(2500);
  const depois = await txt(p, '#perfilBody .prp.on');
  check(!/PDF ainda não guardado na ficha/.test(depois) && (depois.match(/Cópia assinada guardada/g) || []).length === 2, '"Anexar assinada" guarda a cópia e a procuração passa a mostrar "Cópia assinada guardada"');
  const lista = await api('dono', 'GET', '/api/documentos?cliente=' + CID);
  check(lista.j.itens.some((d) => d.minutaId === M2 && d.assinado && d.categoria === 'procuracao'), 'no servidor a cópia assinada fica ligada à minuta, na categoria Procuração');
  await foto(p, vn + '-cliente-minutas');
  relatar(check, vn + ': layout da aba Documentos com as minutas', await auditar(p, R, { celular: cel }));
  await p.close();
}

console.log('\n══ Guardar na ficha (painel "Minuta pronta") ══');
{
  const p = await abrir('dono', 1280, 900, false);
  await p.evaluate(() => { window.__horusTeste.mnNova({ cid: 'cl1', modelo: 'recibo' }); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const s = window.__horusTeste.mnS(); s.resultado = { url: URL.createObjectURL(new Blob(['%PDF-1.4\nminuta\n%%EOF'], { type: 'application/pdf' })), nome: 'Recibo - Cliente Um', tamanho: 30, tipo: 'application/pdf' }; s.docId = ''; window.__horusTeste.mnDesenhar(); });
  await p.waitForSelector('[data-dkm="guardar"]', { timeout: 8000 }).catch(() => { });
  check(await p.locator('[data-dkm="guardar"]').count() === 1 && await p.locator('[data-dkm="anexar-res"]').count() === 1, 'o painel "Minuta pronta" tem "Guardar na ficha" e "Anexar assinada"');
  await foto(p, 'minuta-pronta');
  relatar(check, 'layout do painel Minuta pronta com os botões novos', await auditar(p, '#overlayMn .modal', { celular: false }));
  await p.click('[data-dkm="guardar"]'); await p.waitForTimeout(2500);
  check(/PDF guardado na ficha do cliente/.test(await txt(p, '#overlayMn')), 'depois de guardar o painel mostra "✓ PDF guardado na ficha do cliente"');
  const l2 = await api('dono', 'GET', '/api/documentos?cliente=cl1');
  check(l2.j.itens.some((d) => /Recibo - Cliente Um\.pdf/.test(d.nome) && d.minutaId && d.categoria === 'outros'), 'o PDF está no servidor, ligado ao cliente e à minuta');
  await p.close();
}

console.log('\n══ Central de atenção ══');
{
  // o contrato (dt-m1) tem cópia assinada; a procuração (dt-m2) também; cria mais uma procuração sem cópia
  await mk('dt-m3', 'procuracao', 'Procuração (outra)', { cid: 'cl2', clienteNome: 'Cliente Dois' });
  const p = await abrir('dono', 1280, 900, false);
  await p.waitForTimeout(2500);
  const n = await p.locator('.dk-central').count();
  const textoCentral = n ? await p.locator('.dk-central').first().innerText() : '';
  check(n === 1 && /1 minuta sem cópia assinada/.test(textoCentral.replace(/\s+/g, ' ')), 'a Central de atenção avisa de 1 minuta sem cópia assinada (' + n + ': ' + textoCentral.replace(/\s+/g, ' ') + ')');
  if (n) { await p.locator('.dk-central').first().click(); await p.waitForTimeout(800); check(/Cliente Dois/.test(await txt(p, '#overlayDkAss')) && await p.locator('#overlayDkAss [data-dkx="anexar"]').count() === 1, 'tocar no aviso lista a minuta com "Anexar assinada"'); await foto(p, 'central-aviso'); relatar(check, 'layout da lista de minutas sem cópia assinada', await auditar(p, '#overlayDkAss .modal', { celular: false })); }
  await p.close();
}

console.log('\n══ aba Minutas e Central (layout nos dois tamanhos) ══');
for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  const p = await abrir('dono', w, h, cel);
  await p.waitForTimeout(1500);
  if (cel) { await foto(p, vn + '-central'); }
  await p.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await p.waitForTimeout(1800);
  check(/Anexar assinada/.test(await txt(p, '#mnWrap')), vn + ': os cartões da aba Minutas mostram a situação da cópia assinada');
  await foto(p, vn + '-aba-minutas');
  relatar(check, vn + ': layout da aba Minutas com a situação da cópia assinada', await auditar(p, '#mnWrap', { celular: cel }));
  await p.close();
}

console.log('\n══ ficha do processo (advogada Ana) ══');
for (const [vn, w, h, cel] of [['desktop', 1280, 900, false], ['celular', 390, 844, true]]) {
  const p = await abrir('ana', w, h, cel);
  await p.evaluate(() => document.querySelector('#drawer [data-tab="processos"]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.querySelector('#bodyProcessos [data-pr="sub"][data-v="lista"]'); if (b) b.click(); });
  await p.waitForSelector('[data-pr="abrir"][data-n="' + P1d + '"]', { timeout: 12000 });
  await p.click('[data-pr="abrir"][data-n="' + P1d + '"]'); await p.waitForSelector('#prAbas [data-v="docs"]', { timeout: 8000 });
  const tabs = (await p.locator('#prAbas [role=tab]').allInnerTexts()).map((x) => x.replace(/\s+/g, ' '));
  check(tabs.some((a) => /^Documentos/.test(a)), vn + ': a ficha do processo tem a aba Documentos (' + tabs.join(' | ') + ')');
  await p.click('#prAbas [data-v="docs"]'); await p.waitForTimeout(1500);
  const sel = '#overlayPr .prp.on';
  check(await p.locator(sel + ' .dk-box').count() === 1 && /Procuração antiga\.pdf[^]*do cliente/.test(await txt(p, sel)), vn + ': a procuração do cliente aparece marcada "do cliente"');
  check(await p.locator(sel + ' #mnPrBox').count() === 1, vn + ': as minutas do processo ficam na mesma aba');
  await p.setInputFiles(sel + ' .dk-file', [arq('Sentença.pdf', PDF('sentenca'), 'application/pdf')]);
  await p.waitForFunction(() => /Sentença\.pdf/.test((document.querySelector('#overlayPr .prp.on .dk-lista') || { innerText: '' }).innerText), null, { timeout: 15000 }).catch(() => { });
  check(/Sentença\.pdf[^]*Peças e decisões/.test(await txt(p, sel + ' .dk-lista')), vn + ': enviar no processo guarda o arquivo (categoria "Peças e decisões" pelo nome)');
  const lp = await api('dono', 'GET', '/api/documentos?processo=' + P1d);
  check(lp.j.itens.some((d) => d.nome === 'Sentença.pdf' && d.processo === P1d), vn + ': no servidor o arquivo ficou ligado ao processo');
  const lc = await api('dono', 'GET', '/api/documentos?cliente=cl1');
  check(lc.j.itens.some((d) => d.nome === 'Sentença.pdf' && d.doProcesso === P1d), vn + ': e aparece na ficha do cliente como "do processo"');
  check(!/Documentos pessoais|RG do cliente/.test(await txt(p, sel + ' .dk-lista')), vn + ': documentos pessoais do cliente não aparecem na aba do processo');
  await foto(p, vn + '-processo-docs');
  relatar(check, vn + ': layout da aba Documentos do processo', await auditar(p, '#overlayPr .modal', { celular: cel }));
  await p.click('#prAbas [data-v="resumo"]'); await p.waitForTimeout(300);
  check(await p.locator('#overlayPr .prp.on .dk-box').count() === 0, vn + ': outras abas não mostram a área de documentos');
  await p.close();
}

console.log('\n══ estagiária (Caio) ══');
{
  const p = await abrir('caio', 1280, 900, false);
  await p.evaluate(() => window.__horusTeste.abrirPerfilCliente('cl1')); await p.waitForTimeout(1500);
  await p.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await p.waitForTimeout(1500);
  const t2 = await txt(p, '#perfilBody .prp.on');
  check(/Contrato assinado Maria/.test(t2) && /Procuração antiga/.test(t2), 'a estagiária vê todas as categorias (inclui contrato de honorários)');
  check(await p.locator('#perfilBody .prp.on [data-dk="exc"]').count() === 0 && await p.locator('#perfilBody .prp.on [data-dk="lixeira"]').count() === 0, 'sem a permissão "excluir": não há Excluir nem lixeira');
  await p.locator('#perfilBody .prp.on .dk-lin .dk-mais summary').first().click(); await p.waitForTimeout(200);
  check(await p.locator('#perfilBody .prp.on [data-dk="exc"]').count() === 0 && await p.locator('#perfilBody .prp.on [data-dk="ren"]').count() >= 1, 'no ⋯ ela renomeia, mas não exclui (exc ' + await p.locator('#perfilBody .prp.on [data-dk="exc"]').count() + ', ren ' + await p.locator('#perfilBody .prp.on [data-dk="ren"]').count() + ')');
  await p.close();
}

await br.close();
check(erros.length === 0, 'nenhum erro de script na página' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
console.log(falhas ? '\nFALHARAM ' + falhas : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
