// Monta, valida, assina e (só com --enviar) manda UMA DPS ao ambiente de produção restrita da NFS-e Nacional (testes do governo).
//   node enviar.mjs exemplo-dados.json                 → só gera e assina; grava o XML em ./saida (nada vai ao governo)
//   NFSE_PFX=/caminho/certificado.pfx NFSE_PFX_SENHA=... node enviar.mjs dados.json --enviar
// ATENÇÃO: ainda NÃO foi testado contra o governo (falta um certificado e liberar a rede). O endereço e o formato do envelope abaixo
// vêm de fontes secundárias e precisam ser confirmados no Swagger oficial do ambiente de testes.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import https from 'node:https';
import { montarDps, conferir } from './dps.mjs';
import { assinarDps } from './assinar.mjs';
import { lerPfx, titular } from './certificado.mjs';

const URL_TESTE = process.env.NFSE_URL || 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional/nfse';   // A CONFIRMAR
const [, , arq, ...flags] = process.argv;
if (!arq) { console.error('Uso: node enviar.mjs dados.json [--enviar]'); process.exit(2); }
const dados = JSON.parse(readFileSync(arq, 'utf8'));
dados.ambiente = 2;   // este protótipo só fala com o ambiente de testes
const falta = conferir(dados);
if (falta.length) { console.error('Falta: ' + falta.join(', ')); process.exit(1); }
const { xml, id } = montarDps(dados);
let assinado = xml, pfx = null;
if (process.env.NFSE_PFX) {
  pfx = lerPfx(process.env.NFSE_PFX, process.env.NFSE_PFX_SENHA);
  const t = titular(pfx.cert);
  console.log('Certificado: ' + t.cn + (t.doc ? ' (documento ' + t.doc + ')' : '') + ' — vale até ' + t.validoAte);
  assinado = assinarDps(xml, pfx.chave, pfx.cert);
} else console.log('Sem certificado (NFSE_PFX): gerando só a DPS, sem assinar.');
mkdirSync('saida', { recursive: true }); writeFileSync('saida/' + id + '.xml', assinado);
console.log('DPS gravada em saida/' + id + '.xml');
if (!flags.includes('--enviar')) { console.log('Nada foi enviado (falta --enviar).'); process.exit(0); }
if (!pfx) { console.error('Para enviar é preciso o certificado (NFSE_PFX e NFSE_PFX_SENHA).'); process.exit(1); }
const corpo = JSON.stringify({ dpsXmlGZipB64: gzipSync(Buffer.from(assinado, 'utf8')).toString('base64') });
const req = https.request(URL_TESTE, { method: 'POST', key: pfx.chave, cert: pfx.cert, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo) } }, (res) => {
  let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => { console.log('Resposta ' + res.statusCode + ':\n' + b.slice(0, 4000)); writeFileSync('saida/resposta-' + id + '.json', b); });
});
req.on('error', (e) => { console.error('Falha de conexão: ' + e.message); process.exit(1); });
req.end(corpo);
