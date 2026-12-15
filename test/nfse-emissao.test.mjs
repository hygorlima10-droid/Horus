// Notas fiscais, Fase 3 — emissão pelo Worker (src/nfse/*): DPS igual à do protótipo, assinatura conferida pela biblioteca xml-crypto, cofre cifrado, abertura do .pfx,
// resposta do governo (201 e erro). Tudo com certificado e CNPJ FALSOS gerados aqui. Sem servidor:  node test/rodar.mjs nfse-emissao
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { DOMParser } from '@xmldom/xmldom';
import { montarDps as montarDpsProto } from '../prototipo-nfse/dps.mjs';
import { montarDps, conferir } from '../src/nfse/dps.js';
import { assinarDps, paraB64, deB64 } from '../src/nfse/xmldsig.js';
import { abrirPfx, cifrar, decifrar } from '../src/nfse/cofre.js';
import { emitirNota, erosDoGoverno, gzip, gunzip, URLS } from '../src/nfse/emitir.js';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };

/* certificado falso (CNPJ inventado) e .pfx com senha */
const par = forge.pki.rsa.generateKeyPair(2048);
const cert = forge.pki.createCertificate();
cert.publicKey = par.publicKey; cert.serialNumber = '01';
cert.validity.notBefore = new Date('2026-01-10T00:00:00Z'); cert.validity.notAfter = new Date('2027-01-10T00:00:00Z');
const attrs = [{ name: 'commonName', value: 'EMPRESA DE TESTE LTDA:11222333000181' }, { name: 'countryName', value: 'BR' }];
cert.setSubject(attrs); cert.setIssuer(attrs); cert.sign(par.privateKey, forge.md.sha256.create());
const certPem = forge.pki.certificateToPem(cert), chavePem = forge.pki.privateKeyToPem(par.privateKey);
const pfxDer = forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(par.privateKey, [cert], 'senha-falsa', { algorithm: '3des' })).getBytes();
const pfx = Uint8Array.from(pfxDer, (c) => c.charCodeAt(0));

const dados = {
  ambiente: 2, nDPS: 7, serie: 1,
  prestador: { cnpj: '11.222.333/0001-81', im: '', nome: 'Empresa de Teste', aliqSimples: 6.5, endereco: { cMun: '5213806' } },
  tomador: { doc: '45.723.174/0001-10', nome: 'Tomador & Cia <teste>' },
  servico: { descricao: 'Honorários advocatícios\r\nlinha 2 com "aspas" e acentuação: ção', valor: 1234.5, competencia: '2026-12-10', cTribNac: '171401', cLocPrestacao: '5213806' },
  dhEmi: '2026-12-15T10:00:00-03:00',
};

console.log('\n— a DPS do Worker é igual à do protótipo que o governo aceitou');
const sem = { ...dados, servico: { ...dados.servico, descricao: 'Honorários advocatícios — consulta' } };
check(montarDps(sem).xml === montarDpsProto(sem).xml, 'mesmo XML e mesmo Id (45 caracteres: ' + montarDps(sem).id.length + ')');
check(conferir(dados).length === 0 && conferir({ ...dados, nDPS: 0 }).includes('número da DPS'), 'conferência: completo passa; sem número da DPS não');
check(!/\r/.test(montarDps(dados).xml) && montarDps(dados).xml.includes('&amp;') && montarDps(dados).xml.includes('&lt;teste&gt;'), 'CR some e & < > saem escapados');

console.log('\n— abrir o .pfx');
const ab = abrirPfx(pfx, 'senha-falsa');
check(ab.titular.doc === '11222333000181' && ab.titular.nome === 'EMPRESA DE TESTE LTDA' && ab.titular.validoAte === '2027-01-10', 'titular, CNPJ e validade lidos: ' + JSON.stringify(ab.titular));
let msg = ''; try { abrirPfx(pfx, 'errada'); } catch (e) { msg = e.message; } check(/senha/i.test(msg), 'senha errada: "' + msg + '"');
msg = ''; try { abrirPfx(new Uint8Array([1, 2, 3, 4]), 'x'); } catch (e) { msg = e.message; } check(/certificado A1/.test(msg), 'arquivo que não é .pfx: "' + msg + '"');

console.log('\n— assinatura (WebCrypto) conferida pelo xml-crypto');
const { xml } = montarDps(dados);
const assinado = await assinarDps(xml, deB64(ab.pkcs8), ab.cert);
const doc = new DOMParser().parseFromString(assinado, 'text/xml');
const sigs = doc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature');
check(sigs.length === 1, 'uma assinatura, irmã do infDPS dentro da DPS');
const v = new SignedXml({ publicCert: certPem }); v.loadSignature(sigs[0]);
check(v.checkSignature(assinado) === true, 'xml-crypto confirma a assinatura (digest e RSA-SHA256)');
const adulterado = assinado.replace('<vServ>1234.50</vServ>', '<vServ>9999.50</vServ>');
const v2 = new SignedXml({ publicCert: certPem }); v2.loadSignature(new DOMParser().parseFromString(adulterado, 'text/xml').getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0]);
let rejeitou = false; try { rejeitou = v2.checkSignature(adulterado) === false; } catch (e) { rejeitou = true; } check(rejeitou, 'mudar o valor depois de assinar invalida a assinatura');
const acento = montarDps({ ...dados, servico: { ...dados.servico, descricao: 'Ação & “aspas” <tag> ção' } }).xml;
const ass2 = await assinarDps(acento, deB64(ab.pkcs8), ab.cert);
const v3 = new SignedXml({ publicCert: certPem }); v3.loadSignature(new DOMParser().parseFromString(ass2, 'text/xml').getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0]);
check(v3.checkSignature(ass2) === true, 'com acento, aspas curvas, & e < > no texto a assinatura também confere');
// mesma chave e mesmo texto: o RSA PKCS#1 v1.5 é determinístico, então o xml-crypto deve produzir exatamente o mesmo valor de assinatura
const sx = new SignedXml({ privateKey: chavePem, publicCert: certPem, canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315', signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256' });
sx.addReference({ xpath: `//*[@Id='${montarDps(dados).id}']`, transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315'], digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256' });
sx.computeSignature(xml, { location: { reference: `//*[local-name(.)='infDPS']`, action: 'after' } });
const val = (s) => (s.match(/<SignatureValue>([^<]+)<\/SignatureValue>/) || [])[1];
const dig = (s) => (s.match(/<DigestValue>([^<]+)<\/DigestValue>/) || [])[1];
check(dig(sx.getSignedXml()) === dig(assinado), 'o digest é idêntico ao do xml-crypto');
check(val(sx.getSignedXml()) === val(assinado), 'o valor da assinatura é idêntico ao do xml-crypto (mesma forma canônica)');

