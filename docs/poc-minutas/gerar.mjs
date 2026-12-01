// FINAL=1 também grava <saida>.final.html (HTML paginado e autossuficiente, para o Browser Run)
// uso: ASSETS=<pasta> node gerar.mjs <modelo> <dados.json> <saida.pdf>
import fs from 'node:fs';
import { gerarPdf } from './motor.mjs';
import { modelos } from './modelos.mjs';
import { gerarPdfPaginado } from './motor-paginado.mjs';
import { blocosContrato } from './contrato.mjs';
const [modelo, dadosJson, saida] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(dadosJson, 'utf8')); d.data = new Date(d.data);
const ASSETS = process.env.ASSETS || new URL('./assets', import.meta.url).pathname;
if (modelo === 'contrato') await gerarPdfPaginado(blocosContrato(d, { assinaturaSrc: d.assinaturaImagem && 'file://' + d.assinaturaImagem }), saida, ASSETS, { final: !!process.env.FINAL });
else await gerarPdf(modelos[modelo](d), saida, ASSETS, { final: !!process.env.FINAL });
console.log('ok', saida);
