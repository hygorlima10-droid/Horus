// Teste OFFLINE do protótipo (não fala com o governo): monta a DPS com dados inventados, valida no esquema oficial (xmllint),
// assina com um certificado de TESTE gerado na hora (autoassinado, não é ICP-Brasil, apagado ao fim) e confere a assinatura.
//   cd prototipo-nfse && npm install && node teste-offline.mjs
import { execFileSync, spawn } from 'node:child_process';
import https from 'node:https';
import { gunzipSync } from 'node:zlib';
import { lerPfx, titular } from './certificado.mjs';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarDps, conferir, idDps, dhBrasilia } from './dps.mjs';
import { assinarDps, verificarAssinatura } from './assinar.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), XSD = join(AQUI, 'xsd', '1.02', 'DPS_v1.02.xsd');
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const tmp = mkdtempSync(join(tmpdir(), 'nfse-proto-'));
const validar = (xml) => { const f = join(tmp, 'x.xml'); writeFileSync(f, xml); try { execFileSync('xmllint', ['--noout', '--schema', XSD, f], { stdio: 'pipe' }); return ''; } catch (e) { return String(e.stderr || e.message).split('\n').slice(0, 4).join(' | '); } };

// dados inventados (CNPJs/CPF válidos de exemplo, nenhum real)
const base = {
  ambiente: 2, serie: 1, nDPS: '15', dhEmi: '2026-12-15T10:30:00-03:00',
  prestador: { cnpj: '11.222.333/0001-81', im: '12345', nome: 'Advogado de Teste Sociedade Individual', fone: '(64) 99999-0000', email: 'teste@exemplo.com.br', aliqSimples: 6.62,
    endereco: { cep: '75650-000', logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cMun: '5213806' } },
  tomador: { doc: '529.982.247-25', nome: 'Joana Pereira Lima', email: 'joana@exemplo.com.br', endereco: { cep: '74000-000', logradouro: 'Av. Teste', numero: '77', bairro: 'Setor Central', cMun: '5208707' } },
  servico: { descricao: 'Prestação de serviços advocatícios — Inventário', valor: 1500, competencia: '2026-12-10' }
};

console.log('\n— Id e data');
const id = idDps({ cLocEmi: '5213806', cnpj: base.prestador.cnpj, serie: 1, nDPS: 15 });
check(id === 'DPS5213806211222333000181' + '00001' + '000000000000015' && id.length === 45, 'Id da DPS tem 45 caracteres: ' + id);
check(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d-03:00$/.test(dhBrasilia(new Date('2026-12-15T13:30:00Z'))) && dhBrasilia(new Date('2026-12-15T13:30:00Z')) === '2026-12-15T10:30:00-03:00', 'data-hora em Brasília (-03:00)');

console.log('\n— DPS no esquema oficial 1.02');
let { xml } = montarDps(base);
let erro = validar(xml); check(erro === '', 'DPS (tomador PF) é válida no esquema oficial' + (erro ? ' — ' + erro : ''));
({ xml: xml } = montarDps({ ...base, tomador: { doc: '11.444.777/0001-61', nome: 'Escritório de Teste Ltda', endereco: { cep: '75650-000', logradouro: 'Rua A', numero: '1', bairro: 'Centro' } } }));
erro = validar(xml); check(erro === '', 'DPS (tomador CNPJ, como o Murilo) é válida no esquema' + (erro ? ' — ' + erro : ''));
({ xml: xml } = montarDps({ ...base, tomador: { doc: '529.982.247-25', nome: 'Sem endereço' } }));
erro = validar(xml); check(erro === '', 'DPS sem endereço do tomador também é válida' + (erro ? ' — ' + erro : ''));
({ xml: xml } = montarDps({ ...base, servico: { ...base.servico, descricao: 'Honorários <êxito> & "custas"', valor: 1234.5 } }));
erro = validar(xml); check(erro === '' && xml.includes('&lt;êxito&gt; &amp;') && xml.includes('<vServ>1234.50</vServ>'), 'caracteres especiais escapados e valor com 2 casas' + (erro ? ' — ' + erro : ''));
const ruim = xml.replace('<tpAmb>2</tpAmb>', '<tpAmb>9</tpAmb>');
check(validar(ruim) !== '', 'o validador recusa um XML errado (tpAmb = 9)');
({ xml } = montarDps(base));
check(/<regApTribSN>1<\/regApTribSN><regEspTrib>0<\/regEspTrib>/.test(xml) && /<cTribNac>171401<\/cTribNac>/.test(xml) && /<cLocPrestacao>5213806<\/cLocPrestacao>/.test(xml) && /<pTotTribSN>6\.62<\/pTotTribSN>/.test(xml), 'Simples (opSimpNac 3, ISS pelo Simples, sem regime especial), serviço 171401, Morrinhos e alíquota 6,62%');

