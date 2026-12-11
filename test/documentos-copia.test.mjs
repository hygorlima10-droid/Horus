// Documentos (D5): cópia dos arquivos em um 2º bucket (ARQUIVOS_COPIA), medidor que conta a cópia, dados dos documentos dentro do backup e da restauração.
// Grupo 'documentos' (porta 8825, com --r2 ARQUIVOS_COPIA):  node test/rodar.mjs documentos-copia
const B = process.env.BASE || 'http://127.0.0.1:8825';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const raw = (quem, m, p, corpo, cab = {}) => fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[quem], ...(corpo && !(corpo instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...cab }, body: corpo === undefined ? undefined : (corpo instanceof Uint8Array ? corpo : JSON.stringify(corpo)) });
const J = async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) });
const api = async (quem, m, p, corpo, cab) => J(await raw(quem, m, p, corpo, cab));
const enc = (t) => new TextEncoder().encode(t);
const PDF = (t) => enc('%PDF-1.4\n' + (t || 'conteudo') + '\n%%EOF');
const envia = (nome, bytes, extra = {}) => api('dono', 'POST', '/api/documentos', bytes, { 'x-nome': encodeURIComponent(nome), ...extra });

console.log('— cópia em 2º bucket');
let r = await api('dono', 'GET', '/api/documentos/copia');
check(r.s === 200 && r.j.ligada === true && r.j.total === 0 && r.j.faltam === 0, 'com o 2º bucket ligado e sem arquivos: ligada, 0 de 0 (' + JSON.stringify(r.j) + ')');
const a = (await envia('Procuração A.pdf', PDF('a'.repeat(300)), { 'x-cliente': 'cl1', 'x-categoria': 'procuracao' })).j;
const b = (await envia('Contrato B.pdf', PDF('b'.repeat(500)), { 'x-cliente': 'cl1', 'x-categoria': 'contrato' })).j;
r = await api('dono', 'GET', '/api/documentos/copia');
check(r.j.total === 2 && r.j.copiados === 0 && r.j.faltam === 2, 'dois arquivos enviados, nenhum copiado ainda');
check((await api('ana', 'GET', '/api/documentos/copia')).s === 403 && (await api('caio', 'GET', '/api/documentos/copia')).s === 403 && (await api('ana', 'POST', '/api/documentos/copia/agora', {})).s === 403, 'só o proprietário vê e dispara a cópia (advogada e estagiária: 403)');
r = await api('dono', 'POST', '/api/documentos/copia/agora', {});
check(r.s === 200 && r.j.copiadosAgora === 2 && r.j.copiados === 2 && r.j.faltam === 0 && r.j.falhas === 0 && r.j.total === 2 && r.j.ultima, '"Copiar agora" copia os dois arquivos (' + JSON.stringify(r.j) + ')');
r = await api('dono', 'POST', '/api/documentos/copia/agora', {});
check(r.j.copiadosAgora === 0 && r.j.total === 2, 'rodar de novo não copia de novo (cada arquivo é copiado uma vez) ' + JSON.stringify(r.j));
const u = (await api('dono', 'GET', '/api/peticoes/uso')).j;
check(u.partes.copiadocs && u.partes.documentos.bytes > 0 && u.partes.copiadocs.bytes === u.partes.documentos.bytes && u.partes.copiadocs.arquivos === 2, 'o medidor conta a cópia (mesmo tamanho dos documentos) porque ela gasta da mesma cota');
const c = (await envia('Prova C.pdf', PDF('c'), { 'x-processo': '0000001-11.2024.8.09.0001' })).j;
r = await api('dono', 'GET', '/api/documentos/copia');
check(r.j.total === 3 && r.j.copiados === 2 && r.j.faltam === 1, 'um arquivo novo aparece como "falta copiar"');
await api('dono', 'DELETE', '/api/documentos/' + c.id);
r = await api('dono', 'DELETE', '/api/documentos/' + c.id + '?definitivo=1');
check(r.s === 200, 'apagar de vez um arquivo que ainda não foi copiado funciona');
await api('dono', 'POST', '/api/documentos/copia/agora', {});
const d2 = (await envia('Prova D.pdf', PDF('d'), { 'x-processo': '0000001-11.2024.8.09.0001' })).j;
await api('dono', 'POST', '/api/documentos/copia/agora', {});
await api('dono', 'DELETE', '/api/documentos/' + d2.id);
r = await api('dono', 'DELETE', '/api/documentos/' + d2.id + '?definitivo=1');
check(r.s === 200, 'apagar de vez um arquivo já copiado também apaga a cópia, sem erro');
r = await api('dono', 'GET', '/api/documentos/copia');
check(r.j.total === 2 && r.j.copiados === 2, 'depois disso restam os 2 arquivos, ambos copiados');

