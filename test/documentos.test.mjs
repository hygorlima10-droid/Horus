// Documentos no servidor (D1): envio ao R2, tipos aceitos (conferidos pelos bytes), categorias, vínculo cliente/processo, Range, lixeira de 30 dias,
// permissões por papel (proprietário, advogado, estagiária, estagiária com "excluir", familiar) e registro de ações.   node test/rodar.mjs documentos
const B = process.env.BASE || 'http://127.0.0.1:8825';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004', dani: 'tok-est-dani-0000000000000000000000005', fam: 'tok-fam-fin-0000000000000000000000000007' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const f = (quem, m, p, corpo, cab = {}) => fetch(B + '/api/documentos' + p, { method: m, headers: { cookie: 'sessao=' + TOK[quem], ...(corpo && !(corpo instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...cab }, body: corpo instanceof Uint8Array ? corpo : (corpo ? JSON.stringify(corpo) : undefined) });
const J = async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) });
const enc = (t) => new TextEncoder().encode(t);
const PDF = (t) => enc('%PDF-1.4\n' + (t || 'conteudo') + '\n%%EOF');
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const envia = (quem, nome, bytes, extra = {}) => f(quem, 'POST', '', bytes, { 'x-nome': encodeURIComponent(nome), ...extra });
const P1 = '0000001-11.2024.8.09.0001', P2 = '0000002-22.2024.8.09.0002';

// 1) envio básico (proprietário), vínculo ao cliente cl1
let r = await J(await envia('dono', 'Procuração da Maria.pdf', PDF('procuracao'), { 'x-cliente': 'cl1', 'x-categoria': 'procuracao', 'x-descricao': encodeURIComponent('Assinada no balcão'), 'x-assinado': '1', 'x-data-doc': '2026-11-20' }));
check(r.s === 201 && r.j.id && r.j.categoria === 'procuracao' && r.j.clienteId === 'cl1' && r.j.assinado === true && r.j.dataDoDocumento === '2026-11-20' && /^[0-9a-f]{64}$/.test(r.j.sha256) && r.j.mime === 'application/pdf' && r.j.r2 === undefined, 'proprietário envia um PDF ao cliente (tipo, hash e categoria registrados; a chave do R2 não vai para a tela)');
const idProc = r.j.id;
r = await J(await envia('dono', 'sem-vinculo.pdf', PDF()));
check(r.s === 400, 'sem cliente nem processo o envio é recusado');
r = await J(await envia('dono', 'foto.png', PNG, { 'x-processo': P1, 'x-categoria': 'provas' }));
check(r.s === 201 && r.j.processo === '00000011120248090001' && r.j.categoria === 'provas', 'foto ligada só ao processo (CNJ guardado só com dígitos)');
const idFoto = r.j.id;
r = await J(await envia('dono', 'x.pdf', PDF(), { 'x-cliente': 'cl1', 'x-categoria': 'inexistente' }));
check(r.s === 201 && r.j.categoria === 'outros', 'categoria desconhecida cai em "Outros"'); const idOutros = r.j.id;
r = await J(await envia('dono', 'Contrato de honorários.pdf', PDF('contrato'), { 'x-cliente': 'cl1', 'x-categoria': 'contrato' }));
r = await J(await envia('dono', 'x.pdf', PDF(), { 'x-cliente': 'nao-existe' }));
check(r.s === 404, 'cliente que não existe é recusado');

