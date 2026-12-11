// Documentos (D7): vídeo/áudio de prova (envio em partes: documentos até 100 MB, vídeo/áudio até 500 MB), tipos de mídia conferidos pelos bytes, vínculo a publicação/passo (ref).
// Grupo 'documentos' (porta 8825):  node test/rodar.mjs documentos-grande
const B = process.env.BASE || 'http://127.0.0.1:8825';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const raw = (quem, m, p, corpo, cab = {}) => fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[quem], ...(corpo && !(corpo instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...cab }, body: corpo === undefined ? undefined : (corpo instanceof Uint8Array ? corpo : JSON.stringify(corpo)) });
const api = async (quem, m, p, corpo, cab) => { const r = await raw(quem, m, p, corpo, cab); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const MB = 1024 * 1024, PARTE = 8 * MB;
const mp4 = (tam) => { const b = new Uint8Array(tam); b.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 0); for (let i = 64; i < tam; i += 4096) b[i] = (i / 4096) & 255; return b; };   // "ftypisom" + enchimento
const envia = (nome, bytes, extra = {}) => api('dono', 'POST', '/api/documentos', bytes, { 'x-nome': encodeURIComponent(nome), ...extra });

console.log('— vídeo e áudio pequenos entram pelo envio comum');
let r = await envia('Audiência.mp4', mp4(50000), { 'x-cliente': 'cl1', 'x-categoria': 'provas' });
check(r.s === 201 && r.j.tipo === 'mp4' && r.j.mime === 'video/mp4', 'MP4 pequeno aceito (tipo ' + r.j.tipo + ')');
const ogg = new Uint8Array(2000); ogg.set([0x4f, 0x67, 0x67, 0x53]);
r = await envia('Áudio do WhatsApp.opus', ogg, { 'x-cliente': 'cl1' }); check(r.s === 201 && r.j.tipo === 'ogg', 'áudio .opus do WhatsApp (Ogg) aceito');
const mp3 = new Uint8Array(2000); mp3.set([0x49, 0x44, 0x33, 4, 0]);
r = await envia('Gravação.mp3', mp3, { 'x-cliente': 'cl1' }); check(r.s === 201 && r.j.tipo === 'mp3', 'MP3 aceito');
r = await envia('Falso.mp4', new TextEncoder().encode('isto é um texto qualquer, não um vídeo'), { 'x-cliente': 'cl1' }); check(r.s === 415, 'arquivo .mp4 que não é vídeo (pelos bytes) é recusado');
r = await envia('Virus.mp4', new TextEncoder().encode('<html><script>alert(1)</script></html>'), { 'x-cliente': 'cl1' }); check(r.s === 415, 'HTML disfarçado de mp4 é recusado');
const vid = (await api('dono', 'GET', '/api/documentos?cliente=cl1')).j.itens.find((d) => d.nome === 'Audiência.mp4');
const rg = await raw('dono', 'GET', '/api/documentos/' + vid.id + '/arquivo', undefined, { range: 'bytes=0-99' });
check(rg.status === 206 && rg.headers.get('content-type') === 'video/mp4' && /inline/.test(rg.headers.get('content-disposition')), 'o vídeo abre no navegador (inline) e aceita trechos (Range 206)');

