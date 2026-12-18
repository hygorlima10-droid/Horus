// Lê um certificado A1 (arquivo .pfx/.p12) SEM gravar nada em disco. Funciona no Windows sem instalar o openssl (usa node-forge).
// A senha vem de variável de ambiente ou é digitada no terminal (veja enviar.mjs); nunca fica em arquivo.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import forge from 'node-forge';

const OID = forge.pki.oids;

function lerComForge(caminho, senha) {
  const der = forge.util.createBuffer(readFileSync(caminho).toString('binary'));
  const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), senha);
  const pegar = (tipo) => p12.getBags({ bagType: tipo })[tipo] || [];
  const chaves = [...pegar(OID.pkcs8ShroudedKeyBag), ...pegar(OID.keyBag)].map((b) => b.key).filter(Boolean);
  const certs = pegar(OID.certBag).map((b) => b.cert).filter(Boolean);
  if (!chaves.length || !certs.length) throw new Error('O .pfx não tem chave privada e certificado.');
  const chave = chaves[0], n = chave.n && chave.n.toString(16);
  const dono = certs.find((c) => c.publicKey && c.publicKey.n && c.publicKey.n.toString(16) === n) || certs[0];
  return { chave: forge.pki.privateKeyToPem(chave), cert: forge.pki.certificateToPem(dono), cadeia: certs.filter((c) => c !== dono).map((c) => forge.pki.certificateToPem(c)) };
}

function lerComOpenssl(caminho, senha) {   // plano B, se o forge não entender o arquivo (algoritmos muito novos)
  const env = { ...process.env, NFSE_PFX_SENHA: senha };
  let saida;
  for (const extra of [[], ['-legacy']]) {
    try { saida = execFileSync('openssl', ['pkcs12', '-in', caminho, '-nodes', '-passin', 'env:NFSE_PFX_SENHA', ...extra], { env, stdio: ['ignore', 'pipe', 'pipe'] }).toString(); break; }
    catch (e) { if (extra.length) throw e; }
  }
  const chave = (saida.match(/-----BEGIN (?:RSA |ENCRYPTED )?PRIVATE KEY-----[\s\S]+?-----END (?:RSA |ENCRYPTED )?PRIVATE KEY-----/) || [])[0];
  const certs = saida.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || [];
  if (!chave || !certs.length) throw new Error('O .pfx não tem chave privada e certificado.');
  return { chave, cert: certs[0], cadeia: certs.slice(1) };
}

export function lerPfx(caminho, senha) {
  if (!caminho) throw new Error('Informe o caminho do arquivo .pfx.');
  if (!senha) throw new Error('Informe a senha do certificado.');
  try { return lerComForge(caminho, senha); }
  catch (e1) {
    if (/Invalid password|MAC|PKCS#12/i.test(e1.message) && !/não tem chave/.test(e1.message)) {
      try { return lerComOpenssl(caminho, senha); } catch (e2) { /* cai na mensagem abaixo */ }
      throw new Error('Não consegui abrir o .pfx (senha errada ou arquivo inválido).');
    }
    try { return lerComOpenssl(caminho, senha); } catch (e2) { throw new Error(e1.message.startsWith('O .pfx') ? e1.message : 'Não consegui abrir o .pfx (senha errada ou arquivo inválido).'); }
  }
}

/* nome e CNPJ/CPF do titular, para conferir se o certificado é do prestador antes de enviar */
export function titular(certPem) {
  const c = forge.pki.certificateFromPem(certPem);
  const cn = (c.subject.getField('CN') || {}).value || '';
  const doc = (cn.match(/:(\d{11,14})/) || [])[1] || '';   // certificados ICP-Brasil trazem "NOME:CNPJ" (ou CPF) no CN
  return { cn: cn.trim(), nome: cn.replace(/:\d{11,14}$/, '').trim(), doc, validoAte: c.validity.notAfter.toISOString().slice(0, 10) };
}