// 2) segurança do tipo: o que vale são os bytes, não o nome
r = await J(await envia('dono', 'pagina.html', enc('<html><script>alert(1)</script></html>'), { 'x-cliente': 'cl1' }));
check(r.s === 415, 'HTML é recusado');
r = await J(await envia('dono', 'disfarce.pdf', enc('<html><script>alert(1)</script></html>'), { 'x-cliente': 'cl1' }));
check(r.s === 415, 'HTML com nome de PDF é recusado');
r = await J(await envia('dono', 'logo.svg', enc('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'), { 'x-cliente': 'cl1' }));
check(r.s === 415, 'SVG é recusado');
r = await J(await envia('dono', 'nota.txt', enc('<svg onload=alert(1)>'), { 'x-cliente': 'cl1' }));
check(r.s === 415, 'texto que começa como HTML/SVG é recusado');
r = await J(await envia('dono', 'foto.jpg', PDF(), { 'x-cliente': 'cl1' }));
check(r.s === 415, 'PDF com nome .jpg é recusado (a extensão tem de combinar com o conteúdo)');
r = await J(await envia('dono', 'programa.exe', enc('MZ\x90\x00'), { 'x-cliente': 'cl1' }));
check(r.s === 415, 'executável é recusado');
r = await J(await envia('dono', 'nota.txt', enc('Anotação simples com acentuação: ção'), { 'x-cliente': 'cl1' }));
check(r.s === 201 && r.j.mime.startsWith('text/plain'), 'texto simples é aceito'); const idTxt = r.j.id;
r = await J(await envia('dono', 'vazio.pdf', new Uint8Array(0), { 'x-cliente': 'cl1' }));
check(r.s === 400, 'arquivo vazio é recusado');
r = await J(await envia('dono', 'sem-extensao', PDF(), { 'x-cliente': 'cl1' }));
check(r.s === 400, 'nome sem extensão é recusado');

// 3) abrir o arquivo: cabeçalhos de segurança, Range
let a = await f('dono', 'GET', `/${idProc}/arquivo`);
const total = (await a.arrayBuffer()).byteLength;
check(a.status === 200 && a.headers.get('x-content-type-options') === 'nosniff' && a.headers.get('content-security-policy') === 'sandbox' && /^inline/.test(a.headers.get('content-disposition')) && a.headers.get('accept-ranges') === 'bytes' && a.headers.get('content-type') === 'application/pdf', 'PDF abre no navegador com nosniff, sandbox e Accept-Ranges');
a = await f('dono', 'GET', `/${idProc}/arquivo?baixar=1`);
check(/^attachment/.test(a.headers.get('content-disposition')), 'com baixar=1 vem como anexo'); await a.arrayBuffer();
a = await f('dono', 'GET', `/${idTxt}/arquivo`);
check(/^attachment/.test(a.headers.get('content-disposition')), 'texto vem sempre como anexo, nunca aberto na tela'); await a.arrayBuffer();
a = await f('dono', 'GET', `/${idProc}/arquivo`, undefined, { range: 'bytes=0-3' });
check(a.status === 206 && a.headers.get('content-range') === `bytes 0-3/${total}` && new TextDecoder().decode(await a.arrayBuffer()) === '%PDF', 'Range devolve 206 com o pedaço pedido');
a = await f('dono', 'GET', `/${idProc}/arquivo`, undefined, { range: 'bytes=999999-' });
check(a.status === 416, 'Range fora do arquivo devolve 416'); await a.arrayBuffer();

// 4) lista: por cliente, por processo, visão cruzada
r = await J(await f('dono', 'GET', '?cliente=cl1'));
check(r.s === 200 && r.j.itens.some((x) => x.id === idProc) && r.j.itens.some((x) => x.id === idFoto && x.doProcesso === '00000011120248090001') && !r.j.itens.some((x) => x.r2), 'a lista do cliente traz o que é do cliente e, marcado, o que é do processo dele');
r = await J(await f('dono', 'GET', `?processo=${encodeURIComponent(P1)}`));
check(r.j.itens.some((x) => x.id === idFoto && !x.doCliente) && r.j.itens.some((x) => x.id === idProc && x.doCliente === true) && !r.j.itens.some((x) => x.id === idOutros), 'a lista do processo traz o dele e a procuração do cliente (marcada "do cliente"), não os outros papéis do cliente');
r = await J(await f('dono', 'GET', '?cliente=cl1&categoria=provas'));
check(r.j.itens.every((x) => x.categoria === 'provas') && r.j.itens.length === 1, 'filtro por categoria');

