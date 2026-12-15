// Notas fiscais — cliente HTTPS com certificado de cliente (src/nfse/tls.js), contra um servidor TLS local (Node) que EXIGE o certificado.
// Certificados falsos gerados aqui. Sem servidor do Horus:  node test/rodar.mjs nfse-tls
import forge from 'node-forge';
import tls from 'node:tls';
import net from 'node:net';
import { once } from 'node:events';
import { Readable, Writable } from 'node:stream';
import { postHttps } from '../src/nfse/tls.js';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };

function fazerCert(cn, san) {
  const par = forge.pki.rsa.generateKeyPair(2048), c = forge.pki.createCertificate();
  c.publicKey = par.publicKey; c.serialNumber = '01'; c.validity.notBefore = new Date('2026-01-01T00:00:00Z'); c.validity.notAfter = new Date('2027-12-31T00:00:00Z');
  const a = [{ name: 'commonName', value: cn }]; c.setSubject(a); c.setIssuer(a);
  if (san) c.setExtensions([{ name: 'subjectAltName', altNames: san.map((v) => ({ type: 2, value: v })) }]);
  c.sign(par.privateKey, forge.md.sha256.create());
  return { par, cert: c, pem: forge.pki.certificateToPem(c), chave: forge.pki.privateKeyToPem(par.privateKey), der: Uint8Array.from(forge.asn1.toDer(forge.pki.certificateToAsn1(c)).getBytes(), (x) => x.charCodeAt(0)) };
}
const srv = fazerCert('localhost', ['localhost', '*.exemplo.gov.br']), cli = fazerCert('EMPRESA DE TESTE LTDA:11222333000181');
const pkcs8 = Uint8Array.from(forge.asn1.toDer(forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(cli.par.privateKey))).getBytes(), (x) => x.charCodeAt(0));

let recebido = null, modo = 'normal';
const servidor = tls.createServer({ key: srv.chave, cert: srv.pem, requestCert: true, rejectUnauthorized: false, minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ciphers: 'ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384', sigalgs: 'RSA+SHA256:RSA-PSS+SHA256' }, (s) => {
  let dados = Buffer.alloc(0);
  s.on('data', (d) => {
    dados = Buffer.concat([dados, d]);
    const i = dados.indexOf('\r\n\r\n'); if (i < 0) return;
    const m = /content-length: (\d+)/i.exec(dados.slice(0, i).toString()), n = m ? Number(m[1]) : 0;
    if (dados.length < i + 4 + n) return;
    const pc = s.getPeerCertificate(); recebido = { cert: pc && pc.raw ? Uint8Array.from(pc.raw) : null, cab: dados.slice(0, i).toString(), corpo: dados.slice(i + 4).toString('utf8'), cifra: s.getCipher().name, versao: s.getProtocol() };
    if (modo === 'chunks') s.end('HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n6\r\n{"ok":\r\n5\r\ntrue}\r\n0\r\n\r\n');
    else if (modo === 'erro') { const t = '{"erro":{"codigo":"E0121","descricao":"x"}}'; s.end('HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: ' + t.length + '\r\n\r\n' + t); }
    else s.end('HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: ' + Buffer.byteLength('{"chaveAcesso":"NFS123","acentos":"ção"}') + '\r\nConnection: close\r\n\r\n{"chaveAcesso":"NFS123","acentos":"ção"}');
  });
  s.on('error', () => {});
});
servidor.listen(0, '127.0.0.1'); await once(servidor, 'listening');
const porta = servidor.address().port;
const abrirSocket = async () => { const s = net.connect(porta, '127.0.0.1'); await once(s, 'connect'); return { readable: Readable.toWeb(s), writable: Writable.toWeb(s), close() { s.destroy(); } }; };
const pins = {}; const pinGet = async (h) => pins[h] || null, pinSet = async (h, v) => { pins[h] = v; };
const op = { abrirSocket, pinGet, pinSet, tempoMs: 8000, agora: Date.parse('2026-12-15T12:00:00Z') };
const corpo = JSON.stringify({ dpsXmlGZipB64: 'AAAA' + 'x'.repeat(40000) });   // maior que um registro TLS (16 KB)
const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: corpo };

