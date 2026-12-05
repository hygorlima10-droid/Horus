// Procuração (e procuração para vistas) sempre numa página só: o texto diminui sozinho (de 11 pt até 9 pt) para caber; excepcionalmente desce até 8 pt; a formatação não muda.
// Procuração curta continua em 11 pt. Se nem em 9 pt couber, os espaços diminuem até 25%; depois a letra pode descer até 8 pt; só se nem assim couber a procuração segue para a página seguinte (com 9 pt).
// Use: node test/rodar.mjs procuracao-uma-pagina   (grupo unitários; Chromium e pdftotext)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { montarHtml } from '../src/minutas/montar.js';
import { validarDados, PODERES_PADRAO } from '../src/minutas.js';
import { ADV1, ADV2, EXTERNO } from './_documentos-simples.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
let falhas = 0; const check = (c, m) => { if (!c) { console.log('  FALHA ' + m); falhas++; } return c; };
const dir = process.env.PRANCHAS || join(tmpdir(), 'horus-procuracao'); mkdirSync(dir, { recursive: true });
const pf = (n, s = 'F') => ({ nome: n, nacionalidade: s === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'produtor rural', sexo: s, rg: '1234567 SSP/GO', cpf: s === 'F' ? '529.982.247-25' : '123.456.789-09' });
const rep = (n, s, c) => ({ nome: n, cargo: c, nacionalidade: s === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'empresário', sexo: s, rg: '7654321 SSP/GO', cpf: s === 'F' ? '529.982.247-25' : '123.456.789-09' });
const pj = (n, k) => ({ tipo: 'pj', nome: n, cnpj: '00.000.000/0001-91', sede: 'Avenida Exemplo, n.º 100, Centro, Rio Verde-GO, CEP 75900-000', sexo: 'F', conjunta: true, representantes: [rep('Carlos Eduardo Lima', 'M', 'sócio administrador'), rep('Ana Paula Lima', 'F', 'sócia'), rep('Pedro Henrique Alves', 'M', 'diretor'), rep('Marina Souza Prado', 'F', 'diretora')].slice(0, k) });
const advs = (n) => [ADV1(), ADV2(), EXTERNO(), { ...ADV1(), nome: 'Roberto de Fora Neto', oab: { uf: 'GO', numero: '55555' } }, { ...ADV2(), nome: 'Luciana Prado Rocha', oab: { uf: 'GO', numero: '66666' } }, { ...ADV1(), nome: 'Marcos Antônio Rezende', oab: { uf: 'GO', numero: '77777' } }].slice(0, n);
const base = { data: '2026-12-05', local: 'Rio Verde', endereco: 'Fazenda Exemplo, n.º 10, Zona Rural, Rio Verde-GO, CEP 75900-000', poderes: PODERES_PADRAO.slice(), especial: '' };
const longo = 'poderes especiais para desistir, transigir, firmar compromisso, receber e dar quitação, prestar declarações, requerer a gratuidade da justiça, levantar alvarás, RPVs e precatórios, firmar acordos judiciais e extrajudiciais e praticar todos os demais atos necessários ao fiel cumprimento deste mandato, em qualquer juízo, instância ou tribunal, inclusive para os fins de cumprimento de sentença, execução, liquidação e recursos';
// { fonte: 11 } = tem que ficar em 11 pt; { extremo: true } = tanta gente que nem em 8 pt cabe numa folha: segue para a página seguinte, com 9 pt; abaixo9 = só cabe entre 8 e 9 pt
const CASOS = {
  'curta-1-pf': ['procuracao', { ...base, outorgantes: [pf('Maria Aparecida dos Santos')], outorgados: advs(1), objeto: '' }, { fonte: 11 }],
  'media-casal-3-adv': ['procuracao', { ...base, outorgantes: [pf('Maria Aparecida dos Santos'), pf('João Carlos da Silva', 'M')], outorgados: advs(3), objeto: 'Ação Anulatória de Leilão Extrajudicial com pedido de tutela de urgência' }, {}],
  'casal-4-adv-objeto-especial': ['procuracao', { ...base, outorgantes: [pf('Maria Aparecida dos Santos'), pf('João Carlos da Silva', 'M')], outorgados: advs(4), objeto: 'Ação de Inventário e Partilha de bens deixados por Antônio Carlos da Silva', especial: 'poderes especiais para desistir, transigir, firmar compromisso, receber e dar quitação e levantar alvarás' }, {}],
  'pj-3-reps-3-adv': ['procuracao', { ...base, outorgantes: [pj('A CONSTRUTORA E MULT CASA MATERIAIS PARA CONSTRUCAO LTDA.', 3)], outorgados: advs(3), objeto: 'Ação de Cobrança contra o Banco Exemplo S.A.' }, {}],
  'vistas-4-pf-3-adv': ['vistas', { ...base, outorgantes: [pf('Maria Aparecida dos Santos'), pf('João Carlos da Silva', 'M'), pf('Ana Clara Ribeiro'), pf('Pedro Henrique Alves', 'M')], outorgados: advs(3), autos: '0000123-45.2026.8.09.0004' }, {}],
  'vistas-curta': ['vistas', { ...base, outorgantes: [pf('Maria Aparecida dos Santos')], outorgados: advs(1), autos: '0000123-45.2026.8.09.0004' }, { fonte: 11 }],
  'abaixo-9-4-pf-4-adv-especial': ['procuracao', { ...base, outorgantes: [pf('Maria Aparecida dos Santos'), pf('João Carlos da Silva', 'M'), pf('Ana Clara Ribeiro'), pf('Pedro Henrique Alves', 'M')], outorgados: advs(4), objeto: 'Ação de Inventário e Partilha de bens deixados por Antônio Carlos da Silva', especial: longo }, { abaixo9: true }],
  'extremo-4-pf-6-adv-especial-longo': ['procuracao', { ...base, outorgantes: [pf('Maria Aparecida dos Santos'), pf('João Carlos da Silva', 'M'), pf('Ana Clara Ribeiro'), pf('Pedro Henrique Alves', 'M')], outorgados: advs(6), objeto: 'Ação de Inventário e Partilha de bens deixados por Antônio Carlos da Silva', especial: longo }, { extremo: true }],
  'extremo-pj-dupla-4-reps-6-adv': ['procuracao', { ...base, outorgantes: [pj('A CONSTRUTORA E MULT CASA MATERIAIS PARA CONSTRUCAO LTDA.', 4), pj('COOPERATIVA AGROPECUARIA DO SUDOESTE GOIANO LTDA.', 4)], outorgados: advs(6), objeto: 'Ação de Cobrança contra o Banco Exemplo S.A.', especial: longo }, { extremo: true }],
};
/* a Segoe UI só existe no servidor: o teste usa a Liberation Sans (largura de uma Arial, parecida com a da Segoe UI) e, para o pior caso, a Inter (mais larga) */
const L = '/usr/share/fonts/truetype/liberation/LiberationSans-', f64 = (f) => 'data:font/ttf;base64,' + readFileSync(f).toString('base64');
const FONTES = { liberation: { 'segoeui.ttf': f64(L + 'Regular.ttf'), 'segoeuib.ttf': f64(L + 'Bold.ttf'), 'segoeuii.ttf': f64(L + 'Italic.ttf'), 'segoeuibi.ttf': f64(L + 'BoldItalic.ttf'), 'seguisbi.ttf': f64(L + 'BoldItalic.ttf') } };
const ATIVOS = FONTES[process.env.FONTE || 'liberation'];
const b = await chromium.launch();
for (const [nome, [modelo, dados, esp]] of Object.entries(CASOS)) {
  const ev = validarDados(modelo, JSON.parse(JSON.stringify(dados))); if (!check(!ev, `${nome}: o servidor aceita os dados (${ev})`)) continue;
  const p = await b.newPage(); await p.setContent(montarHtml(modelo, dados, ATIVOS, (x) => x, '')); await p.waitForSelector('body[data-pronto="1"]', { timeout: 30000 }).catch(() => check(false, `${nome}: a página não ficou pronta`));
  const info = await p.evaluate(() => {
    const c = document.querySelector('.corpo'), ps = [...c.querySelectorAll('p')], tam = ps.map((x) => parseFloat(getComputedStyle(x).fontSize) * 0.75);
    return { fonte: Number(document.body.getAttribute('data-fonte-pt')), paginas: document.querySelectorAll('.pag').length, altura: c.getBoundingClientRect().height * 0.75, topo: c.getBoundingClientRect().top * 0.75, minTam: Math.min(...tam.filter((t) => t > 0)), corpo: Math.max(...ps.filter((x) => x.classList.contains('par') || x.classList.contains('hy')).map((x) => parseFloat(getComputedStyle(x).fontSize) * 0.75)) };
  });
  const f = join(dir, nome + '.pdf'); writeFileSync(f, await p.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })); await p.close();
  const pags = execFileSync('pdfinfo', [f], { encoding: 'utf8' }).match(/Pages:\s+(\d+)/)[1];
  console.log(`  ${nome}: ${pags} página(s), texto de ${info.corpo.toFixed(2)} pt${info.fonte && info.fonte < 11 ? '' : ''}, ocupa ${info.altura.toFixed(0)} de 686 pt`);
  if (esp.extremo) { check(Number(pags) >= 2 && Number(pags) <= 3, `${nome}: caso extremo (nem em 8 pt cabe em uma folha): segue para a página seguinte (${pags})`); check(info.corpo >= 8.99, `${nome}: e então volta à letra de 9 pt (${info.corpo.toFixed(2)})`); }
  else check(pags === '1' && info.paginas === 1, `${nome}: a procuração fica em UMA página (${pags})`);
  check(info.corpo >= 7.99, `${nome}: o texto nunca fica abaixo de 8 pt (${info.corpo.toFixed(2)})`);
  if (!esp.extremo && !esp.abaixo9) check(info.corpo >= 8.99, `${nome}: só desce de 9 pt quando é preciso (${info.corpo.toFixed(2)})`);
  if (esp.abaixo9) check(info.corpo < 8.99, `${nome}: exceção: só cabe numa folha entre 8 e 9 pt (${info.corpo.toFixed(2)})`);
  if (!esp.extremo) check(info.altura <= 686, `${nome}: o conteúdo cabe na altura útil (${info.altura.toFixed(1)} pt)`);
  if (esp.fonte) check(Math.abs(info.corpo - esp.fonte) < 0.01, `${nome}: procuração curta continua em ${esp.fonte} pt (${info.corpo.toFixed(2)})`);
  else check(info.corpo < 11, `${nome}: o texto diminuiu para caber (${info.corpo.toFixed(2)} pt)`);
}
await b.close();
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
