// Notas fiscais, Fase 3 — emissão pelo Worker (src/nfse/*): DPS igual à do protótipo, assinatura conferida pela biblioteca xml-crypto, abertura do .pfx,
// resposta do governo (201 e erro). Tudo com certificado e CNPJ FALSOS gerados aqui. Sem servidor:  node test/rodar.mjs nfse-emissao
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { DOMParser } from '@xmldom/xmldom';
import { montarDps as montarDpsProto } from '../prototipo-nfse/dps.mjs';
import { montarDps, conferir } from '../src/nfse/dps.js';
import { assinarDps, assinarEvento, paraB64, deB64 } from '../src/nfse/xmldsig.js';
import { montarEvento, conferirCancelamento, cancelarNota } from '../src/nfse/evento.js';
import { abrirPfx } from '../src/nfse/cofre.js';
import { danfsePdf, lerNfse, urlConsulta } from '../src/nfse/danfse.js';
import { emitirNota, erosDoGoverno, gzip, gunzip, URLS, URLS_ALT } from '../src/nfse/emitir.js';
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

console.log('\n— senha');
let msgS = ''; try { abrirPfx(pfx, 'errada'); } catch (e) { msgS = e.message; }
check(/Senha do certificado errada/.test(msgS), 'senha errada não abre o arquivo: "' + msgS + '"');
msgS = ''; try { abrirPfx(pfx, ''); } catch (e) { msgS = e.message; }
check(/Digite a senha/.test(msgS), 'sem senha pede a senha');
const aberto = abrirPfx(pfx, 'senha-falsa');
check(aberto.pkcs8 === ab.pkcs8 && aberto.cert === ab.cert, 'a senha certa abre de novo, sempre igual (nada fica guardado)');

console.log('\n— emissão com o governo de mentira');
const nfseXml = '<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe><nNFSe>42</nNFSe><xLocEmi>Morrinhos</xLocEmi></infNFSe></NFSe>';
const respOk = async () => JSON.stringify({ tipoAmbiente: 2, idDps: 'DPS...', chaveAcesso: 'NFS' + '1'.repeat(50), dataHoraProcessamento: '2026-12-15T10:00:01-03:00', nfseXmlGZipB64: paraB64(await gzip(new TextEncoder().encode(nfseXml))) });
let visto = null;
const falso = (status, corpo) => async (url, init) => { visto = { url, init }; return new Response(typeof corpo === 'function' ? await corpo() : corpo, { status }); };
let r = await emitirNota({ dados, cofre: aberto, enviar: falso(201, respOk), agora: dados.dhEmi, pausaMs: 0 });
check(r.ok && r.nNFSe === '42' && r.chave === '1'.repeat(50) && r.nfseXml.includes('Morrinhos'), 'sucesso (201): número 42, chave de 50 números, XML da nota devolvido');
{ const chL = '521380622' + '11222333000181' + '0000000000001261200001' + 'U07S' + '1';   // chave de 50 caracteres COM letras: não pode perder as letras (17/12, nota nº 1)
  const rl = await emitirNota({ dados, cofre: aberto, enviar: falso(201, JSON.stringify({ chaveAcesso: 'NFS' + chL, nfseXmlGZipB64: paraB64(await gzip(new TextEncoder().encode(nfseXml))) })), agora: dados.dhEmi });
  check(rl.ok && rl.chave === chL && rl.chave.length === 50, 'a chave com letras vem inteira (50 caracteres), sem o NFS e sem jogar fora as letras'); }