console.log('\n— conversa completa com certificado de cliente');
let r = await postHttps('https://localhost/SefinNacional/nfse', init, { pkcs8, certDer: cli.der }, op);
check(r.status === 201 && (await r.text()) === '{"chaveAcesso":"NFS123","acentos":"ção"}', 'resposta 201 lida inteira, com acentos');
check(recebido && recebido.versao === 'TLSv1.2' && /GCM/.test(recebido.cifra), 'TLS 1.2 com AES-GCM (' + (recebido && recebido.cifra) + ')');
check(recebido && recebido.cert && Buffer.from(recebido.cert).equals(Buffer.from(cli.der)), 'o servidor recebeu o certificado do cliente (e a prova de que a chave é dele)');
check(recebido && recebido.corpo === corpo && /POST \/SefinNacional\/nfse HTTP\/1\.1/.test(recebido.cab) && /Host: localhost/.test(recebido.cab), 'corpo de 40 KB, caminho e Host chegaram certos');
check(Object.keys(pins).length === 1, 'identidade do servidor fixada na primeira conexão');

console.log('\n— outras respostas');
modo = 'chunks'; r = await postHttps('https://localhost/x', init, { pkcs8, certDer: cli.der }, op);
check(r.status === 201 && (await r.text()) === '{"ok":true}', 'resposta em pedaços (chunked) montada');
modo = 'erro'; r = await postHttps('https://localhost/x', init, { pkcs8, certDer: cli.der }, op);
check(r.status === 400 && /E0121/.test(await r.text()), 'erro 400 do governo chega com o texto');
modo = 'normal';

console.log('\n— segurança');
const erroDe = async (f) => { try { await f(); return ''; } catch (e) { return String(e.message); } };
let m = await erroDe(() => postHttps('https://outro.gov.br/x', init, { pkcs8, certDer: cli.der }, { ...op, pinGet: async () => null }));
check(/não é do endereço/.test(m), 'certificado de outro nome é recusado antes de enviar qualquer coisa');
m = await erroDe(() => postHttps('https://localhost/x', init, { pkcs8, certDer: cli.der }, { ...op, pinGet: async () => 'f'.repeat(64) }));
check(/identidade do site do governo mudou/.test(m), 'identidade diferente da guardada é recusada');
m = await erroDe(() => postHttps('https://localhost/x', init, { pkcs8, certDer: cli.der }, { ...op, agora: Date.parse('2030-01-01') }));
check(/fora da validade/.test(m), 'certificado do servidor vencido é recusado');
m = await erroDe(() => postHttps('https://a.exemplo.gov.br/x', init, { pkcs8, certDer: cli.der }, { ...op, pinGet: async () => null }));
check(m === '', 'curinga *.exemplo.gov.br vale para a.exemplo.gov.br');
m = await erroDe(() => postHttps('https://a.b.exemplo.gov.br/x', init, { pkcs8, certDer: cli.der }, { ...op, pinGet: async () => null }));
check(/não é do endereço/.test(m), 'curinga não vale para dois níveis');
m = await erroDe(() => postHttps('http://localhost/x', init, { pkcs8, certDer: cli.der }, op));
check(/Só HTTPS/.test(m), 'http simples é recusado');

console.log('\n— outra cifra (AES-256 / SHA-384) e assinatura RSA-PSS');
let rec2 = null;
const servidor2 = tls.createServer({ key: srv.chave, cert: srv.pem, requestCert: true, rejectUnauthorized: false, minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ciphers: 'ECDHE-RSA-AES256-GCM-SHA384', sigalgs: 'RSA-PSS+SHA256' }, (s) => {
  s.once('data', (d) => { const pc = s.getPeerCertificate(); rec2 = { cert: pc && pc.raw ? Uint8Array.from(pc.raw) : null, cifra: s.getCipher().name }; s.end('HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok'); });
  s.on('error', () => {});
});
servidor2.listen(0, '127.0.0.1'); await once(servidor2, 'listening');
const abrir2 = async () => { const s = net.connect(servidor2.address().port, '127.0.0.1'); await once(s, 'connect'); return { readable: Readable.toWeb(s), writable: Writable.toWeb(s), close() { s.destroy(); } }; };
r = await postHttps('https://localhost/x', { ...init, body: '{}' }, { pkcs8, certDer: cli.der }, { ...op, abrirSocket: abrir2, pinGet: async () => null });
check(r.status === 200 && (await r.text()) === 'ok' && rec2 && /AES256-GCM-SHA384/.test(rec2.cifra) && Buffer.from(rec2.cert).equals(Buffer.from(cli.der)), 'AES-256, SHA-384 e assinatura PSS funcionam (' + (rec2 && rec2.cifra) + ')');
servidor2.close();

