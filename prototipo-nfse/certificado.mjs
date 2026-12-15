// Lê um certificado A1 (arquivo .pfx/.p12) SEM gravar nada em disco: a senha vem de variável de ambiente e o openssl devolve o PEM na memória.
import { execFileSync } from 'node:child_process';

export function lerPfx(caminho, senha) {
  if (!caminho) throw new Error('Informe o caminho do arquivo .pfx em NFSE_PFX.');
  if (!senha) throw new Error('Informe a senha do .pfx na variável NFSE_PFX_SENHA (nunca no chat nem em arquivo do projeto).');
  const env = { ...process.env, NFSE_PFX_SENHA: senha };
  let saida;
  for (const extra of [[], ['-legacy']]) {    // certificados antigos precisam do modo "legacy" do openssl 3
    try { saida = execFileSync('openssl', ['pkcs12', '-in', caminho, '-nodes', '-passin', 'env:NFSE_PFX_SENHA', ...extra], { env, stdio: ['ignore', 'pipe', 'pipe'] }).toString(); break; }
    catch (e) { if (extra.length) throw new Error('Não consegui abrir o .pfx (senha errada ou arquivo inválido).'); }
  }
  const chave = (saida.match(/-----BEGIN (?:RSA |ENCRYPTED )?PRIVATE KEY-----[\s\S]+?-----END (?:RSA |ENCRYPTED )?PRIVATE KEY-----/) || [])[0];
  const certs = saida.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || [];
  if (!chave || !certs.length) throw new Error('O .pfx não tem chave privada e certificado.');
  return { chave, cert: certs[0], cadeia: certs.slice(1) };
}

/* nome e CNPJ/CPF do titular, para conferir se o certificado é do prestador antes de enviar */
export function titular(certPem) {
  const t = execFileSync('openssl', ['x509', '-noout', '-subject', '-enddate'], { input: certPem }).toString();
  const cn = (t.match(/CN\s*=\s*([^\n,/]+)/) || [])[1] || '';
  const doc = (cn.match(/:(\d{11,14})/) || [])[1] || '';   // certificados ICP-Brasil trazem "NOME:CNPJ" no CN
  const fim = (t.match(/notAfter=(.+)/) || [])[1] || '';
  return { cn: cn.trim(), doc, validoAte: fim.trim() };
}