console.log('\n— conferência dos dados');
check(conferir(base).length === 0, 'dados completos: nada falta');
check(conferir({ ...base, tomador: { nome: 'X' } }).includes('CPF ou CNPJ do tomador'), 'sem CPF/CNPJ do tomador é apontado');
check(conferir({ ...base, prestador: { ...base.prestador, aliqSimples: '' } }).includes('alíquota do Simples do prestador'), 'sem alíquota é apontado');
check(conferir({ ...base, servico: { ...base.servico, valor: 0 } }).includes('valor do serviço'), 'valor zero é apontado');

console.log('\n— assinatura (certificado de teste autoassinado)');
const key = join(tmp, 'k.pem'), crt = join(tmp, 'c.pem');
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt, '-days', '2', '-subj', '/CN=TESTE NFSE PROTOTIPO:11222333000181/O=sem validade'], { stdio: 'pipe' });
const chave = readFileSync(key, 'utf8'), cert = readFileSync(crt, 'utf8');
const ass = assinarDps(xml, chave, cert);
check(/<Signature xmlns="http:\/\/www\.w3\.org\/2000\/09\/xmldsig#"/.test(ass) && ass.indexOf('</infDPS><Signature') > 0, 'assinatura entra como irmã do infDPS, dentro da DPS');
check(ass.includes('rsa-sha256') && ass.includes('xmlenc#sha256') && ass.includes('enveloped-signature') && ass.includes('<X509Certificate>'), 'perfil: RSA-SHA256, digest SHA-256, enveloped, certificado no XML');
check(ass.includes('URI="#' + id) || /URI="#DPS\d{42}"/.test(ass), 'a referência aponta para o Id do infDPS');
erro = validar(ass); check(erro === '', 'a DPS assinada continua válida no esquema oficial' + (erro ? ' — ' + erro : ''));
check(verificarAssinatura(ass, cert).ok, 'a assinatura confere');
check(!verificarAssinatura(ass.replace('<vServ>1500.00</vServ>', '<vServ>9500.00</vServ>'), cert).ok, 'mexer no valor depois de assinar invalida a assinatura');


console.log('\n— certificado A1 (.pfx) lido na memória');
const pfx = join(tmp, 'c.pfx');
execFileSync('openssl', ['pkcs12', '-export', '-inkey', key, '-in', crt, '-out', pfx, '-passout', 'pass:senha-de-teste'], { stdio: 'pipe' });
const lido = lerPfx(pfx, 'senha-de-teste');
check(/PRIVATE KEY/.test(lido.chave) && /BEGIN CERTIFICATE/.test(lido.cert), 'o .pfx entrega chave e certificado');
let recusou = false; try { lerPfx(pfx, 'senha-errada'); } catch (e) { recusou = /senha errada/.test(e.message); }
check(recusou, 'senha errada é recusada com mensagem clara');
const tt = titular(lido.cert);
check(tt.nome === 'TESTE NFSE PROTOTIPO' && tt.doc === '11222333000181' && /^\d{4}-\d\d-\d\d$/.test(tt.validoAte), 'lê nome, CNPJ e validade do titular do certificado');
const antigo = join(tmp, 'antigo.pfx');
execFileSync('openssl', ['pkcs12', '-export', '-legacy', '-inkey', key, '-in', crt, '-out', antigo, '-passout', 'pass:senha-de-teste'], { stdio: 'pipe' });
check(/PRIVATE KEY/.test(lerPfx(antigo, 'senha-de-teste').chave), 'também lê o formato antigo de .pfx (o dos certificados A1 comuns)');
check(verificarAssinatura(assinarDps(xml, lido.chave, lido.cert), lido.cert).ok, 'assinar com o certificado vindo do .pfx também confere');