check(visto.url === URLS[2] && visto.init.method === 'POST', 'foi para o ambiente de testes, por POST');
const env = JSON.parse(visto.init.body), enviado = new TextDecoder().decode(await gunzip(deB64(env.dpsXmlGZipB64)));
check(enviado.startsWith('<?xml version="1.0" encoding="UTF-8"?><DPS') && enviado.includes('<Signature') && enviado.includes('Tomador &amp; Cia'), 'o corpo é {dpsXmlGZipB64}: declaração UTF-8, DPS assinada, texto escapado');
r = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: falso(201, respOk), agora: dados.dhEmi, pausaMs: 0 });
check(visto.url === URLS[1] && r.ambiente === 1, 'ambiente 1 vai para o endereço de produção');
{ // 08/12/2026: produção tem dois endereços (antigo = leiaute 1.01, novo /v2 = 1.02); o preferido falhou por endereço/versão → tenta o outro, e o texto do governo mostra o complemento
  const vistas = [];
  const seq = (...resp) => async (url) => { vistas.push(url); const [st, c] = resp.shift(); if (st === 0) throw new Error(c); return new Response(typeof c === 'function' ? await c() : c, { status: st }); };
  const errVersao = JSON.stringify({ erros: [{ Codigo: 'E1235', Descricao: 'Falha no esquema XML do DF-e.', Complemento: "The 'versao' attribute is invalid - The value '1.02' is invalid" }] });
  check(URLS[1].includes('/v2/') && URLS_ALT[1].includes('/SefinNacional/'), 'produção prefere o endereço novo (/v2); o antigo fica de reserva');
  let rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([404, 'nao achei'], [201, respOk]), agora: dados.dhEmi, pausaMs: 0 });
  check(rv.ok && vistas.length === 2 && vistas[0] === URLS[1] && vistas[1] === URLS_ALT[1], 'endereço preferido 404 → tenta o outro e emite');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([400, errVersao], [201, respOk]), agora: dados.dhEmi, pausaMs: 0 });
  check(rv.ok && vistas.length === 2, 'erro de versão (E1235 versao) → tenta o outro endereço');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([400, errVersao], [400, errVersao]), agora: dados.dhEmi, pausaMs: 0 });
  check(!rv.ok && vistas.length === 2 && /E1235/.test(rv.erros[0].codigo) && /'versao' attribute is invalid/.test(rv.erros[0].descricao), 'se os dois recusam, mostra o erro com o complemento do governo (não só "falha no esquema")');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([400, JSON.stringify({ erro: [{ codigo: 'E0240', descricao: 'O CEP informado não existe.' }] })]), agora: dados.dhEmi, pausaMs: 0 });
  check(!rv.ok && vistas.length === 1, 'outro erro (CEP, tomador…) não tenta o segundo endereço');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([0, 'Stream was cancelled. [passos: ClientHello enviado]'], [201, respOk]), agora: dados.dhEmi, pausaMs: 0 });
  check(rv.ok && vistas.length === 2, 'conexão caiu antes de enviar a nota (Stream was cancelled) → tenta o outro endereço e emite');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([0, 'Stream was cancelled. [passos: ClientHello enviado]'], [0, 'Stream was cancelled. [passos: ClientHello enviado]'], [0, 'Stream was cancelled. [passos: ClientHello enviado]'], [201, respOk]), agora: dados.dhEmi, pausaMs: 0 });
  check(rv.ok && vistas.length === 4, 'o governo derruba 3 conexões seguidas e atende na 4ª: o Horus insiste sozinho (rodadas) e emite');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: async (u) => { vistas.push(u); throw new Error('Stream was cancelled. [passos: ClientHello enviado]'); }, agora: dados.dhEmi, pausaMs: 0 });
  check(!rv.ok && rv.etapa === 'rede' && vistas.length === 6 && /\(3x\)/.test(rv.erros[0].descricao), 'sempre caindo: desiste depois de 3 rodadas e diz quantas vezes cada endereço falhou');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([0, 'Stream was cancelled. [passos: ClientHello enviado]'], [0, 'O governo demorou demais para responder.']), agora: dados.dhEmi, pausaMs: 0 });
  check(!rv.ok && rv.etapa === 'rede' && vistas.length === 2 && /endereço novo \(\/v2\)/.test(rv.erros[0].descricao) && /endereço antigo/.test(rv.erros[0].descricao) && /Stream was cancelled/.test(rv.erros[0].descricao), 'os dois endereços caíram: o erro diz qual endereço falhou e por quê');
  vistas.length = 0; rv = await emitirNota({ dados: { ...dados, ambiente: 1 }, cofre: aberto, enviar: seq([0, 'demorou [passos: enviando a requisição (4357 bytes)]'], [201, respOk]), agora: dados.dhEmi, pausaMs: 0 });
  check(!rv.ok && vistas.length === 1, 'caiu DEPOIS de enviar a nota: não repete (evita nota em duplicidade)');
}
r = await emitirNota({ dados, cofre: aberto, enviar: falso(400, JSON.stringify({ erro: [{ codigo: 'E0240', descricao: 'O CEP informado não existe.' }] })), agora: dados.dhEmi, pausaMs: 0 });
check(!r.ok && r.etapa === 'governo' && r.erros[0].codigo === 'E0240' && /CEP/.test(r.erros[0].descricao), 'recusa (400): devolve código e texto do governo');
{ /* E0008 (18/12): a hora de emissão não pode passar da hora do processamento no governo, cujo relógio anda atrás do nosso */
  const horas = []; const lerHora = async (init) => { const x = new TextDecoder().decode(await gunzip(deB64(JSON.parse(init.body).dpsXmlGZipB64))); horas.push(Date.parse((/<dhEmi>([^<]+)<\/dhEmi>/.exec(x) || [])[1])); };
  const e0008 = JSON.stringify({ erros: [{ Codigo: 'E0008', Descricao: 'A data e hora de emissão da DPS deve ser anterior ou igual à data do seu processamento (dhProc) pelo Sistema Nacional NFS-e.' }] });
  let chamadas = 0;
  const governoAtrasado = async (url, init) => { await lerHora(init); chamadas++; return chamadas === 1 ? new Response(e0008, { status: 400 }) : new Response(await respOk(), { status: 201 }); };
  const t0 = Date.now();
  const rE = await emitirNota({ dados, cofre: aberto, enviar: governoAtrasado, pausaMs: 0 });
  check(rE.ok && chamadas === 2, 'E0008: refaz a DPS com folga maior e reenvia uma vez (virou nota)');
  const folga1 = (t0 - horas[0]) / 1000, folga2 = (t0 - horas[1]) / 1000;
  check(folga1 >= 80 && folga1 <= 100, '1ª hora de emissão tem ~90 s de folga para trás (' + folga1.toFixed(0) + ' s)');
  check(folga2 >= 350 && folga2 <= 372 || new Date(horas[1]).getUTCHours() === 3, '2ª tem ~6 min de folga (ou para na meia-noite de Brasília) (' + folga2.toFixed(0) + ' s)');
  chamadas = 0; horas.length = 0;
  const sempre = async (url, init) => { await lerHora(init); chamadas++; return new Response(e0008, { status: 400 }); };
  const rF = await emitirNota({ dados, cofre: aberto, enviar: sempre, pausaMs: 0 });
  check(!rF.ok && chamadas === 2 && rF.erros[0].codigo === 'E0008', 'E0008 de novo na 2ª: para (só 2 envios) e mostra o erro do governo');
}
r = await emitirNota({ dados, cofre: aberto, enviar: falso(500, '<html>erro</html>'), agora: dados.dhEmi, pausaMs: 0 });
check(!r.ok && r.erros[0].descricao.includes('500'), 'resposta que não é JSON: mensagem simples com o HTTP');
r = await emitirNota({ dados, cofre: aberto, enviar: async () => { throw new Error('rede caiu'); }, agora: dados.dhEmi, pausaMs: 0 });
check(!r.ok && r.etapa === 'rede' && /rede caiu/.test(r.erros[0].descricao), 'rede fora: erro claro');
r = await emitirNota({ dados: { ...dados, tomador: { doc: '123', nome: '' } }, cofre: aberto, enviar: falso(201, respOk), agora: dados.dhEmi, pausaMs: 0 });
check(!r.ok && r.etapa === 'conferir' && /tomador/.test(r.erros[0].descricao), 'dados incompletos nem chegam ao governo');
check(erosDoGoverno(JSON.stringify({ errors: { a: [{ Codigo: 'E1', Descricao: 'x' }] } }))[0].codigo === 'E1', 'achei o erro mesmo em formato aninhado');