console.log('— envio em partes (arquivo de 20 MB = 3 partes)');
const TAM = 20 * MB, arq = mp4(TAM);
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Gravação da audiência.mp4', tam: TAM, categoria: 'provas', cliente: 'cl1' });
check(r.s === 201 && r.j.parte === PARTE && r.j.partes === 3 && r.j.id, 'iniciar devolve o id, o tamanho da parte (8 MB) e 3 partes (' + JSON.stringify(r.j) + ')');
const gid = r.j.id;
let ls = await api('dono', 'GET', '/api/documentos?cliente=cl1');
check(!ls.j.itens.some((d) => d.id === gid), 'enquanto envia, o arquivo não aparece na lista');
let m = await api('dono', 'POST', '/api/documentos/grande/' + gid + '/concluir');
check(m.s === 400, 'concluir sem as partes é recusado (' + m.s + ')');
const parte = (n) => arq.subarray((n - 1) * PARTE, Math.min(TAM, n * PARTE));
m = await api('dono', 'PUT', '/api/documentos/grande/' + gid + '/2', parte(2)); check(m.s === 200 && m.j.n === 2, 'a parte 2 chega primeiro (a ordem não importa)');
m = await api('caio', 'PUT', '/api/documentos/grande/' + gid + '/1', parte(1)); check(m.s === 404, 'outra pessoa não consegue mandar partes no envio alheio');
m = await api('dono', 'PUT', '/api/documentos/grande/' + gid + '/1', parte(1).subarray(0, 1000)); check(m.s === 400, 'parte com tamanho errado é recusada');
m = await api('dono', 'PUT', '/api/documentos/grande/' + gid + '/1', parte(1)); check(m.s === 200, 'parte 1 aceita (o tipo é conferido nela)');
m = await api('dono', 'PUT', '/api/documentos/grande/' + gid + '/3', parte(3)); check(m.s === 200 && m.j.enviado === TAM, 'parte 3 aceita; enviado = ' + m.j.enviado);
m = await api('dono', 'POST', '/api/documentos/grande/' + gid + '/concluir');
check(m.s === 201 && m.j.tam === TAM && m.j.tipo === 'mp4' && m.j.status === 'ativo', 'concluir junta tudo: ' + m.j.tam + ' bytes, tipo ' + m.j.tipo);
ls = await api('dono', 'GET', '/api/documentos?cliente=cl1'); check(ls.j.itens.some((d) => d.id === gid && d.tam === TAM), 'agora o arquivo aparece na lista');
const down = await raw('dono', 'GET', '/api/documentos/' + gid + '/arquivo?baixar=1'); const buf = new Uint8Array(await down.arrayBuffer());
check(down.status === 200 && buf.length === TAM && buf[4096 * 7 + 64] === arq[4096 * 7 + 64] && buf[TAM - 4096 + 64 - 64 + 0] === arq[TAM - 4096], 'o arquivo baixado tem o mesmo tamanho e conteúdo');
const rg2 = await raw('dono', 'GET', '/api/documentos/' + gid + '/arquivo', undefined, { range: 'bytes=' + (PARTE + 10) + '-' + (PARTE + 19) }); const b2 = new Uint8Array(await rg2.arrayBuffer());
check(rg2.status === 206 && b2.length === 10 && b2[0] === arq[PARTE + 10], 'pular para o meio do vídeo (Range) funciona');
const uso = await api('dono', 'GET', '/api/peticoes/uso');
check(uso.s === 200 && uso.j.partes && uso.j.partes.documentos && uso.j.partes.documentos.bytes >= TAM, 'o medidor do R2 já conta o vídeo (' + (uso.j.partes && uso.j.partes.documentos ? Math.round(uso.j.partes.documentos.bytes / MB) + ' MB' : JSON.stringify(uso.j).slice(0, 100)) + ')');