console.log('\n— servidor que fica mudo depois da conexão (o caso real): o erro diz em que passo parou');
const mudo = tls.createServer({ key: srv.chave, cert: srv.pem, requestCert: true, rejectUnauthorized: false, minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2' }, (s) => { s.on('data', () => {}); s.on('error', () => {}); });
mudo.listen(0, '127.0.0.1'); await once(mudo, 'listening');
const abrir3 = async () => { const s = net.connect(mudo.address().port, '127.0.0.1'); await once(s, 'connect'); return { readable: Readable.toWeb(s), writable: Writable.toWeb(s), close() { s.destroy(); } }; };
m = await erroDe(() => postHttps('https://localhost/x', { ...init, body: '{}' }, { pkcs8, certDer: cli.der }, { ...op, abrirSocket: abrir3, tempoMs: 1500, pinGet: async () => null }));
check(/demorou demais/.test(m) && /passos:.*Finished do servidor conferido.*enviando a requisição/.test(m), 'silêncio do servidor: erro claro com os passos (' + m.slice(m.indexOf('[passos')).slice(0, 160) + ')');
mudo.close();
console.log('\n— servidor que pede o certificado SÓ DEPOIS do pedido (renegociação, como o do governo)');
let recReneg = null;
const reneg = tls.createServer({ key: srv.chave, cert: srv.pem, requestCert: false, minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ciphers: 'ECDHE-RSA-AES128-GCM-SHA256' }, (s) => {
  let dados = Buffer.alloc(0), feito = false;
  s.on('data', (d) => {
    dados = Buffer.concat([dados, d]);
    const i = dados.indexOf('\r\n\r\n'); if (i < 0 || feito) return;
    const m = /content-length: (\d+)/i.exec(dados.slice(0, i).toString()), n = m ? Number(m[1]) : 0;
    if (dados.length < i + 4 + n) return;
    feito = true;
    s.renegotiate({ requestCert: true, rejectUnauthorized: false }, (err) => {
      if (err) { s.destroy(); return; }
      const pc = s.getPeerCertificate(); recReneg = { cert: pc && pc.raw ? Uint8Array.from(pc.raw) : null, corpo: dados.slice(i + 4).toString('utf8') };
      const t = '{"chaveAcesso":"NFS-RENEG"}';
      s.end('HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: ' + t.length + '\r\nConnection: close\r\n\r\n' + t);
    });
  });
  s.on('error', () => {});
});
reneg.listen(0, '127.0.0.1'); await once(reneg, 'listening');
const abrir4 = async () => { const s = net.connect(reneg.address().port, '127.0.0.1'); await once(s, 'connect'); return { readable: Readable.toWeb(s), writable: Writable.toWeb(s), close() { s.destroy(); } }; };
const corpoR = JSON.stringify({ dpsXmlGZipB64: 'BBBB' + 'y'.repeat(5000) });
r = await postHttps('https://localhost/SefinNacional/nfse', { ...init, body: corpoR }, { pkcs8, certDer: cli.der }, { ...op, abrirSocket: abrir4, pinGet: async () => null });
check(r.status === 201 && /NFS-RENEG/.test(await r.text()), 'resposta 201 depois da renegociação');
check(recReneg && recReneg.cert && Buffer.from(recReneg.cert).equals(Buffer.from(cli.der)), 'o servidor recebeu o certificado do cliente na renegociação');
check(recReneg && recReneg.corpo === corpoR, 'o pedido enviado antes da renegociação chegou inteiro');
reneg.close();
servidor.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
