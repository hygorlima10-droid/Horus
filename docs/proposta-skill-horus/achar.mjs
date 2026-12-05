#!/usr/bin/env node
// Procura um texto só onde vale a pena (módulos, servidor, núcleo e testes), com linhas cortadas e no máximo 40 resultados:
// nunca entra em public/ (minificado), node_modules, docs nem na cópia dos módulos dentro do núcleo.   Uso: npm run achar -- "texto da tela"
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), termo = process.argv.slice(2).join(' ');
if (!termo) { console.log('Uso: npm run achar -- "texto ou nome de função"'); process.exit(0); }
const re = new RegExp(termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), out = [];
const arqs = ['cliente', 'src', 'src/minutas', 'test'].flatMap((d) => readdirSync(join(R, d)).filter((f) => /\.(js|mjs)$/.test(f) && !/icones-dados/.test(f)).map((f) => d + '/' + f));
arqs.push('cliente/index.fonte.html');
for (const f of arqs) {
  const L = readFileSync(join(R, f), 'utf8').split('\n'); let dentro = f.endsWith('index.fonte.html') ? null : false;
  L.forEach((l, i) => {
    if (f.endsWith('index.fonte.html')) { if (/^\/\*[A-Z0-9]+-INICIO\*\//.test(l)) dentro = true; else if (/^\/\*[A-Z0-9]+-FIM\*\//.test(l)) { dentro = false; return; } if (dentro) return; }
    if (re.test(l)) out.push(f + ':' + (i + 1) + ': ' + l.trim().slice(0, 150));
  });
}
console.log(out.slice(0, 40).join('\n') + (out.length > 40 ? '\n… e mais ' + (out.length - 40) + ' (refine o termo)' : '') + (out.length ? '' : 'nada encontrado (o núcleo só é varrido fora dos módulos)'));