console.log('\n— dados dos documentos no backup e na restauração');
r = await api('dono', 'POST', '/api/backups/agora', {});
check(r.s === 200 && r.j.dia && r.j.docs > 0, 'backup feito (' + r.j.docs + ' registros)');
const dia = r.j.dia;
const bk = (await api('dono', 'GET', '/api/backups/' + dia)).j;
const nomes = (bk.documentos || []).map((x) => x.nome).sort();
check(nomes.includes('Procuração A.pdf') && nomes.includes('Contrato B.pdf') && !nomes.includes('Prova C.pdf'), 'o backup traz os dados dos documentos (nome, categoria, vínculo): ' + nomes.join(' | '));
check((bk.documentos || []).every((x) => x.r2 === undefined || typeof x.r2 === 'string') && (bk.documentos || []).some((x) => x.sha256), 'com o hash de cada arquivo');
r = await api('dono', 'POST', '/api/restaurar/conferir', bk);
check(r.s === 200 && r.j.ok === true && (r.j.colecoes || []).some((x) => x.colecao === '_documentos'), 'a conferência da restauração aceita a área dos documentos (' + ((r.j.problemas || []).join('; ') || 'sem problemas') + ')');
// estraga um nome e restaura
await api('dono', 'PUT', '/api/documentos/' + a.id, { nome: 'Nome errado.pdf' });
r = await api('dono', 'POST', '/api/restaurar/aplicar', { confirmar: true, arquivo: bk });
check(r.s === 200 && r.j.ok, 'a restauração é aplicada (' + r.s + ')');
r = await api('dono', 'GET', '/api/documentos/' + a.id);
check(r.s === 200 && r.j.nome === 'Procuração A.pdf', 'o nome volta ao que estava no backup');
const lista = await api('dono', 'GET', '/api/documentos?cliente=cl1');
check(lista.j.itens.length === 2, 'os dois documentos continuam na lista do cliente depois de restaurar');
const abre = await raw('dono', 'GET', '/api/documentos/' + a.id + '/arquivo');
check(abre.status === 200 && (await abre.text()).startsWith('%PDF'), 'e o arquivo continua abrindo (o R2 não foi tocado)');
const cat = (await api('dono', 'GET', '/api/documentos/categorias')).j;
check(Array.isArray(cat.categorias) && cat.categorias.length >= 7, 'as categorias continuam disponíveis depois de restaurar');
// registro de configuração de categorias entra no backup (id _cfg)
await api('dono', 'PUT', '/api/documentos/categorias', { categorias: [{ id: 'procuracao', nome: 'Procurações' }, { id: 'outros', nome: 'Outros' }] });
r = await api('dono', 'POST', '/api/backups/agora', {});
const bk2 = (await api('dono', 'GET', '/api/backups/' + dia)).j;
r = await api('dono', 'POST', '/api/restaurar/conferir', bk2);
check(r.s === 200 && r.j.ok === true, 'um backup que traz as categorias personalizadas (registro _cfg) também é aceito (' + ((r.j.problemas || []).join('; ') || 'ok') + ')');

console.log(falhas ? '\nFALHARAM ' + falhas : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
