/* Certificado A1 (só o proprietário). O arquivo .pfx é guardado como veio: ele já é protegido pela PRÓPRIA senha (PKCS#12), que NUNCA é guardada.
   A cada nota o dono digita a senha; o Worker abre o arquivo na memória, assina e conversa com o governo, e esquece a chave.
   Quem copiar só o banco de dados não consegue usar o certificado sem a senha. Fica na coleção reservada `_nfse` (fora do backup e fora de /api/db). */
import forge from 'node-forge';
import { paraB64 } from './xmldsig.js';

const OID = forge.pki.oids;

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
