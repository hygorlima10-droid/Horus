// Central de atenção: nenhum alerta pode ser empilhado duas vezes. Pega o tipo de falha em que um bloco "itens.push(...)" de getPainelAtencao é colado duas vezes
// (o que fazia cada petição para revisar, conta fixa e tarefa fixa aparecerem em dobro e inflava o número da Central).
// Use: node test/rodar.mjs central-sem-duplicatas
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const src = readFileSync(new URL('../cliente/index.fonte.html', import.meta.url), 'utf8');
const i = src.indexOf('function getPainelAtencao('); check(i >= 0, 'achou getPainelAtencao');
const fim = src.indexOf('return itens;', i); check(fim > i, 'achou o fim da função');
const linhas = src.slice(i, fim).split('\n').map((l) => l.trim()).filter((l) => /itens\.push\(/.test(l));
const vistas = new Map(); linhas.forEach((l) => vistas.set(l, (vistas.get(l) || 0) + 1));
const repetidas = [...vistas].filter(([, n]) => n > 1).map(([l]) => l.slice(0, 90));
check(linhas.length > 10, 'a função empilha vários tipos de alerta (' + linhas.length + ' linhas)');
check(!repetidas.length, 'nenhuma linha de "itens.push" aparece duas vezes' + (repetidas.length ? ': ' + repetidas.join(' | ') : ''));
process.exit(falhas ? 1 : 0);