console.log('— recusas');
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Contrato.pdf', tam: 30 * MB, cliente: 'cl1' }); check(r.s === 201, 'PDF de 30 MB (acima de 25) agora entra em partes (' + r.s + ')');
if (r.j.id) await api('dono', 'DELETE', '/api/documentos/grande/' + r.j.id);
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Contrato.pdf', tam: 100 * MB, cliente: 'cl1' }); check(r.s === 201, 'PDF de exatamente 100 MB é aceito');
if (r.j.id) await api('dono', 'DELETE', '/api/documentos/grande/' + r.j.id);
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Contrato.pdf', tam: 100 * MB + 1, cliente: 'cl1' }); check(r.s === 413 && /100 MB/.test(JSON.stringify(r.j)), 'PDF acima de 100 MB é recusado (' + r.s + ')');
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Programa.exe', tam: 30 * MB, cliente: 'cl1' }); check(r.s === 415, 'tipo não aceito (.exe) continua recusado, mesmo grande');
r = await api('dono', 'POST', '/api/documentos', new Uint8Array(26 * MB), { 'x-nome': 'Grande.pdf', 'x-cliente': 'cl1' }); check(r.s === 413, 'o envio comum continua parando em 25 MB (' + r.s + ')');
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Enorme.mp4', tam: 600 * MB, cliente: 'cl1' }); check(r.s === 413, 'vídeo acima de 500 MB é recusado');
// PDF de verdade em partes (17 MB = 3 partes): o tipo é conferido nos bytes da parte 1
{
  const T = 17 * MB, pdf = new Uint8Array(T); pdf.set(new TextEncoder().encode('%PDF-1.7\n')); pdf.set(new TextEncoder().encode('\n%%EOF'), T - 7);
  const ini = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Processo digitalizado.pdf', tam: T, categoria: 'outros', cliente: 'cl1' });
  check(ini.s === 201 && ini.j.partes === 3, 'PDF de 17 MB: início devolve 3 partes');
  for (let n = 1; n <= 3; n++) { const x = await api('dono', 'PUT', '/api/documentos/grande/' + ini.j.id + '/' + n, pdf.subarray((n - 1) * PARTE, Math.min(T, n * PARTE))); if (x.s !== 200) check(false, 'parte ' + n + ' do PDF (' + x.s + ')'); }
  const fim = await api('dono', 'POST', '/api/documentos/grande/' + ini.j.id + '/concluir');
  check(fim.s === 201 && fim.j.tipo === 'pdf' && fim.j.tam === T, 'PDF grande concluído: tipo pdf, ' + fim.j.tam + ' bytes');
  const bx = await raw('dono', 'GET', '/api/documentos/' + ini.j.id + '/arquivo?baixar=1'); const bb = new Uint8Array(await bx.arrayBuffer());
  check(bx.status === 200 && bb.length === T && bb[0] === 0x25, 'o PDF grande baixa inteiro');
  const falso = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Falso.pdf', tam: 17 * MB, cliente: 'cl1' });
  const x1 = await api('dono', 'PUT', '/api/documentos/grande/' + falso.j.id + '/1', new TextEncoder().encode('x'.repeat(PARTE)));
  check(x1.s === 415, 'PDF falso (conteúdo qualquer) é derrubado na parte 1');
}
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Sem vínculo.mp4', tam: 20 * MB }); check(r.s === 400, 'sem cliente ou processo é recusado');
r = await api('ana', 'POST', '/api/documentos/grande', { nome: 'Do outro.mp4', tam: 20 * MB, cliente: 'cl3' }); check(r.s === 403, 'advogada sem acesso ao cliente é recusada (' + r.s + ')');
const f = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Falso grande.mp4', tam: 20 * MB, cliente: 'cl1' });
m = await api('dono', 'PUT', '/api/documentos/grande/' + f.j.id + '/1', new TextEncoder().encode('x'.repeat(PARTE)));
check(m.s === 415, 'na parte 1, conteúdo que não é vídeo derruba o envio (415)');
m = await api('dono', 'PUT', '/api/documentos/grande/' + f.j.id + '/2', new Uint8Array(PARTE)); check(m.s === 404, 'e o envio some (nada fica guardado pela metade)');
const c = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Cancelado.mp4', tam: 20 * MB, cliente: 'cl1' });
r = await api('dono', 'DELETE', '/api/documentos/grande/' + c.j.id); check(r.s === 200, 'cancelar o envio funciona');
r = await api('dono', 'PUT', '/api/documentos/grande/' + c.j.id + '/1', mp4(PARTE)); check(r.s === 404, 'depois de cancelado, não aceita mais partes');
const a = await api('ana', 'POST', '/api/documentos/grande', { nome: 'Da Ana.mp4', tam: 12 * MB, processo: '0000001-11.2024.8.09.0001' });
check(a.s === 201, 'advogada com acesso ao processo inicia envio (' + a.s + ')');
await api('ana', 'PUT', '/api/documentos/grande/' + a.j.id + '/1', mp4(PARTE)); await api('ana', 'PUT', '/api/documentos/grande/' + a.j.id + '/2', mp4(12 * MB - PARTE));
r = await api('ana', 'POST', '/api/documentos/grande/' + a.j.id + '/concluir'); check(r.s === 201 && r.j.processo === '00000011120248090001', 'a advogada conclui e o vídeo fica no processo');

console.log('— vínculo a publicação e passo (ref)');
const d1 = (await envia('Print da publicação.pdf', new TextEncoder().encode('%PDF-1.4\nx\n%%EOF'), { 'x-cliente': 'cl1', 'x-ref': 'pub:abc123' })).j;
check(d1.ref === 'pub:abc123', 'o envio com x-ref guarda o vínculo (' + d1.ref + ')');
r = await api('dono', 'PUT', '/api/documentos/' + d1.id, { ref: 'passo:xyz' }); check(r.s === 200 && r.j.ref === 'passo:xyz', 'dá para trocar o vínculo depois');
r = await api('dono', 'PUT', '/api/documentos/' + d1.id, { ref: '' }); check(r.j.ref === '', 'e para desfazer');
r = await api('dono', 'POST', '/api/documentos/grande', { nome: 'Com ref.mp4', tam: 9 * MB, cliente: 'cl1', ref: 'pub:abc123' });
check(r.s === 201, 'envio em partes aceita o vínculo');
await api('dono', 'DELETE', '/api/documentos/grande/' + r.j.id);

console.log(falhas ? '\nFALHARAM ' + falhas : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