console.log('\n— cancelamento (evento e101101) e substituição (Fase 5)');
const ch50 = '521380612' + '11222333000181' + '1'.repeat(22) + '0001' + '7';   // 9 + 14 + 22 + 4 + 1 = 50
check(ch50.length === 50, 'chave de teste com 50 caracteres');
const ev0 = montarEvento({ ambiente: 2, cnpj: '11.222.333/0001-81', chave: ch50, cMotivo: 1, xMotivo: 'Valor digitado errado na emissão.', dhEvento: '2026-12-16T10:00:00-03:00' });
check(ev0.id === 'PRE' + ch50 + '101101' && ev0.id.length === 59, 'Id do pedido = PRE + chave (50) + 101101 (59 caracteres, como o XSD exige)');
check(ev0.xml === '<pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infPedReg Id="' + ev0.id + '"><tpAmb>2</tpAmb><verAplic>Horus-1</verAplic><dhEvento>2026-12-16T10:00:00-03:00</dhEvento><CNPJAutor>11222333000181</CNPJAutor><chNFSe>' + ch50 + '</chNFSe><e101101><xDesc>Cancelamento de NFS-e</xDesc><cMotivo>1</cMotivo><xMotivo>Valor digitado errado na emissão.</xMotivo></e101101></infPedReg></pedRegEvento>', 'o XML do pedido segue a ordem do XSD oficial (tpAmb, verAplic, dhEvento, CNPJAutor, chNFSe, e101101)');
const evAss = await assinarEvento(ev0.xml, deB64(ab.pkcs8), ab.cert);
const sigE = new DOMParser().parseFromString(evAss, 'text/xml').getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature');
const vE = new SignedXml({ publicCert: certPem }); vE.loadSignature(sigE[0]);
check(sigE.length === 1 && vE.checkSignature(evAss) === true && /<\/infPedReg><Signature/.test(evAss), 'a assinatura do pedido confere no xml-crypto e fica logo depois do infPedReg');
const evAcento = await assinarEvento(montarEvento({ ambiente: 1, cnpj: '11222333000181', chave: ch50, cMotivo: 9, xMotivo: 'Ação “errada” & <teste> de acentuação', dhEvento: '2026-12-16T10:00:00-03:00' }).xml, deB64(ab.pkcs8), ab.cert);
const vA = new SignedXml({ publicCert: certPem }); vA.loadSignature(new DOMParser().parseFromString(evAcento, 'text/xml').getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0]);
check(vA.checkSignature(evAcento) === true && evAcento.includes('&amp;') && evAcento.includes('&lt;teste&gt;'), 'com acento, aspas curvas, & e < > no motivo a assinatura também confere');
check(conferirCancelamento({ chave: ch50, cnpj: '11222333000181', cMotivo: 2, xMotivo: 'x'.repeat(15) }).length === 0 &&
  conferirCancelamento({ chave: 'curta', cnpj: '1', cMotivo: 7, xMotivo: 'curto' }).length === 4 && conferirCancelamento({ chave: ch50, cnpj: '11222333000181', cMotivo: 2, xMotivo: 'x'.repeat(256) }).length === 1, 'conferência: motivo 1/2/9, explicação de 15 a 255 letras, chave de 50, CNPJ de 14');