console.log('\n— envio (servidor falso local com certificado de cliente obrigatório)');
const srvKey = join(tmp, 'sk.pem'), srvCrt = join(tmp, 'sc.pem');
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', srvKey, '-out', srvCrt, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'pipe' });
let recebido = null, chamadas = 0;
const srv = https.createServer({ key: readFileSync(srvKey), cert: readFileSync(srvCrt), requestCert: true, rejectUnauthorized: false }, (rq, rs) => {
  let b = ''; rq.on('data', (c) => (b += c)); rq.on('end', () => { chamadas++; if (!recebido) recebido = { metodo: rq.method, url: rq.url, ct: rq.headers['content-type'], cliente: !!(rq.socket.getPeerCertificate() || {}).subject, corpo: b }; rs.writeHead(400, { 'content-type': 'application/json' }); rs.end(JSON.stringify(chamadas < 3 ? { erros: [{ Codigo: 'E1229', Descricao: 'Xml não está utilizando codificação UTF-8.' }] } : { erros: [{ Codigo: 'E9999', Descricao: 'rejeição de teste' }] })); });
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const porta = srv.address().port, dadosJson = join(tmp, 'dados.json');
writeFileSync(dadosJson, JSON.stringify({ serie: 1, nDPS: '3', prestador: { ...base.prestador, cnpj: 'DO_CERTIFICADO', nome: 'DO_CERTIFICADO' }, tomador: base.tomador, servico: base.servico }));
const saida = await new Promise((res) => { let o = ''; const c = spawn('node', [join(AQUI, 'enviar.mjs'), dadosJson, pfx], { cwd: tmp, env: { ...process.env, NFSE_PFX: pfx, NFSE_PFX_SENHA: 'senha-de-teste', NFSE_URL: `https://localhost:${porta}/nfse`, NODE_EXTRA_CA_CERTS: srvCrt } }); c.stdin.end('s\n'); c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', () => res(o)); });
// tomador "INFORMAR" no dados-teste.json: o número real vem de NFSE_TOMADOR (ou é digitado) e entra no XML
writeFileSync(join(tmp, 'dados-inf.json'), JSON.stringify({ serie: 1, nDPS: '4', prestador: base.prestador, tomador: { ...base.tomador, doc: 'INFORMAR' }, servico: base.servico }));
const infSaida = execFileSync('node', [join(AQUI, 'enviar.mjs'), join(tmp, 'dados-inf.json'), '--seco'], { cwd: tmp, env: { ...process.env, NFSE_PFX_SENHA: 'senha-de-teste', NFSE_TOMADOR: '11.444.777/0001-61' }, encoding: 'utf8' });
const arqInf = (infSaida.match(/saida\/(\S+\.xml)/) || [])[1];
check(arqInf && readFileSync(join(tmp, 'saida', arqInf), 'utf8').includes('<toma><CNPJ>11444777000161</CNPJ>') && !infSaida.includes('11444777000161'), 'tomador "INFORMAR": o número digitado entra no XML e não aparece na saída');
srv.close();
check(recebido && recebido.metodo === 'POST' && recebido.url === '/nfse' && /json/.test(recebido.ct), 'envia um POST em JSON para o endereço configurado');
check(recebido && recebido.cliente, 'apresenta o certificado do cliente (mTLS)');
let xmlEnviado = ''; try { xmlEnviado = gunzipSync(Buffer.from(JSON.parse(recebido.corpo).dpsXmlGZipB64, 'base64')).toString('utf8'); } catch (e) {}
check(xmlEnviado.startsWith('<?xml version="1.0" encoding="UTF-8"?><DPS') && xmlEnviado.includes('<Signature') && verificarAssinatura(xmlEnviado, lido.cert).ok, 'o corpo leva a DPS assinada, com a declaração UTF-8 (gzip + base64), e a assinatura confere do outro lado');
const acentos = Buffer.from(xmlEnviado, 'utf8');
check(validar(xmlEnviado) === '' && acentos.includes(Buffer.from('advocatícios', 'utf8')), 'o XML enviado, com a declaração, continua válido no esquema oficial e os acentos seguem em UTF-8');
check(chamadas === 3 && /charset=utf-8/.test(saida) && /quebra de linha/.test(saida), 'diante de E1229 tenta as variantes e para na primeira resposta diferente (3 envios)');
check(/HTTP 400/.test(saida) && /rejeição de teste/.test(saida) && /rejeição de teste/.test(readFileSync(join(tmp, 'resultado.txt'), 'utf8')), 'mostra e guarda a resposta do servidor (aqui, uma rejeição de teste)');
check(xmlEnviado.includes('<prest><CNPJ>11222333000181</CNPJ>') && !/<prest>[^]*?<xNome>/.test(xmlEnviado.split('<\/prest>')[0]), 'o CNPJ do prestador veio do certificado e o nome NÃO vai no XML (E0121)');
check(!/senha-de-teste/.test(saida), 'a senha do certificado não aparece na saída');

rmSync(tmp, { recursive: true, force: true });
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