// 5) permissões por papel
r = await J(await f('fam', 'GET', '?cliente=cl1'));
check(r.s === 403, 'familiar não usa os documentos');
r = await J(await f('fam', 'GET', `/${idProc}`));
check(r.s === 403, 'familiar não abre documento');
r = await J(await f('ana', 'GET', '?cliente=cl1'));
check(r.s === 200 && r.j.itens.some((x) => x.id === idProc) && r.j.itens.some((x) => x.id === idFoto), 'advogada Ana vê os documentos do cliente e do processo dela');
r = await J(await f('ana', 'GET', `?processo=${encodeURIComponent(P2)}`));
check(r.j.itens.length === 0, 'Ana não vê documentos de processo que não é dela');
r = await J(await envia('dono', 'doc-do-bruno.pdf', PDF('bruno'), { 'x-processo': P2, 'x-cliente': 'cl2' })); const idBruno = r.j.id;
check((await J(await f('ana', 'GET', `/${idBruno}`))).s === 404 && (await f('ana', 'GET', `/${idBruno}/arquivo`)).status === 404, 'Ana não abre (404) documento do processo de outro advogado');
r = await J(await envia('ana', 'tentativa.pdf', PDF(), { 'x-cliente': 'cl3' }));
check(r.s === 403, 'Ana não consegue ligar arquivo a cliente que não é dela');
r = await J(await envia('ana', 'dela.pdf', PDF('ana'), { 'x-processo': P1, 'x-categoria': 'pecas' })); const idAna = r.j.id;
check(r.s === 201 && r.j.enviadoPor.nome === 'Ana Advogada', 'Ana envia ao processo dela');
check((await J(await f('bruno', 'GET', `/${idAna}`))).s === 404, 'Bruno não abre o que é do processo da Ana');
r = await J(await f('caio', 'GET', '?cliente=cl1'));
check(r.s === 200 && r.j.itens.some((x) => x.id === idProc) && r.j.itens.some((x) => x.categoria === 'contrato'), 'estagiária vê todas as categorias do cliente');
r = await J(await f('caio', 'GET', `/${idBruno}`));
check(r.s === 200, 'estagiária abre documento de qualquer processo (como já vê todos os processos)');
r = await J(await envia('caio', 'contrato.pdf', PDF('contrato'), { 'x-cliente': 'cl3', 'x-categoria': 'contrato' })); const idCaio = r.j.id;
check(r.s === 201 && r.j.categoria === 'contrato' && r.j.podeExcluir === false, 'estagiária envia (inclusive contrato de honorários) e não tem o botão de excluir');
r = await J(await f('caio', 'PUT', `/${idCaio}`, { nome: 'contrato-assinado', descricao: 'Via do cliente' }));
check(r.s === 200 && r.j.nome === 'contrato-assinado.pdf' && r.j.descricao === 'Via do cliente', 'estagiária edita; a extensão do arquivo é mantida');
r = await J(await f('caio', 'PUT', `/${idCaio}`, { categoria: 'nao-existe' }));
check(r.s === 400, 'categoria inválida na edição é recusada');
r = await J(await f('caio', 'DELETE', `/${idCaio}`));
check(r.s === 403, 'estagiária sem a permissão "excluir" não exclui');
r = await J(await f('ana', 'DELETE', `/${idProc}`));
check(r.s === 403, 'advogada não exclui o que o proprietário enviou');

// 6) lixeira: excluir, listar, restaurar
r = await J(await f('ana', 'DELETE', `/${idAna}`));
check(r.s === 200 && r.j.lixeira === true, 'advogada exclui o que ela mesma enviou (vai para a lixeira)');
r = await J(await f('ana', 'GET', `?processo=${encodeURIComponent(P1)}`));
check(!r.j.itens.some((x) => x.id === idAna), 'o excluído some da lista normal');
check((await J(await f('ana', 'GET', '?lixeira=1&processo=' + P1))).s === 403, 'advogada sem permissão não vê a lixeira');
r = await J(await f('dono', 'GET', '?lixeira=1&cliente=cl1'));
check(r.s === 200 && Array.isArray(r.j.itens), 'proprietário vê a lixeira');
r = await J(await f('dono', 'GET', '?lixeira=1&processo=' + P1));
check(r.j.itens.some((x) => x.id === idAna && x.status === 'lixeira' && x.excluidoPor.nome === 'Ana Advogada'), 'a lixeira mostra quem excluiu');
a = await f('dono', 'GET', `/${idAna}/arquivo`); check(a.status === 200 && (await f('ana', 'GET', `/${idAna}/arquivo`)).status === 404, 'o arquivo da lixeira continua guardado por 30 dias, mas só abre para o proprietário e quem pode excluir'); await a.arrayBuffer();
check((await J(await f('dani', 'PUT', `/${idAna}`, { nome: 'x' }))).s === 400, 'não se edita o que está na lixeira');
r = await J(await f('ana', 'POST', `/${idAna}/restaurar`));
check(r.s === 403, 'advogada comum não restaura');
r = await J(await f('dani', 'POST', `/${idAna}/restaurar`));
check(r.s === 200 && r.j.status === 'ativo', 'estagiária com "excluir" restaura');
r = await J(await f('dani', 'DELETE', `/${idAna}`));
check(r.s === 200 && r.j.lixeira === true, 'estagiária com "excluir" exclui');
r = await J(await f('dani', 'DELETE', `/${idAna}?definitivo=1`));
check(r.s === 403, 'só o proprietário apaga de vez');
r = await J(await f('dono', 'DELETE', `/${idAna}?definitivo=1`));
check(r.s === 200, 'proprietário apaga de vez o que está na lixeira');
check((await f('dono', 'GET', `/${idAna}/arquivo`)).status === 404, 'apagado de vez: o arquivo e o registro somem');
r = await J(await f('dono', 'DELETE', `/${idProc}?definitivo=1`));
check(r.s === 400, 'não se apaga de vez sem passar pela lixeira');

