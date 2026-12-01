// Gera o PDF de uma minuta no Cloudflare Browser Run (endpoint /pdf) a partir do HTML final do motor.
// 1) FINAL=1 ASSETS=<pasta> node gerar.mjs <modelo> <dados.json> <saida.pdf>     (grava <saida>.final.html, com fontes e imagens embutidas)
// 2) CF_ACCOUNT_ID=<id> CF_API_TOKEN=<token com Browser Run – Edit> node browser-run.mjs <saida>.final.html <saida-br>.pdf
// O token vem do ambiente (nunca vai para o repositório). Limite da API: 429 com Retry-After; o script espera e tenta de novo.
import fs from 'node:fs';
const [entrada, saida] = process.argv.slice(2);
const { CF_ACCOUNT_ID: conta, CF_API_TOKEN: token } = process.env;
if (!entrada || !saida || !conta || !token) { console.error('uso: CF_ACCOUNT_ID=… CF_API_TOKEN=… node browser-run.mjs <entrada.final.html> <saida.pdf>'); process.exit(2); }
const corpo = JSON.stringify({ html: fs.readFileSync(entrada, 'utf8'), pdfOptions: { preferCSSPageSize: true, printBackground: true }, gotoOptions: { waitUntil: 'networkidle0' } });
for (let t = 1; t <= 5; t++) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${conta}/browser-run/pdf`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: corpo });
  if (r.status === 429) { const s = Number(r.headers.get('retry-after')) || 10; console.error(`limite de chamadas; aguardando ${s}s (tentativa ${t})`); await new Promise((ok) => setTimeout(ok, (s + 1) * 1000)); continue; }
  if (!r.ok) { console.error('erro', r.status, await r.text()); process.exit(1); }
  fs.writeFileSync(saida, Buffer.from(await r.arrayBuffer())); console.log('ok', saida); process.exit(0);
}
console.error('desisti: limite de chamadas'); process.exit(1);