let vistoEv = null;
const falsoEv = (status, corpo) => async (url, init) => { vistoEv = { url, init }; return new Response(corpo, { status }); };
let rc = await cancelarNota({ dados: { ambiente: 2, cnpj: '11222333000181', chave: ch50, cMotivo: 1, xMotivo: 'Valor digitado errado na emissão.' }, cofre: aberto, enviar: falsoEv(200, JSON.stringify({ tipoAmbiente: 2, dataHoraProcessamento: '2026-12-16T10:00:01-03:00', eventoXmlGZipB64: paraB64(await gzip(new TextEncoder().encode('<evento/>'))) })), agora: '2026-12-16T10:00:00-03:00' });
const corpoEv = JSON.parse(vistoEv.init.body);
check(rc.ok && vistoEv.url === URLS[2] + '/' + ch50 + '/eventos' && vistoEv.init.method === 'POST' && Object.keys(corpoEv).join() === 'pedidoRegistroEventoXmlGZipB64', 'foi para <endereço do ambiente>/<chave>/eventos, por POST, com o pedido compactado');
check(new TextDecoder().decode(await gunzip(deB64(corpoEv.pedidoRegistroEventoXmlGZipB64))).includes('<Signature') && rc.eventoXml === '<evento/>', 'o pedido enviado está assinado e o XML do evento devolvido foi lido');
rc = await cancelarNota({ dados: { ambiente: 1, cnpj: '11222333000181', chave: ch50, cMotivo: 9, xMotivo: 'Cancelamento a pedido do cliente.' }, cofre: aberto, enviar: falsoEv(200, '{}') });
check(rc.ok && vistoEv.url === URLS[1] + '/' + ch50 + '/eventos', 'ambiente 1 vai para o endereço de produção');
rc = await cancelarNota({ dados: { ambiente: 2, cnpj: '11222333000181', chave: ch50, cMotivo: 1, xMotivo: 'Valor digitado errado na emissão.' }, cofre: aberto, enviar: falsoEv(400, JSON.stringify({ erro: [{ codigo: 'E0822', descricao: 'Prazo vencido.' }] })) });
check(!rc.ok && rc.etapa === 'governo' && rc.erros[0].codigo === 'E0822', 'recusa do governo (prazo): o código e o texto voltam');
rc = await cancelarNota({ dados: { ambiente: 2, cnpj: '11222333000181', chave: ch50, cMotivo: 1, xMotivo: 'Valor digitado errado na emissão.' }, cofre: aberto, enviar: async () => { throw new Error('rede caiu'); } });
check(!rc.ok && rc.etapa === 'rede', 'rede fora: erro claro');
rc = await cancelarNota({ dados: { ambiente: 2, cnpj: '11222333000181', chave: ch50, cMotivo: 1, xMotivo: 'curto' }, cofre: aberto, enviar: falsoEv(200, '{}') });
check(!rc.ok && rc.etapa === 'conferir', 'explicação curta nem chega ao governo');
const dSub = { ...dados, substituicao: { chave: ch50, cMotivo: '99', xMotivo: 'Troca do tomador a pedido do cliente.' } };
check(montarDps(dSub).xml.includes('<cLocEmi>5213806</cLocEmi><subst><chSubstda>' + ch50 + '</chSubstda><cMotivo>99</cMotivo><xMotivo>Troca do tomador a pedido do cliente.</xMotivo></subst><prest>') && !montarDps(dados).xml.includes('<subst>'), 'DPS de substituição leva <subst> entre cLocEmi e prest (ordem do XSD); a normal não leva');
check(conferir(dSub).length === 0 && conferir({ ...dSub, substituicao: { chave: '12', cMotivo: '77', xMotivo: 'curta' } }).length === 3, 'conferência da substituição: chave, motivo e explicação');
const vS = new SignedXml({ publicCert: certPem }), assS = await assinarDps(montarDps(dSub).xml, deB64(ab.pkcs8), ab.cert); vS.loadSignature(new DOMParser().parseFromString(assS, 'text/xml').getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0]);
check(vS.checkSignature(assS) === true, 'a DPS de substituição também assina e confere');