// 7) mudar o vínculo exige enxergar o destino
r = await J(await f('ana', 'PUT', `/${idFoto}`, { clienteId: 'cl3' }));
check(r.s === 403, 'Ana não move arquivo para cliente que não é dela');
r = await J(await f('dono', 'PUT', `/${idFoto}`, { clienteId: 'cl1', processo: '' }));
check(r.s === 200, 'proprietário muda o vínculo (continua ligado ao cliente)');

// 8) categorias editáveis (só o proprietário)
r = await J(await f('caio', 'GET', '/categorias'));
check(r.j.categorias.length === 7 && r.j.categorias[0].id === 'procuracao', 'sete categorias iniciais');
check((await J(await f('ana', 'PUT', '/categorias', { categorias: [{ nome: 'X' }] }))).s === 403, 'advogada não muda as categorias');
r = await J(await f('dono', 'PUT', '/categorias', { categorias: [{ id: 'procuracao', nome: 'Procuração' }, { nome: 'Laudos' }, { nome: 'Laudos' }] }));
check(r.s === 200 && r.j.categorias.length === 4 && r.j.categorias.some((c) => c.id === 'outros') && new Set(r.j.categorias.map((c) => c.id)).size === 4, 'proprietário edita; "Outros" permanece e os ids não se repetem');
r = await J(await envia('caio', 'laudo.pdf', PDF('laudo'), { 'x-cliente': 'cl1', 'x-categoria': r.j.categorias.find((c) => c.nome === 'Laudos').id }));
check(r.s === 201 && r.j.categoria !== 'outros', 'a categoria nova passa a valer no envio');

// 8b) a coleção é reservada: a API genérica não a alcança
for (const quem of ['dono', 'caio']) { const g = await fetch(B + '/api/db/_documentos', { headers: { cookie: 'sessao=' + TOK[quem] } }); check(g.status >= 400 && g.status < 500, 'a API genérica recusa a coleção reservada _documentos (' + quem + ')'); }
const g2 = await fetch(B + '/api/db/_documentos/' + idProc, { method: 'PUT', headers: { cookie: 'sessao=' + TOK.dono, 'content-type': 'application/json' }, body: JSON.stringify({ nome: 'x', r2: 'doc/outro/segredo.pdf' }) });
check(g2.status >= 400 && g2.status < 500, 'ninguém grava em _documentos pela API genérica (não dá para apontar para o arquivo de outro cliente)');
// 9) registro de ações (quem enviou, abriu e excluiu)
const aud = await (await fetch(B + '/api/auditoria', { headers: { cookie: 'sessao=' + TOK.dono } })).json().catch(() => ({}));
const linhas = JSON.stringify(aud);
check(/Documento/.test(linhas) && /Abriu: Procuração da Maria\.pdf/.test(linhas) && /Ana Advogada/.test(linhas), 'o registro de ações guarda envio, abertura e exclusão, com o nome de quem fez');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
