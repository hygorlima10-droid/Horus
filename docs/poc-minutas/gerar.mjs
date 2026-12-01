// uso: ASSETS=<pasta> node gerar.mjs <modelo> <dados.json> <saida.pdf>
import fs from 'node:fs';
import { gerarPdf } from './motor.mjs';
import { modelos } from './modelos.mjs';
const [modelo, dadosJson, saida] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(dadosJson, 'utf8')); d.data = new Date(d.data);
await gerarPdf(modelos[modelo](d), saida, process.env.ASSETS || new URL('./assets', import.meta.url).pathname);
console.log('ok', saida);