/* DANFSe (PDF da nota): XML FICTÍCIO no formato do governo; confere leitura dos campos, PDF válido e QR */
const idD = 'NFS' + '5213806' + '2' + '2' + '11222333000181' + '0000000000001' + '2612' + '00001U07S1';   // 50 números (chave fictícia)
const xmlD = '<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infNFSe Id="' + idD + '"><xLocEmi>Morrinhos</xLocEmi><xLocPrestacao>Morrinhos</xLocPrestacao><nNFSe>1</nNFSe><xLocIncid>Morrinhos</xLocIncid><xTribNac>Serviços advocatícios</xTribNac><ambGer>2</ambGer><dhProc>2026-12-17T11:31:27-03:00</dhProc>'
  + '<emit><CNPJ>11222333000181</CNPJ><IM>123</IM><xNome>Escritório de Teste Sociedade de Advocacia</xNome><enderNac><xLgr>Rua das Flores</xLgr><nro>10</nro><xBairro>Centro</xBairro><cMun>5213806</cMun><UF>GO</UF><CEP>75650000</CEP></enderNac><fone>6430000000</fone><email>teste@exemplo.com.br</email></emit>'
  + '<valores><vBC>2083.33</vBC><pAliqAplic>5.00</pAliqAplic><vISSQN>104.17</vISSQN><vTotalRet>0.00</vTotalRet><vLiq>2083.33</vLiq></valores>'
  + '<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infDPS Id="DPS1"><tpAmb>2</tpAmb><dhEmi>2026-12-17T11:31:00-03:00</dhEmi><serie>1</serie><nDPS>1</nDPS><dCompet>2026-12-17</dCompet><cLocEmi>5213806</cLocEmi>'
  + '<prest><CNPJ>11222333000181</CNPJ><regTrib><opSimpNac>3</opSimpNac><regApTribSN>1</regApTribSN><regEspTrib>0</regEspTrib></regTrib></prest>'
  + '<toma><CNPJ>45723174000110</CNPJ><xNome>Tomador &amp; Cia (teste)</xNome><end><endNac><cMun>5213806</cMun><CEP>75650000</CEP></endNac><xLgr>Av. Brasil</xLgr><nro>S/N</nro><xBairro>Centro</xBairro></end><email>tomador@exemplo.com</email></toma>'
  + '<serv><locPrest><cLocPrestacao>5213806</cLocPrestacao></locPrest><cServ><cTribNac>171401</cTribNac><xDescServ>Honorários advocatícios - parcela 1 de 3, conforme contrato. ' + 'Texto longo para forçar a quebra de linha da caixa. '.repeat(6) + '</xDescServ></cServ></serv>'
  + '<valores><vServPrest><vServ>2083.33</vServ></vServPrest><trib><tribMun><tribISSQN>1</tribISSQN><tpRetISSQN>1</tpRetISSQN></tribMun><totTrib><pTotTribSN>4.50</pTotTribSN></totTrib></trib></valores></infDPS></DPS></infNFSe></NFSe>';
