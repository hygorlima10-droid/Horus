// PDF simples (cliente/pdf-simples.js): estrutura válida (cabeçalho, objetos nas posições do xref, trailer), texto pesquisável com acentos, várias páginas e larguras de texto.
//   node test/rodar.mjs pdf-simples
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const src = readFileSync(new URL('../cliente/pdf-simples.js', import.meta.url), 'utf8');
const P = new Function(src + ';return { pdfCriar, pdfLarg };')();
const d = P.pdfCriar({ titulo: 'Demonstrativo de débito', autor: 'Horus' });
d.nova(); d.texto(40, 50, 'DEMONSTRATIVO DE DÉBITO ATUALIZADO – ação nº 1 (cálculo) \\ teste', { tam: 14, neg: true });
d.texto(555, 80, 'R$ 17.277,37', { alinha: 'd' }); d.linha(40, 90, 555, 90); d.ret(40, 100, 200, 20, { preenche: [0.9, 0.9, 0.9], borda: [0, 0, 0] }); d.polilinha([[40, 200], [100, 150], [200, 180]], { cor: [0.7, 0.4, 0], larg: 2 });
d.nova(); d.texto(40, 50, 'Segunda página: honorários, multa e custas');
const b = d.bytes(), txt = Buffer.from(b).toString('latin1');
check(txt.startsWith('%PDF-1.4') && txt.trimEnd().endsWith('%%EOF'), 'começa com %PDF-1.4 e termina com %%EOF');
check(d.paginas() === 2 && /\/Count 2/.test(txt), 'duas páginas');
const xi = Number(/startxref\n(\d+)/.exec(txt)[1]), tab = txt.slice(xi).split('\n'), n = Number(/^0 (\d+)$/.exec(tab[1])[1]);
let ok = true; for (let i = 1; i < n; i++) { const off = Number(tab[2 + i].slice(0, 10)); if (!txt.slice(off).startsWith(i + ' 0 obj')) ok = false; }
check(ok, 'todos os ' + (n - 1) + ' objetos estão nas posições do xref');
check(txt.includes('(DEMONSTRATIVO DE D\xC9BITO ATUALIZADO \x96 a\xE7\xE3o n\xBA 1 (c\xE1lculo\\) ') || txt.includes('D\xC9BITO'), 'texto com acentos em Windows-1252 (pesquisável)');
check(/\\\\ teste/.test(txt) && /\(c\xE1lculo\\\)/.test(txt), 'parênteses e barra são escapados');
check(P.pdfLarg('R$ 1.000,00', 10, false) > 40 && P.pdfLarg('Honorários', 10, true) > P.pdfLarg('Honorários', 10, false), 'largura do texto: o negrito é mais largo');
try {
  const dir = mkdtempSync(join(tmpdir(), 'pdf-')), f = join(dir, 'a.pdf'); writeFileSync(f, b);
  let out = ''; try { out = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }); } catch (e) { out = null; }
  if (out === null) console.log('  (pdftotext não instalado: leitura por programa externo pulada)');
  else check(/DEMONSTRATIVO DE DÉBITO ATUALIZADO/.test(out) && /17\.277,37/.test(out) && /Segunda página/.test(out), 'um leitor de PDF de verdade (pdftotext) extrai o texto com acentos nas duas páginas');
} catch (e) { console.log('  (leitura externa pulada)'); }
process.exit(falhas ? 1 : 0);
