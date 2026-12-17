// Notas fiscais: o proprietário tem a coleção notasFiscais; cada advogado tem a sua (cofre `notasFiscais@<id>`, como as finanças) e o seu certificado; estagiário recebe 403 em tudo.  node test/rodar.mjs notas-fiscais-permissoes
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) {} return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), bruno = quem('bruno'), caio = quem('caio');
const tem = async (u, id) => { const r = await u('GET', '/api/db/notasFiscais'); return !!(r.j && r.j.docs && r.j.docs.some((d) => d.id === id)); };
const dado = async (u, id) => { const r = await u('GET', '/api/db/notasFiscais'); const d = r.j && r.j.docs && r.j.docs.find((x) => x.id === id); return d ? d.data : null; };
const ids0 = (r) => (r.j && r.j.docs ? r.j.docs.map((d) => d.id).sort().join(',') : '?' + r.s);

console.log('\n— o proprietário grava, lê e apaga');
const doc = { rk: 'c1|parcela|1|2026-12-10|100000', status: 'emitida', numero: '15', valor: 1000, cliente: 'Cliente de Teste', data: '2026-12-10', envios: [] };
check((await dono('PUT', '/api/db/notasFiscais/r-teste1', doc)).s === 200, 'proprietário grava uma nota');
check((await dono('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'Advogado de Teste', cnpj: '11.222.333/0001-81', assinatura: 'a1' } })).s === 200, 'proprietário grava a configuração');
const l = await dono('GET', '/api/db/notasFiscais');
check(l.s === 200 && l.j.docs.map((d) => d.id).sort().join(',') === 'cfg,r-teste1', 'proprietário lê as duas');
check((await dono('PUT', '/api/db/notasFiscais/r-teste2', { ...doc, status: 'dispensada', motivo: 'sem-servico' })).s === 200, 'proprietário grava uma dispensa');

console.log('\n— estagiário: tudo fechado (403)');
for (const [nome, u] of [['estagiário', caio]]) {
  check((await u('GET', '/api/db/notasFiscais')).s === 403, nome + ' não lista as notas');
  check((await u('GET', '/api/db/notasFiscais/r-teste1')).s === 403, nome + ' não abre uma nota');
  check((await u('GET', '/api/db/notasFiscais/cfg')).s === 403, nome + ' não abre a configuração (CNPJ, assinatura)');
  check((await u('PUT', '/api/db/notasFiscais/r-x', doc)).s === 403, nome + ' não grava nota');
  check((await u('POST', '/api/db/notasFiscais', doc)).s === 403, nome + ' não cria nota');
  check((await u('DELETE', '/api/db/notasFiscais/r-teste1')).s === 403, nome + ' não apaga nota');
  check((await u('POST', '/api/lote', { ops: [{ acao: 'gravar', colecao: 'notasFiscais', id: 'r-y', dados: doc }] })).s === 403, nome + ' não grava nota pelo lote');
}
console.log('\n— advogados: cada um tem o cofre de notas dele (isolado do proprietário e dos outros)');
check(ids0(await ana('GET', '/api/db/notasFiscais')) === '' , 'a Ana abre as notas e o cofre dela está vazio (não vê as do proprietário)');
check(!(await tem(ana, 'r-teste1')) && !(await tem(ana, 'cfg')), 'a Ana não vê a nota nem a configuração do proprietário');
check((await ana('PUT', '/api/db/notasFiscais/r-teste1', { ...doc, cliente: 'Da Ana' })).s === 200 && (await dado(dono, 'r-teste1')).cliente === 'Cliente de Teste', 'gravar com o mesmo id no cofre da Ana não mexe na nota do proprietário');
check((await ana('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'PJ da Ana', cnpj: '45.723.174/0001-10', aliq: 4.5 } })).s === 200, 'a Ana grava a configuração dela (o CNPJ da PJ dela)');
check(ids0(await bruno('GET', '/api/db/notasFiscais')) === '', 'o Bruno não vê nada da Ana nem do proprietário');
check((await dado(dono, 'cfg')).prest.nome === 'Advogado de Teste', 'a configuração do proprietário continua a dele');
check((await ana('POST', '/api/lote', { ops: [{ acao: 'gravar', colecao: 'notasFiscais', id: 'r-lote', dados: doc }] })).s === 200 && (await tem(ana, 'r-lote')) && !(await tem(dono, 'r-lote')) && !(await tem(bruno, 'r-lote')), 'o lote da Ana também vai para o cofre dela');
await ana('DELETE', '/api/db/notasFiscais/r-lote'); await ana('DELETE', '/api/db/notasFiscais/r-teste1');
check((await dono('GET', '/api/db/notasFiscais')).j.docs.some((d) => d.id === 'r-teste1'), 'a nota do proprietário continua lá depois das tentativas');

console.log('\n— backup e rótulo');
const bk = await dono('GET', '/api/backup');
check(bk.s === 200 && bk.j && JSON.stringify(bk.j).includes('"notasFiscais"'), 'o backup do proprietário inclui as notas fiscais');
check((await ana('GET', '/api/backup')).s === 403, 'advogada não baixa o backup');


console.log('\n— emissão pelo Horus (Fase 3): só o proprietário; certificado cifrado; governo de mentira');
const { default: forge } = await import('node-forge');
const { createServer } = await import('node:http');
const zlib = await import('node:zlib');
let modoGov = 'ok', recebidos = [], eventos = [], consultas = [], contaNota = 0;
const CH_LETRAS = '521380622' + '11222333000181' + '0000000000001261200001' + 'U07S' + '1';   // chave de 50 caracteres COM letras (ficticia)
const gov = createServer((req, res) => {
  let t = ''; req.on('data', (c) => t += c); req.on('end', () => {
    if (req.method === 'GET') { consultas.push(req.url); res.setHeader('content-type', 'application/json'); if (modoGov === 'nota') { res.statusCode = 200; res.end(JSON.stringify({ nfseXmlGZipB64: zlib.gzipSync(Buffer.from('<NFSe><infNFSe Id="NFS' + CH_LETRAS + '"><nNFSe>1</nNFSe></infNFSe></NFSe>')).toString('base64') })); return; } res.statusCode = modoGov === 'proibido' ? 403 : (modoGov === 'fora' ? 503 : 404); res.end(JSON.stringify({ erros: [{ codigo: 'E404', descricao: 'DPS não encontrada.' }] })); return; }
    const env = JSON.parse(t), ehEvento = !!env.pedidoRegistroEventoXmlGZipB64, xml = zlib.gunzipSync(Buffer.from(ehEvento ? env.pedidoRegistroEventoXmlGZipB64 : env.dpsXmlGZipB64, 'base64')).toString('utf8'); (ehEvento ? eventos : recebidos).push(xml);
    res.setHeader('content-type', 'application/json');
    if (ehEvento) {   // pedido de cancelamento
      if (modoGov === 'erro') { res.statusCode = 400; res.end(JSON.stringify({ erro: [{ codigo: 'E0822', descricao: 'O prazo para cancelar esta nota já passou.' }] })); return; }
      res.statusCode = 200; res.end(JSON.stringify({ tipoAmbiente: 1, dataHoraProcessamento: '2026-12-16T10:00:00-03:00', eventoXmlGZipB64: zlib.gzipSync(Buffer.from('<evento><infEvento><nSeqEvento>1</nSeqEvento></infEvento></evento>')).toString('base64') })); return;
    }
    if (modoGov === 'erro') { res.statusCode = 400; res.end(JSON.stringify({ erro: [{ codigo: 'E0240', descricao: 'O CEP informado não existe.' }] })); return; }
    contaNota++; const nfse = '<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe><nNFSe>' + contaNota + '</nNFSe></infNFSe></NFSe>';
    res.statusCode = 201; res.end(JSON.stringify({ tipoAmbiente: 2, idDps: 'x', chaveAcesso: 'NFS' + String(contaNota).padStart(50, '7'), dataHoraProcessamento: '2026-12-15T10:00:00-03:00', nfseXmlGZipB64: zlib.gzipSync(Buffer.from(nfse)).toString('base64') }));
  });
});
await new Promise((ok) => gov.listen(18817, '127.0.0.1', ok));
const par = forge.pki.rsa.generateKeyPair(2048), cert = forge.pki.createCertificate();
cert.publicKey = par.publicKey; cert.serialNumber = '01'; cert.validity.notBefore = new Date('2026-01-10T00:00:00Z'); cert.validity.notAfter = new Date('2027-01-10T00:00:00Z');
const at = (cnpj) => [{ name: 'commonName', value: 'EMPRESA DE TESTE LTDA:' + cnpj }, { name: 'countryName', value: 'BR' }];
cert.setSubject(at('11222333000181')); cert.setIssuer(at('11222333000181')); cert.sign(par.privateKey, forge.md.sha256.create());
const pfxB64 = Buffer.from(forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(par.privateKey, [cert], 'senha-falsa', { algorithm: '3des' })).getBytes(), 'binary').toString('base64');
for (const [nome, u] of [['estagiário', caio]]) {
  for (const [m, rota] of [['GET', '/api/nfse/status'], ['POST', '/api/nfse/certificado'], ['DELETE', '/api/nfse/certificado'], ['DELETE', '/api/nfse/identidade'], ['GET', '/api/nfse/tentativas'], ['PUT', '/api/nfse/ambiente'], ['POST', '/api/nfse/emitir'], ['POST', '/api/nfse/cancelar'], ['POST', '/api/nfse/verificar'], ['GET', '/api/nfse/xml/r-x'], ['GET', '/api/nfse/danfse/r-x'], ['POST', '/api/nfse/recuperar']]) check((await u(m, rota, m === 'GET' || m === 'DELETE' ? undefined : {})).s === 403, nome + ' não usa ' + m + ' ' + rota);
}
await dono('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'Empresa de Teste', cnpj: '11.222.333/0001-81', aliq: 6.5 } });
let st = await dono('GET', '/api/nfse/status');
check(st.s === 200 && !st.j.certificado && st.j.conexao === 'propria' && st.j.falta.join() === 'certificado' && st.j.ambiente === 2 && !JSON.stringify(st.j).includes('segredo'), 'sem certificado: falta só o certificado; ambiente de testes por padrão');
check((await dono('POST', '/api/nfse/certificado', { pfx: pfxB64, senha: 'errada' })).s === 400, 'senha errada: recusa');
check((await dono('POST', '/api/nfse/certificado', { pfx: Buffer.from('lixo').toString('base64'), senha: 'x' })).s === 400, 'arquivo que não é certificado: recusa');
await dono('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'Outra Empresa', cnpj: '45.723.174/0001-10', aliq: 6.5 } });
check((await dono('POST', '/api/nfse/certificado', { pfx: pfxB64, senha: 'senha-falsa' })).s === 400, 'certificado de outro CNPJ que o cadastrado: recusa');
await dono('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'Empresa de Teste', cnpj: '11.222.333/0001-81', aliq: 6.5 } });
let up = await dono('POST', '/api/nfse/certificado', { pfx: pfxB64, senha: 'senha-falsa' });
check(up.s === 200 && up.j.titular.doc === '11222333000181' && up.j.status.pronto === true, 'certificado certo: guardado e a emissão fica pronta');
check(!JSON.stringify(up.j).includes('PRIVATE') && !JSON.stringify(up.j).includes(pfxB64.slice(20, 60)), 'a resposta não devolve a chave nem o arquivo');
const bk2 = await dono('GET', '/api/backup');
check(bk2.s === 200 && !JSON.stringify(bk2.j).includes('"pfx"') && !JSON.stringify(bk2.j).includes('_nfse'), 'o backup não leva o cofre');
check((await dono('GET', '/api/db/_nfse')).s >= 400, 'o cofre não aparece na leitura genérica de coleções');

const pedido = (docId, extra = {}) => ({ docId, senha: 'senha-falsa', rk: 'c1|parcela|1|2026-12-10|100000', base: { cliente: 'Cliente de Teste', data: '2026-12-10', tag: 'Honorários' }, tomador: { doc: '45.723.174/0001-10', nome: 'Murilo Teste Ltda' }, servico: { descricao: 'Honorários advocatícios', valor: 1000, competencia: '2026-12-10' }, ...extra });
let em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao1'));
check(em.s === 200 && em.j.ok && em.j.ambiente === 2 && em.j.doc.status === 'teste' && em.j.doc.numero === '1' && em.j.doc.chave.length === 50 && em.j.doc.xmlGz === undefined, 'ambiente de testes: nota 1 emitida, guardada como "teste" (não vale)');
check(recebidos.length === 1 && recebidos[0].includes('<Signature') && recebidos[0].includes('<CNPJ>45723174000110</CNPJ>') && recebidos[0].includes('<tpAmb>2</tpAmb>'), 'o governo recebeu a DPS assinada, ambiente 2, tomador certo');
const lido = (await dono('GET', '/api/db/notasFiscais')).j.docs.find((d) => d.id === 'r-emissao1');
check(lido && lido.data.status === 'teste' && lido.data.emitidaPeloHorus && lido.data.xmlGz, 'o registro ficou em notasFiscais com o XML compactado');
const x = await fetch(B + '/api/nfse/xml/r-emissao1', { headers: { cookie: 'sessao=' + TOK.dono } });
check(x.status === 200 && (await x.text()).includes('<nNFSe>1</nNFSe>'), 'o XML da nota pode ser baixado');
{ const { xmlGz: _x, ...semXml } = lido.data;   // o app não tem o XML: ao marcar "enviado por WhatsApp" ele regrava o registro sem esse campo
  const pr = await dono('PUT', '/api/db/notasFiscais/r-emissao1', { ...semXml, envios: [{ via: 'WhatsApp', em: '2026-12-17' }] });
  const x2 = await fetch(B + '/api/nfse/xml/r-emissao1', { headers: { cookie: 'sessao=' + TOK.dono } });
  check(pr.s === 200 && x2.status === 200 && (await x2.text()).includes('<nNFSe>1</nNFSe>'), 'regravar o registro pelo app (ex.: enviado por WhatsApp) NÃO apaga o XML da nota'); }
{ /* conserta nota estragada por regravação antiga: sem XML e com a chave sem as letras */
  const { xmlGz: _y, ...semXml2 } = (await dono('GET', '/api/db/notasFiscais')).j.docs.find((d) => d.id === 'r-emissao1').data;
  await dono('PUT', '/api/db/notasFiscais/r-emissao1', { ...semXml2, xmlGz: '', chave: CH_LETRAS.replace(/\D/g, ''), idDps: 'NFS' + CH_LETRAS });
  const sem = await fetch(B + '/api/nfse/xml/r-emissao1', { headers: { cookie: 'sessao=' + TOK.dono } });
  modoGov = 'nota';
  const rec = await dono('POST', '/api/nfse/recuperar', { docId: 'r-emissao1', senha: 'senha-falsa' });
  modoGov = 'ok'; consultas.length = 0;
  const depois = (await dono('GET', '/api/db/notasFiscais')).j.docs.find((d) => d.id === 'r-emissao1').data;
  const x3 = await fetch(B + '/api/nfse/xml/r-emissao1', { headers: { cookie: 'sessao=' + TOK.dono } });
  check(sem.status === 404 && rec.j.ok && rec.j.chaveCorrigida && rec.j.xmlRecuperado && depois.chave === CH_LETRAS && x3.status === 200 && (await x3.text()).includes('<infNFSe'), 'recuperar: a chave volta a ter as letras (50 caracteres) e o XML é buscado de novo no governo');
  const rs = await dono('POST', '/api/nfse/recuperar', { docId: 'r-emissao1', senha: 'errada' });
  check(rs.j.ok === true && rs.j.jaTinha, 'recuperar: nota que já tem o XML não pede nada ao governo'); }
const pd = await fetch(B + '/api/nfse/danfse/r-emissao1', { headers: { cookie: 'sessao=' + TOK.dono } });
check(pd.status === 200 && /application\/pdf/.test(pd.headers.get('content-type')) && new TextDecoder('latin1').decode(await pd.arrayBuffer()).startsWith('%PDF-1.4'), 'o PDF da nota (DANFSe) pode ser baixado');
const antesDeSenha = recebidos.length;
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao1', { senha: 'errada' }));
check(em.s === 200 && em.j.ok === false && em.j.etapa === 'senha' && /Senha do certificado errada/.test(em.j.erros[0].descricao) && recebidos.length === antesDeSenha, 'senha errada: avisa e nada vai ao governo');
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao1', { senha: '' }));
check(em.s === 200 && em.j.etapa === 'senha' && /Digite a senha/.test(em.j.erros[0].descricao), 'sem senha: pede a senha');
check(!JSON.stringify((await dono('GET', '/api/db/notasFiscais')).j).includes('senha-falsa') && !JSON.stringify((await dono('GET', '/api/backup')).j).includes('senha-falsa'), 'a senha não fica guardada em lugar nenhum');
check((await dono('DELETE', '/api/nfse/identidade')).s === 200, 'a identidade do governo guardada pode ser esquecida');
const diario = (await dono('GET', '/api/nfse/tentativas')).j.lista || [];
check(diario.length >= 2 && diario[0].etapa === 'senha' && diario.some((t) => t.ok && t.numero === '1' && t.nDPS === 1), 'o diário guarda cada tentativa (senha errada e nota emitida)');
check(!JSON.stringify(diario).includes('senha-falsa') && !JSON.stringify(diario).includes('errada"'), 'o diário nunca guarda a senha');
console.log('\n— botão Verificar: confere senha, certificado, CNPJ e a conversa com o governo, sem emitir nada');
let vf = await dono('POST', '/api/nfse/verificar', { senha: 'errada' });
check(vf.s === 200 && vf.j.ok === false && vf.j.etapa === 'senha' && consultas.length === 0, 'verificar com senha errada: avisa e nem fala com o governo');
const nEmitidas = recebidos.length;
vf = await dono('POST', '/api/nfse/verificar', { senha: 'senha-falsa' });
check(vf.s === 200 && vf.j.ok === true && vf.j.itens.length === 4 && vf.j.itens.every((i) => i.ok) && /governo falou|falou com o governo/i.test(vf.j.itens[3].texto), 'verificar com tudo certo: 4 conferências ok e a mensagem de que o governo aceitou o certificado');
check(consultas.length === 1 && recebidos.length === nEmitidas, 'a verificação é só uma consulta (GET) de uma DPS inexistente: nada é emitido');
modoGov = 'proibido'; vf = await dono('POST', '/api/nfse/verificar', { senha: 'senha-falsa' });
check(vf.j.ok === false && /recusou o certificado/.test(vf.j.itens[3].texto), 'governo recusa o certificado: a verificação explica');
modoGov = 'fora'; vf = await dono('POST', '/api/nfse/verificar', { senha: 'senha-falsa' });
check(vf.j.ok === false && /inst[aá]vel/.test(vf.j.itens[3].texto), 'governo fora do ar: a verificação diz para tentar de novo');
modoGov = 'ok';
const dv = ((await dono('GET', '/api/nfse/tentativas')).j.lista || [])[0];
check(dv && dv.tipo === 'verificacao' && !JSON.stringify(dv).includes('senha-falsa'), 'a verificação fica no diário, sem senha');

modoGov = 'erro';
const nAntesAliq = recebidos.length;
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao2', { aliq: 40 }));
check(em.s === 400 && recebidos.length === nAntesAliq, 'Fase 6: alíquota fora de 0 a 34% é recusada antes de falar com o governo');
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao2', { aliq: 'abc' }));
check(em.s === 400 && recebidos.length === nAntesAliq, 'Fase 6: alíquota que não é número é recusada');
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao2', { aliq: 5.913 }));
check(em.s === 200 && em.j.ok === false && em.j.erros[0].codigo === 'E0240', 'recusa do governo: o app recebe o código e o texto');
check(recebidos.length === nAntesAliq + 1 && recebidos[recebidos.length - 1].includes('<pTotTribSN>5.91</pTotTribSN>'), 'Fase 6: a alíquota calculada pelo app (5,91%) vai na DPS, no lugar da digitada em Dados (6,5%)');
const d2 = ((await dono('GET', '/api/nfse/tentativas')).j.lista || [])[0];
check(d2 && d2.etapa === 'governo' && d2.erros[0].codigo === 'E0240' && /<Signature/.test(d2.dps) && d2.httpStatus === 400, 'a recusa do governo fica no diário, com a DPS enviada');
check(!(await dono('GET', '/api/db/notasFiscais')).j.docs.some((d) => d.id === 'r-emissao2'), 'recusada: nada é gravado como emitido');
modoGov = 'ok';
check((await dono('PUT', '/api/nfse/ambiente', { ambiente: 1 })).s === 400, 'valer de verdade exige digitar PRODUCAO');
check((await dono('PUT', '/api/nfse/ambiente', { ambiente: 1, confirmar: 'PRODUCAO' })).s === 200, 'com a confirmação, passa para produção');
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao1'));
check(em.s === 200 && em.j.ok && em.j.doc.status === 'emitida' && em.j.doc.ambiente === 1, 'em produção a mesma recebimento vira "emitida"');
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao1'));
check(em.s === 409 && em.j.error.code === 'ja_emitida', 'não emite duas vezes a mesma nota');
const dupla = await Promise.all([dono('POST', '/api/nfse/emitir', pedido('r-emissao3')), dono('POST', '/api/nfse/emitir', pedido('r-emissao3'))]);
check(dupla.filter((r) => r.j && r.j.ok).length === 1 && dupla.some((r) => r.s === 409), 'dois toques ao mesmo tempo: só uma nota sai');

console.log('\n— cancelar e substituir (Fase 5): evento oficial, arquivo de canceladas, recebimento volta para "sem nota"');
const notas = async () => (await dono('GET', '/api/db/notasFiscais')).j.docs;
const chave3 = (await notas()).find((d) => d.id === 'r-emissao3').data.chave, chave1 = (await notas()).find((d) => d.id === 'r-emissao1').data.chave;
const canc = (docId, extra = {}) => dono('POST', '/api/nfse/cancelar', { docId, senha: 'senha-falsa', cMotivo: 2, xMotivo: 'O serviço combinado não foi prestado.', ...extra });
const antesEv = eventos.length;
let cn = await canc('r-emissao3', { senha: 'errada' });
check(cn.s === 200 && cn.j.ok === false && cn.j.etapa === 'senha' && eventos.length === antesEv, 'cancelar com senha errada: avisa e nada vai ao governo');
check((await canc('r-emissao3', { xMotivo: 'curto' })).s === 400 && (await canc('r-emissao3', { cMotivo: 5 })).s === 400 && eventos.length === antesEv, 'explicação curta demais ou motivo inventado: recusa antes de falar com o governo');
check((await canc('r-inexistente')).s === 409, 'nota que não existe não se cancela');
modoGov = 'erro';
cn = await canc('r-emissao1');
check(cn.s === 200 && cn.j.ok === false && cn.j.erros[0].codigo === 'E0822' && (await notas()).find((d) => d.id === 'r-emissao1').data.status === 'emitida' && !(await notas()).some((d) => d.id === 'c-' + chave1), 'o governo recusa (fora do prazo): a nota continua emitida e nada vai para as canceladas');
const dc = ((await dono('GET', '/api/nfse/tentativas')).j.lista || [])[0];
check(dc && dc.tipo === 'cancelamento' && dc.ok === false && dc.erros[0].codigo === 'E0822' && !JSON.stringify(dc).includes('senha-falsa'), 'a recusa do cancelamento fica no diário, sem senha');
modoGov = 'ok';
cn = await canc('r-emissao3');
const ev = eventos[eventos.length - 1] || '';
check(cn.s === 200 && cn.j.ok && cn.j.doc.status === 'cancelada' && cn.j.doc.id === 'c-' + chave3 && cn.j.doc.cancelamento.motivo === 'Serviço não prestado', 'cancelado no governo: a nota vai para o arquivo de canceladas (c-<chave>)');
check(ev.startsWith('<?xml version="1.0" encoding="UTF-8"?><pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infPedReg Id="PRE' + chave3 + '101101">') && ev.includes('<tpAmb>1</tpAmb>') && ev.includes('<CNPJAutor>11222333000181</CNPJAutor>') && ev.includes('<chNFSe>' + chave3 + '</chNFSe>') &&
  ev.includes('<e101101><xDesc>Cancelamento de NFS-e</xDesc><cMotivo>2</cMotivo><xMotivo>O serviço combinado não foi prestado.</xMotivo></e101101>') && /<\/infPedReg><Signature/.test(ev), 'o governo recebeu o evento e101101 assinado, com o Id, o autor, a chave e o motivo no leiaute oficial');
const depois = await notas();
check(!depois.some((d) => d.id === 'r-emissao3') && depois.some((d) => d.id === 'c-' + chave3 && d.data.status === 'cancelada' && d.data.docIdOrigem === 'r-emissao3' && d.data.eventoXmlGz), 'o recebimento voltou para "sem nota" (registro de origem saiu) e o evento ficou guardado');
check((await canc('r-emissao3')).s === 409 && (await canc('c-' + chave3)).s === 409, 'nota já cancelada não se cancela de novo');
const sub = (docId, u, extra = {}) => dono('POST', '/api/nfse/emitir', { ...pedido(docId), substitui: { docId: 'r-emissao1', cMotivo: '99', xMotivo: 'Troca do tomador a pedido do cliente.', ...u }, ...extra });
check((await sub('r-emissao1', { cMotivo: '77' })).s === 400 && (await sub('r-emissao1', { xMotivo: 'curta' })).s === 400 && (await sub('r-emissao1', { docId: 'r-inexistente' })).s === 409, 'substituir: motivo inventado, explicação curta ou nota inexistente são recusados');
const nDps0 = recebidos.length;
let sb = await sub('r-emissao1', {});
check(sb.s === 200 && sb.j.ok && sb.j.doc.status === 'emitida' && sb.j.doc.substituiu.chave === chave1 && sb.j.arquivada && sb.j.arquivada.id === 'c-' + chave1, 'substituir: a nota nova sai apontando a antiga e a antiga vai para as canceladas');
const dpsSub = recebidos[recebidos.length - 1] || '';
check(recebidos.length === nDps0 + 1 && dpsSub.includes('<subst><chSubstda>' + chave1 + '</chSubstda><cMotivo>99</cMotivo><xMotivo>Troca do tomador a pedido do cliente.</xMotivo></subst><prest>'), 'a DPS da nota nova leva o bloco <subst> com a chave da antiga, o motivo e a explicação');
const dep2 = await notas(), novo1 = dep2.find((d) => d.id === 'r-emissao1').data;
check(novo1.status === 'emitida' && novo1.chave !== chave1 && !novo1.arquivoId && (novo1.envios || []).length === 0 && dep2.find((d) => d.id === 'c-' + chave1).data.substituidaPor.chave === novo1.chave && dep2.find((d) => d.id === 'c-' + chave1).data.cancelamento.tipo === 'substituicao', 'a nota nova ocupou o lugar da antiga (sem PDF nem envios dela) e a antiga ficou como "substituída por"');
check(await dono('PUT', '/api/nfse/ambiente', { ambiente: 2 }).then((r) => r.s === 200), 'volta ao ambiente de testes');
const sb2 = await sub('r-emissao6', { docId: 'r-emissao1' });
check(sb2.s === 409 && sb2.j.error.code === 'ambiente_diferente', 'não substitui no ambiente de testes uma nota que vale (ambientes diferentes)');
for (const id of ['c-' + chave3, 'c-' + chave1, 'r-emissao6']) await dono('DELETE', '/api/db/notasFiscais/' + id);
await dono('PUT', '/api/nfse/ambiente', { ambiente: 2 });
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao4', { tomador: { doc: '123', nome: '' } }));
check(em.s === 200 && em.j.ok === false && em.j.etapa === 'conferir', 'dados incompletos: avisa antes de falar com o governo');
check((await dono('DELETE', '/api/nfse/certificado')).s === 200 && (await dono('GET', '/api/nfse/status')).j.certificado === null, 'o certificado pode ser apagado do cofre');
em = await dono('POST', '/api/nfse/emitir', pedido('r-emissao5'));
check(em.s === 409 && em.j.error.code === 'nao_pronto', 'sem certificado a emissão explica o que falta');
for (const id of ['r-emissao1', 'r-emissao3']) await dono('DELETE', '/api/db/notasFiscais/' + id);

console.log('\n— advogados emitem com o certificado e o contador deles, no cofre deles');
modoGov = 'ok';
const par2 = forge.pki.rsa.generateKeyPair(2048), cert2 = forge.pki.createCertificate();
cert2.publicKey = par2.publicKey; cert2.serialNumber = '02'; cert2.validity.notBefore = new Date('2026-01-10T00:00:00Z'); cert2.validity.notAfter = new Date('2027-01-10T00:00:00Z');
cert2.setSubject(at('45723174000110')); cert2.setIssuer(at('45723174000110')); cert2.sign(par2.privateKey, forge.md.sha256.create());
const pfx2B64 = Buffer.from(forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(par2.privateKey, [cert2], 'senha-falsa', { algorithm: '3des' })).getBytes(), 'binary').toString('base64');
await dono('PUT', '/api/db/notasFiscais/cfg', { desde: '2026-12-01', prest: { nome: 'Empresa de Teste', cnpj: '11.222.333/0001-81', aliq: 6.5 } });
check((await dono('POST', '/api/nfse/certificado', { pfx: pfxB64, senha: 'senha-falsa' })).s === 200, 'o proprietário volta a guardar o certificado dele');
let sa = await ana('GET', '/api/nfse/status');
check(sa.s === 200 && sa.j.certificado === null && sa.j.falta.join() === 'certificado', 'a Ana não tem certificado: o do proprietário não vale para ela');
check((await ana('POST', '/api/nfse/certificado', { pfx: pfxB64, senha: 'senha-falsa' })).s === 400, 'a Ana não consegue guardar o certificado do CNPJ do proprietário (não é o CNPJ dela)');
up = await ana('POST', '/api/nfse/certificado', { pfx: pfx2B64, senha: 'senha-falsa' });
check(up.s === 200 && up.j.titular.doc === '45723174000110' && up.j.status.pronto === true, 'a Ana guarda o certificado do CNPJ dela e a emissão fica pronta');
check((await dono('GET', '/api/nfse/status')).j.certificado.doc === '11222333000181' && (await bruno('GET', '/api/nfse/status')).j.certificado === null, 'o certificado do proprietário não mudou e o Bruno continua sem certificado');
let ea = await ana('POST', '/api/nfse/emitir', pedido('r-ana1'));
check(ea.s === 200 && ea.j.ok && ea.j.doc.status === 'teste' && ea.j.doc.nDPS === 1 && String(recebidos[recebidos.length - 1]).includes('45723174000110'), 'a Ana emite com o CNPJ dela e o contador de DPS dela começa no 1');
check((await tem(ana, 'r-ana1')) && !(await tem(dono, 'r-ana1')) && !(await tem(bruno, 'r-ana1')), 'a nota fica só no cofre da Ana');
check((await ana('GET', '/api/nfse/xml/r-ana1')).s === 200, 'a Ana baixa o XML da nota dela');
for (const [nome, u] of [['o Bruno', bruno], ['o proprietário', dono]]) {
  check((await u('GET', '/api/nfse/xml/r-ana1')).s === 404 && (await u('GET', '/api/nfse/danfse/r-ana1')).s === 404, nome + ' não baixa o XML nem o PDF da nota da Ana');
  check((await u('POST', '/api/nfse/cancelar', { docId: 'r-ana1', senha: 'senha-falsa', cMotivo: 1, xMotivo: 'Teste de cancelamento indevido por outro' })).s === 409, nome + ' não cancela a nota da Ana');
  check((await u('POST', '/api/nfse/recuperar', { docId: 'r-ana1', senha: 'senha-falsa' })).s === 409, nome + ' não mexe na nota da Ana pela recuperação');
}
check((await ana('GET', '/api/nfse/tentativas')).j.lista[0].docId === 'r-ana1' && !JSON.stringify((await dono('GET', '/api/nfse/tentativas')).j).includes('r-ana1') && (await bruno('GET', '/api/nfse/tentativas')).j.lista.length === 0, 'o diário de tentativas é de cada um');
em = await bruno('POST', '/api/nfse/emitir', pedido('r-bruno1'));
check(em.s === 409 && em.j.error.code === 'nao_pronto', 'o Bruno, sem certificado nem CNPJ, não emite: o servidor explica o que falta');
check((await ana('POST', '/api/nfse/emitir', pedido('r-ana2', { rk: 'outra|chave|1' }))).j.doc.nDPS === 2, 'a segunda nota da Ana tem o número de DPS 2 (contador dela)');
const bkA = await dono('GET', '/api/backup');
check(bkA.s === 200 && !JSON.stringify(bkA.j).includes('r-ana1') && !JSON.stringify(bkA.j).includes('PJ da Ana') && !JSON.stringify(bkA.j).includes('45723174000110'), 'o backup do proprietário não leva as notas, a configuração nem o certificado da Ana');
for (const id of ['r-ana1', 'r-ana2', 'cfg']) await ana('DELETE', '/api/db/notasFiscais/' + id);
check((await ana('DELETE', '/api/nfse/certificado')).s === 200 && (await ana('GET', '/api/nfse/status')).j.certificado === null && (await dono('GET', '/api/nfse/status')).j.certificado !== null, 'a Ana apaga o certificado dela e o do proprietário continua guardado');
await dono('DELETE', '/api/nfse/certificado');
await new Promise((ok) => gov.close(ok));

console.log('\n— limpeza');
check((await dono('DELETE', '/api/db/notasFiscais/r-teste1')).s === 200 && (await dono('DELETE', '/api/db/notasFiscais/r-teste2')).s === 200 && (await dono('DELETE', '/api/db/notasFiscais/cfg')).s === 200, 'proprietário apaga');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
