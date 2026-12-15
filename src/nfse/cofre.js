/* Cofre do certificado A1 (só o proprietário). O arquivo .pfx chega pelo HTTPS junto com a senha; o Worker abre, guarda SÓ a chave privada (PKCS#8) e o certificado,
   CIFRADOS com AES-GCM (chave derivada por PBKDF2 do segredo NFSE_CHAVE_MESTRA, que fica no painel da Cloudflare e não no banco).
   A senha do .pfx NÃO é guardada. Quem copiar só o banco de dados não consegue usar o certificado sem o segredo.
   Fica na coleção reservada `_nfse` (fora do backup e fora de /api/db). */
import forge from 'node-forge';
import { paraB64, deB64 } from './xmldsig.js';

const enc = new TextEncoder(), dec = new TextDecoder();
const OID = forge.pki.oids;
const ITER = 100000;   // limite do WebCrypto no Workers

async function derivar(segredo, sal) {
  const base = await crypto.subtle.importKey('raw', enc.encode(segredo), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function cifrar(obj, segredo) {
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derivar(segredo, sal), enc.encode(JSON.stringify(obj))));
  return { v: 1, sal: paraB64(sal), iv: paraB64(iv), ct: paraB64(ct) };
}
export async function decifrar(caixa, segredo) {
  if (!caixa || caixa.v !== 1) throw new Error('Cofre em formato desconhecido.');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(caixa.iv) }, await derivar(segredo, deB64(caixa.sal)), deB64(caixa.ct));
    return JSON.parse(dec.decode(pt));
  } catch (e) { throw new Error('Não consegui abrir o cofre: o segredo NFSE_CHAVE_MESTRA mudou ou o cofre está danificado.'); }
}

/* nome, CNPJ/CPF e validade do titular (certificados ICP-Brasil trazem "NOME:CNPJ" ou "NOME:CPF" no CN) */
export function titularDe(cert) {
  const cn = ((cert.subject.getField('CN') || {}).value || '').trim();
  const doc = (cn.match(/:(\d{11,14})\s*$/) || [])[1] || '';
  return { nome: cn.replace(/:\d{11,14}\s*$/, '').trim(), doc, validoDe: cert.validity.notBefore.toISOString().slice(0, 10), validoAte: cert.validity.notAfter.toISOString().slice(0, 10) };
}

/* abre o .pfx (bytes) com a senha; devolve a chave em PKCS#8 (DER, base64) e o certificado (DER, base64) */
export function abrirPfx(bytes, senha) {
  if (!bytes || !bytes.length) throw new Error('Arquivo do certificado vazio.');
  if (!senha) throw new Error('Digite a senha do certificado.');
  let p12;
  try { p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.createBuffer(String.fromCharCode.apply(null, Array.from(bytes)))), senha); }
  catch (e) { throw new Error(/MAC|password|Invalid/i.test(String(e.message)) ? 'Senha do certificado errada.' : 'Não consegui abrir o arquivo: precisa ser um certificado A1 (.pfx ou .p12).'); }
  const pegar = (t) => p12.getBags({ bagType: t })[t] || [];
  const chaves = [...pegar(OID.pkcs8ShroudedKeyBag), ...pegar(OID.keyBag)].map((b) => b.key).filter(Boolean);
  const certs = pegar(OID.certBag).map((b) => b.cert).filter(Boolean);
  if (!chaves.length || !certs.length) throw new Error('O arquivo não tem chave privada e certificado (certificado A3 não serve aqui).');
  const chave = chaves[0], n = chave.n && chave.n.toString(16);
  const dono = certs.find((c) => c.publicKey && c.publicKey.n && c.publicKey.n.toString(16) === n) || certs[0];
  const pkcs8 = forge.asn1.toDer(forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(chave))).getBytes();
  const der = forge.asn1.toDer(forge.pki.certificateToAsn1(dono)).getBytes();
  const u8 = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  return { pkcs8: paraB64(u8(pkcs8)), cert: paraB64(u8(der)), titular: titularDe(dono) };
}
