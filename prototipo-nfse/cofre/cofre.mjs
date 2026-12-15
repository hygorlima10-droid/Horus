// Envia o certificado A1 (.pfx) ao COFRE DA CLOUDFLARE (certificados mTLS), para o Horus apresentar o certificado ao governo.
// Roda no seu computador: o arquivo e a senha NAO passam pelo chat. Os arquivos temporarios (.pem) sao apagados no fim.
// Uso: node cofre.mjs certificado.pfx
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import { lerPfx, titular } from './certificado.mjs';

const caminho = process.argv[2];
if (!caminho) { console.error('Uso: node cofre.mjs certificado.pfx'); process.exit(2); }
function perguntarOculto(txt) {
  return new Promise((res) => {
    if (!process.stdin.isTTY) { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(txt, (r) => { rl.close(); res(r); }); return; }
    process.stdout.write(txt); let s = '';
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    const fim = (v) => { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.removeListener('data', on); process.stdout.write('\n'); res(v); };
    const on = (c) => { for (const ch of c) { if (ch === '\r' || ch === '\n') return fim(s); if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); } if (ch === '\u007f' || ch === '\b') s = s.slice(0, -1); else s += ch; } };
    process.stdin.on('data', on);
  });
}

const senha = await perguntarOculto('Senha do certificado (nao aparece na tela): ');
let pfx; try { pfx = lerPfx(caminho, senha); } catch (e) { console.error('\n' + e.message); process.exit(1); }
const t = titular(pfx.cert);
console.log('\nCertificado: ' + t.nome + (t.doc ? ' - documento ' + t.doc : '') + ' - vale ate ' + t.validoAte);
if (t.doc.length !== 14) { console.error('Este nao parece o certificado do CNPJ (e-CNPJ). Use o A1 do CNPJ do escritorio.'); process.exit(1); }

const pasta = mkdtempSync(join(tmpdir(), 'horus-cofre-')), fCert = join(pasta, 'cert.pem'), fChave = join(pasta, 'chave.pem');
writeFileSync(fCert, pfx.cert + (pfx.cadeia || []).join(''), { mode: 0o600 }); writeFileSync(fChave, pfx.chave, { mode: 0o600 });
const nome = 'horus-nfse-' + new Date().toISOString().slice(0, 10).replace(/-/g, '');
console.log('\nEnviando ao cofre da Cloudflare. Se pedir login, o navegador vai abrir: entre na conta da Cloudflare e volte aqui.\n');
let saida = '';
const codigo = await new Promise((res) => {
  const p = spawn('npx', ['--yes', 'wrangler', 'mtls-certificate', 'upload', '--cert', fCert, '--key', fChave, '--name', nome], { shell: true, stdio: ['inherit', 'pipe', 'inherit'] });
  p.stdout.on('data', (d) => { process.stdout.write(d); saida += d; });
  p.on('close', res);
});
try { unlinkSync(fCert); unlinkSync(fChave); rmdirSync(pasta); } catch (e) { console.error('Aviso: apague a pasta ' + pasta + ' (arquivos temporarios do certificado).'); }
const id = (saida.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i) || [])[0];
console.log('\n------------------------------------------------------------');
if (codigo === 0 && id) console.log(' Pronto! O CODIGO do certificado no cofre e:\n\n    ' + id + '\n\n Me mande so este codigo (nao e segredo). NAO mande o .pfx nem a senha.');
else console.log(' Nao consegui enviar (codigo ' + codigo + '). Tire uma foto desta tela e me mande.');
console.log('------------------------------------------------------------');
process.exit(codigo === 0 && id ? 0 : 1);