const campos = lerNfse(xmlD);
check(campos.numero === '1' && campos.chave === idD.slice(3) && campos.chave.length === 50, 'DANFSe: lê número e chave de 50 números');
check(campos.emitente.doc === '11222333000181' && campos.tomador.doc === '45723174000110' && campos.tomador.nome === 'Tomador & Cia (teste)', 'DANFSe: emitente e tomador (e os & do XML) lidos');
check(campos.valores.servico === '2083.33' && campos.valores.iss === '104.17' && campos.valores.aliquota === '5.00' && campos.servico.cTribNac === '171401', 'DANFSe: valores do serviço e do ISS lidos (não confunde com os da DPS)');
const pdfD = danfsePdf(xmlD), txtD = new TextDecoder('latin1').decode(pdfD);
check(txtD.startsWith('%PDF-1.4') && txtD.trimEnd().endsWith('%%EOF') && /\/Count 1 /.test(txtD), 'DANFSe: PDF de 1 página, cabeçalho e fim corretos');
const xrefPos = Number(/startxref\n(\d+)\n/.exec(txtD)[1]);
check(txtD.slice(xrefPos, xrefPos + 4) === 'xref', 'DANFSe: a tabela de endereços do PDF aponta certo');
check(urlConsulta(campos.chave).includes('chave=' + campos.chave), 'DANFSe: o QR leva à consulta pela chave');
check(danfsePdf('<NFSe></NFSe>').length > 500, 'DANFSe: XML vazio não quebra (campos viram "-")');
if (process.env.DANFSE_SAIDA) { (await import('node:fs')).writeFileSync(process.env.DANFSE_SAIDA, pdfD); }

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
