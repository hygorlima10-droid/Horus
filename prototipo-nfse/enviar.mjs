// Monta, assina e (com a sua confirmação) manda UMA DPS ao ambiente de PRODUÇÃO RESTRITA da NFS-e Nacional (testes do governo).
//   node enviar.mjs dados.json            → pergunta a senha do certificado, mostra o que vai enviar e pede confirmação
//   node enviar.mjs dados.json --seco     → gera e assina, não envia (e não precisa de certificado)
// O arquivo do certificado vem de NFSE_PFX (ou do 2º argumento). A senha vem de NFSE_PFX_SENHA ou é digitada (não aparece na tela).
// ATENÇÃO: o endereço e o formato do envelope vêm de fontes secundárias e precisam ser confirmados no Swagger oficial do governo.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import https from 'node:https';
import readline from 'node:readline';
import { montarDps, conferir } from './dps.mjs';
import { assinarDps } from './assinar.mjs';
import { lerPfx, titular } from './certificado.mjs';

const URL_TESTE = process.env.NFSE_URL || 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional/nfse';   // A CONFIRMAR
const args = process.argv.slice(2), flags = args.filter((a) => a.startsWith('--')), pos = args.filter((a) => !a.startsWith('--'));
const [arqDados, arqPfx] = pos;
const seco = flags.includes('--seco');

function perguntar(txt) { return new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(txt, (r) => { rl.close(); res(r); }); }); }
function perguntarOculto(txt) {   // digita sem aparecer na tela
  return new Promise((res) => {
    if (!process.stdin.isTTY) { perguntar(txt).then(res); return; }
    process.stdout.write(txt); let s = '';
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    const fim = (v) => { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.removeListener('data', on); process.stdout.write('\n'); res(v); };
    const on = (c) => { for (const ch of c) { if (ch === '\r' || ch === '\n') return fim(s); if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); } if (ch === '\u007f' || ch === '\b') s = s.slice(0, -1); else s += ch; } };
    process.stdin.on('data', on);
  });
}
function saida(texto) { mkdirSync('saida', { recursive: true }); return texto; }

if (!arqDados) { console.error('Uso: node enviar.mjs dados.json [certificado.pfx] [--seco]'); process.exit(2); }
const dados = JSON.parse(readFileSync(arqDados, 'utf8'));
dados.ambiente = 2;   // este protótipo só fala com o ambiente de testes
if (!dados.nDPS || /auto/i.test(String(dados.nDPS))) dados.nDPS = String(Math.floor(Date.now() / 1000));   // número novo a cada teste (o governo recusa DPS repetida)

let pfx = null, tit = null;
if (!seco) {
  const caminho = arqPfx || process.env.NFSE_PFX;
  if (!caminho) { console.error('Informe o arquivo do certificado (.pfx).'); process.exit(1); }
  const senha = process.env.NFSE_PFX_SENHA || await perguntarOculto('Senha do certificado (não aparece na tela): ');
  try { pfx = lerPfx(caminho, senha); } catch (e) { console.error(e.message); process.exit(1); }
  tit = titular(pfx.cert);
  console.log('\nCertificado: ' + tit.cn + ' — vale até ' + tit.validoAte);
  if (!dados.prestador.cnpj || /certificado/i.test(dados.prestador.cnpj)) {
    if (tit.doc.length !== 14) { console.error('Este certificado não é de CNPJ (documento ' + (tit.doc || 'não identificado') + '). Preencha o CNPJ do prestador no dados-teste.json.'); process.exit(1); }
    dados.prestador.cnpj = tit.doc; if (!dados.prestador.nome || /certificado/i.test(dados.prestador.nome)) dados.prestador.nome = tit.nome;
  }
}
const falta = conferir(dados);
if (falta.length) { console.error('Falta: ' + falta.join(', ')); process.exit(1); }
const { xml, id } = montarDps(dados);
const DECL = '<?xml version="1.0" encoding="UTF-8"?>';   // o governo recusa XML sem a declaração UTF-8 (erro E1229)
const assinado = DECL + (pfx ? assinarDps(xml, pfx.chave, pfx.cert) : xml);
saida(); writeFileSync('saida/' + id + '.xml', assinado);
console.log('Nota de teste montada' + (pfx ? ' e assinada' : ' (sem assinar)') + ': valor R$ ' + Number(dados.servico.valor).toFixed(2) + ', tomador ' + dados.tomador.nome + '.');
console.log('Arquivo: saida/' + id + '.xml');
if (seco) { console.log('Modo seco: nada foi enviado.'); process.exit(0); }
console.log('\nDestino: AMBIENTE DE TESTES do governo (' + URL_TESTE + ')\nNão emite nota de verdade.');
const ok = (await perguntar('Enviar agora? (S/N): ')).trim().toLowerCase();
if (ok !== 's' && ok !== 'sim') { console.log('Cancelado. Nada foi enviado.'); process.exit(0); }

const corpo = JSON.stringify({ dpsXmlGZipB64: gzipSync(Buffer.from(assinado, 'utf8')).toString('base64') });
const req = https.request(URL_TESTE, { method: 'POST', key: pfx.chave, cert: pfx.cert, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo) } }, (res) => {
  let b = ''; res.on('data', (c) => (b += c));
  res.on('end', () => {
    const txt = 'Resposta do governo: HTTP ' + res.statusCode + '\n' + b.slice(0, 6000);
    console.log('\n' + txt); writeFileSync('resultado.txt', txt + '\n');
    console.log('\nA resposta foi salva em resultado.txt (não contém senha nem o certificado).');
  });
});
req.on('error', (e) => { const t = 'Falha de conexão: ' + e.message; console.error(t); writeFileSync('resultado.txt', t + '\n'); process.exit(1); });
req.end(corpo);
