/* Assinatura XMLDSig da DPS dentro do Worker (WebCrypto, sem bibliotecas de XML).
   Mesmo perfil que o protótipo (prototipo-nfse/assinar.mjs) usou e o governo aceitou: C14N 1.0, enveloped-signature, RSA-SHA256, digest SHA-256,
   <Signature> logo depois do <infDPS>, certificado em X509Data. Como o XML é montado por src/nfse/dps.js (sem espaços entre as marcas, atributo único Id),
   a forma canônica do <infDPS> é só o texto dele com o xmlns do pai acrescentado: dispensa um canonicalizador geral.
   O teste test/nfse-emissao.test.mjs confere o resultado com a biblioteca xml-crypto (que o protótipo usa). */
import { NS } from './dps.js';

const DSIG = 'http://www.w3.org/2000/09/xmldsig#';
const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';
const ENV = DSIG + 'enveloped-signature';
const RSA_SHA256 = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256';
const SHA256 = 'http://www.w3.org/2001/04/xmlenc#sha256';

const enc = new TextEncoder();
export const paraB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
export const deB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const sha256b64 = async (txt) => paraB64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(txt))));

/* assina o elemento `tag` (com atributo Id) de um XML montado sem espaços entre as marcas: serve à DPS (infDPS) e ao pedido de evento (infPedReg).
   pkcs8Der: chave privada RSA em PKCS#8 (DER); certB64: certificado do titular em DER/base64 (sem cabeçalho) */
async function assinarElemento(xml, tag, pkcs8Der, certB64) {
  const m = xml.match(new RegExp('<' + tag + ' Id="([^"]+)">[\\s\\S]*</' + tag + '>'));
  if (!m || (xml.match(new RegExp('<' + tag + '[\\s>]', 'g')) || []).length !== 1) throw new Error('XML sem um único ' + tag + ' com Id');
  const id = m[1];
  const canonInf = m[0].replace('<' + tag + ' Id=', '<' + tag + ' xmlns="' + NS + '" Id=');   // C14N: o xmlns herdado do pai aparece no elemento assinado
  const digest = await sha256b64(canonInf);
  const infoComum = '<CanonicalizationMethod Algorithm="' + C14N + '"></CanonicalizationMethod><SignatureMethod Algorithm="' + RSA_SHA256 + '"></SignatureMethod>' +
    '<Reference URI="#' + id + '"><Transforms><Transform Algorithm="' + ENV + '"></Transform><Transform Algorithm="' + C14N + '"></Transform></Transforms>' +
    '<DigestMethod Algorithm="' + SHA256 + '"></DigestMethod><DigestValue>' + digest + '</DigestValue></Reference>';
  const canonInfo = '<SignedInfo xmlns="' + DSIG + '">' + infoComum + '</SignedInfo>';   // forma canônica: marcas vazias abertas e fechadas
  const chave = await crypto.subtle.importKey('pkcs8', pkcs8Der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = paraB64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, enc.encode(canonInfo))));
  const assinatura = '<Signature xmlns="' + DSIG + '"><SignedInfo>' + infoComum + '</SignedInfo><SignatureValue>' + sig + '</SignatureValue>' +
    '<KeyInfo><X509Data><X509Certificate>' + certB64 + '</X509Certificate></X509Data></KeyInfo></Signature>';
  return xml.replace('</' + tag + '>', '</' + tag + '>' + assinatura);
}
export const assinarDps = (xml, pkcs8Der, certB64) => assinarElemento(xml, 'infDPS', pkcs8Der, certB64);
export const assinarEvento = (xml, pkcs8Der, certB64) => assinarElemento(xml, 'infPedReg', pkcs8Der, certB64);