console.log('\n— cofre cifrado');
const caixa = await cifrar({ pkcs8: ab.pkcs8, cert: ab.cert }, 'segredo-de-teste-longo');
check(!JSON.stringify(caixa).includes(ab.pkcs8.slice(10, 40)) && caixa.v === 1, 'o que vai para o banco não contém a chave');
const aberto = await decifrar(caixa, 'segredo-de-teste-longo');
check(aberto.pkcs8 === ab.pkcs8 && aberto.cert === ab.cert, 'com o segredo certo volta igual');
msg = ''; try { await decifrar(caixa, 'outro-segredo'); } catch (e) { msg = e.message; } check(/NFSE_CHAVE_MESTRA/.test(msg), 'com outro segredo não abre: "' + msg + '"');
const c2 = await cifrar({ a: 1 }, 'x'.repeat(20)), c3 = await cifrar({ a: 1 }, 'x'.repeat(20));
check(c2.ct !== c3.ct && c2.sal !== c3.sal, 'cada cifra usa sal e vetor novos');

console.log('\n— emissão com o governo de mentira');
const nfseXml = '<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe><nNFSe>42</nNFSe><xLocEmi>Morrinhos</xLocEmi></infNFSe></NFSe>';
const respOk = async () => JSON.stringify({ tipoAmbiente: 2, idDps: 'DPS...', chaveAcesso: 'NFS' + '1'.repeat(50), dataHoraProcessamento: '2026-12-15T10:00:01-03:00', nfseXmlGZipB64: paraB64(await gzip(new TextEncoder().encode(nfseXml))) });
let visto = null;
const falso = (status, corpo) => async (url, init) => { visto = { url, init }; return new Response(typeof corpo === 'function' ? await corpo() : corpo, { status }); };
let r = await emitirNota({ dados, cofre: aberto, enviar: falso(201, respOk), agora: dados.dhEmi });
check(r.ok && r.nNFSe === '42' && r.chave === '1'.repeat(50) && r.nfseXml.includes('Morrinhos'), 'sucesso (201): número 42, chave de 50 números, XML da nota devolvido');
check(visto.url === URLS[2] && visto.init.method === 'POST', 'foi para o ambiente de testes, por POST');
const env = JSON.parse(visto.init.body), enviado = new TextDecoder().decode(await gunzip(deB64(env.dpsXmlGZipB64)));
check(enviado.startsWith('<?xml version="1.0" encoding="UTF-8"?><DPS') && enviado.includes('<Signature') && enviado.includes('Tomador &amp; Cia'), 'o corpo é {dpsXmlGZipB64}: declaração UTF-8, DPS assinada, texto escapado');
r = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: falso(201, respOk), agora: dados.dhEmi });
check(visto.url === URLS[1] && r.ambiente === 1, 'ambiente 1 vai para o endereço de produção');
r = await emitirNota({ dados, cofre: aberto, enviar: falso(400, JSON.stringify({ erro: [{ codigo: 'E0240', descricao: 'O CEP informado não existe.' }] })), agora: dados.dhEmi });
check(!r.ok && r.etapa === 'governo' && r.erros[0].codigo === 'E0240' && /CEP/.test(r.erros[0].descricao), 'recusa (400): devolve código e texto do governo');
r = await emitirNota({ dados, cofre: aberto, enviar: falso(500, '<html>erro</html>'), agora: dados.dhEmi });
check(!r.ok && r.erros[0].descricao.includes('500'), 'resposta que não é JSON: mensagem simples com o HTTP');
r = await emitirNota({ dados, cofre: aberto, enviar: async () => { throw new Error('rede caiu'); }, agora: dados.dhEmi });
check(!r.ok && r.etapa === 'rede' && /rede caiu/.test(r.erros[0].descricao), 'rede fora: erro claro');
r = await emitirNota({ dados: { ...dados, tomador: { doc: '123', nome: '' } }, cofre: aberto, enviar: falso(201, respOk), agora: dados.dhEmi });
check(!r.ok && r.etapa === 'conferir' && /tomador/.test(r.erros[0].descricao), 'dados incompletos nem chegam ao governo');
check(erosDoGoverno(JSON.stringify({ errors: { a: [{ Codigo: 'E1', Descricao: 'x' }] } }))[0].codigo === 'E1', 'achei o erro mesmo em formato aninhado');

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
