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
// O governo confere o CPF/CNPJ do tomador no cadastro da Receita (erro E0207): número de exemplo não passa.
// Por isso o dados-teste.json traz "INFORMAR" e o número real é digitado aqui, fica só neste computador e não vai para o resultado.txt.
if (!/\d{11}/.test(String(dados.tomador.doc || '').replace(/\D/g, ''))) {
  let d = (process.env.NFSE_TOMADOR || '').replace(/\D/g, '');
  if (!d) d = (await perguntar('\nCNPJ do tomador (o do Murilo), só números. Se não souber, aperte Enter e uso o do próprio certificado: ')).replace(/\D/g, '');
  if (!d && tit && tit.doc) d = tit.doc;
  dados.tomador.doc = d;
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

const VERSAO = 'enviar v5 (tomador real digitado; sem nome do prestador)';
const buf = (xmlTxt, bom) => Buffer.concat([bom ? Buffer.from([0xef, 0xbb, 0xbf]) : Buffer.alloc(0), Buffer.from(xmlTxt, 'utf8')]);
// Se o governo disser E1229 (codificação), tenta a próxima variante; para na primeira resposta que não seja E1229.
const VARIANTES = [
  { nome: 'padrão', ct: 'application/json', xml: assinado, bom: false },
  { nome: 'content-type com charset=utf-8', ct: 'application/json; charset=utf-8', xml: assinado, bom: false },
  { nome: 'quebra de linha depois da declaração', ct: 'application/json; charset=utf-8', xml: assinado.replace(DECL, DECL + '\n'), bom: false },
  { nome: 'com BOM UTF-8 no início', ct: 'application/json; charset=utf-8', xml: assinado, bom: true }
];
const enviarVariante = (v) => new Promise((resolve) => {
  const xmlBytes = buf(v.xml, v.bom);
  const corpo = Buffer.from(JSON.stringify({ dpsXmlGZipB64: gzipSync(xmlBytes).toString('base64') }), 'utf8');
  const req = https.request(URL_TESTE, { method: 'POST', key: pfx.chave, cert: pfx.cert, headers: { 'content-type': v.ct, 'content-length': corpo.length } }, (res) => {
    let b = ''; res.setEncoding('utf8'); res.on('data', (c) => (b += c)); res.on('end', () => resolve({ status: res.statusCode, corpo: b, inicio: xmlBytes.subarray(0, 48).toString('hex') }));
  });
  req.on('error', (e) => resolve({ status: 0, corpo: 'Falha de conexão: ' + e.message, inicio: '' }));
  req.end(corpo);
});
let relatorio = VERSAO + '\nDeclaração enviada: ' + assinado.slice(0, 60) + '\n';
for (const v of VARIANTES) {
  const r = await enviarVariante(v);
  const bloco = '\n[' + v.nome + '] Resposta do governo: HTTP ' + r.status + '\n' + r.corpo.slice(0, 6000) + '\n(primeiros bytes enviados: ' + r.inicio + ')\n';
  relatorio += bloco; console.log(bloco);
  if (!/E1229/.test(r.corpo)) break;
}
writeFileSync('resultado.txt', relatorio);
console.log('A resposta foi salva em resultado.txt (não contém senha nem o certificado).');
