// PROVA DE CONCEITO (Minutas): declaração de hipossuficiência -> HTML A4 -> PDF no Chromium.
// Só dados fictícios. Fontes/imagens: ASSETS=<pasta> (não vão para o git). Dependências: npm i playwright hyphen
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
import fs from 'node:fs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const ASSETS = process.env.ASSETS || path.join(dir, 'assets'); // fontes Segoe UI + imagens do papel timbrado: ficam FORA do git
const A = (f) => 'file://' + path.join(ASSETS, f);
const P = (emu) => emu / 12700; // EMU -> pt
const T = (tw) => tw / 20;      // twips -> pt

// ---------- dados fictícios ----------
const d = {
  nome: 'Maria Aparecida da Silva', nacionalidade: 'brasileira', estadoCivil: 'solteira', profissao: 'recepcionista',
  sexo: 'F', rg: '1234567 SSP/GO', cpf: '000.000.000-00',
  endereco: 'Rua das Flores, Qd. 10, Lt. 05, Jardim Primavera, Morrinhos-GO, CEP: 75.650-000',
  cidade: 'Morrinhos', data: new Date(),
};
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const dataExt = (x) => `${x.getDate()} de ${MESES[x.getMonth()]} de ${x.getFullYear()}`;
const esc = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/-(?=\d)/g,'-\u200b'); // Word quebra linha depois de hífen antes de número; o Chrome não
// versaletes como o Word: inicial em corpo cheio, demais letras maiúsculas a 80%
const versaletes = (s) => esc(s).replace(/\p{L}/gu, (c) => (c === c.toUpperCase() ? c : `<span class="vs">${c.toUpperCase()}</span>`));
const fem = d.sexo === 'F';
const o = fem ? 'a' : 'o';

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
@font-face{font-family:"Segoe UI";src:url("${A('segoeui.ttf')}");font-weight:400}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuib.ttf')}");font-weight:700}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuii.ttf')}");font-weight:400;font-style:italic}
@page{size:595.32pt 841.92pt;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:595.32pt;height:841.92pt;background:#fff}
body{position:relative;font-family:"Segoe UI";font-size:11pt;color:#000;overflow:hidden;font-kerning:normal}
.pag{position:absolute;left:0;top:0;width:595.32pt;height:841.92pt;overflow:hidden}
.corpo{position:absolute;left:${T(1928)}pt;top:${T(1701)}pt;width:${T(11906-1928*2)}pt;hyphens:manual;overflow-wrap:normal}
p{line-height:${1.33*11}pt}
.vs{font-size:82%}
.ls{letter-spacing:.7pt}
.end{text-align:center;font-weight:700;letter-spacing:.7pt;margin-top:${T(240)}pt;padding-bottom:${0.5*1.33*11}pt}
.tit{border-top:.5pt solid #CB863F;padding-top:10pt;margin-top:${T(240)}pt;margin-bottom:${T(120)}pt;color:#CB863F;font-weight:700}
.par{text-align:justify;word-spacing:${-0.2}pt;margin-bottom:${T(240)}pt}
.jus{text-align:justify;word-spacing:${-0.8}pt;letter-spacing:.7pt}
.dir{text-align:right;letter-spacing:.7pt}
.vaz{height:${1.33*11}pt}
.ass{position:relative;text-align:center;font-weight:700;letter-spacing:.7pt}
.ass i{position:absolute;left:50%;margin-left:${-P(3013710)/2}pt;top:8.5pt;width:${P(3013710)}pt;border-top:.5pt solid #000}
/* cabeçalho e rodapé da 1ª página (geometria lida de header2.xml / footer2.xml) */
.logo{position:absolute;left:${T(1928)}pt;top:${T(709)+P(-214850)}pt;width:${P(1084194)}pt;height:${P(779765)}pt}
.fio{position:absolute;left:${T(1928)+P(-405296)}pt;top:${T(709)+P(-4942)}pt;width:${P(421419)}pt;height:1pt;overflow:visible}
.col{position:absolute;left:${T(1928)+P(-716280)}pt;top:${T(709)+P(14605)}pt}
.barra{position:absolute;left:${T(1928)+P(-270344)}pt;width:${P(6887210)}pt;height:${P(323850)}pt;bottom:__BARRA__pt}
.fio2{position:absolute;left:${T(1928)+P(-427990)}pt;width:${P(2381885)}pt;height:1pt;bottom:__FIO2__pt;overflow:visible}
</style></head><body><div class="pag">
<img class="logo" src="${A('image2.png')}">
<svg class="fio"><line x1="0" y1="0" x2="${P(421419)}" y2="0" stroke="#CB863F" stroke-width=".5"/></svg>
<svg class="col" width="${P(321310)}pt" height="${P(9870440)}pt" viewBox="0 0 ${P(321310)} ${P(9870440)}" style="overflow:visible"><path fill="none" stroke="#CB863F" stroke-width=".5" d="M ${P(321310)},0 A ${P(321310)},${P(321310)*1.00197} 0 0 0 0,${P(321310)*1.00197} L 0,${P(9870440)-P(321310)*1.00197} A ${P(321310)},${P(321310)*1.00197} 0 0 0 ${P(321310)},${P(9870440)}"/></svg>
<svg class="fio2"><line x1="0" y1="0" x2="${P(2381885)}" y2="0" stroke="#CB863F" stroke-width=".5"/></svg>
<img class="barra" src="${A('image3.png')}"><!-- a linha fica ATRÁS da barra, como no Word -->
<div class="corpo">
<p class="end">DECLARAÇÃO DE HIPOSSUFICIÊNCIA</p>
<p class="tit">Declarante</p>
<p class="par"><b class="ls">${versaletes(d.nome)}</b>, ${d.nacionalidade}, ${d.estadoCivil}, ${d.profissao}, portador${fem?'a':''} do RG com o n.º ${esc(d.rg)}, inscrit${o} no CPF sob o n.º ${esc(d.cpf)}, residente e domiciliad${o} na ${esc(d.endereco)}</p>
<p class="tit">Declaração</p>
<p class="jus"><b>DECLARO</b>, para todos os fins de direito e sob as penas da lei, que não tenho condições de arcar com as despesas inerentes ao presente ${'processo'}, sem prejuízo do meu sustento e de minha família, necessitando, portanto, da Gratuidade da Justiça, nos termos do Art. 98 e seguintes, do Código de Processo Civil. Requeiro, ainda, que o benefício abranja a todos os atos do processo.</p>
<p class="vaz"></p>
<p class="dir">${d.cidade}, ${dataExt(d.data)}.</p>
<p class="vaz"></p><p class="vaz"></p><p class="vaz"></p><p class="vaz"></p>
<p class="ass vaz"><i></i></p>
<p class="ass">Declarante</p>
</div></div></body></html>`;

const barra = 11.75, fio2 = 27.3; // medidos contra o PDF do Word
const out = html.replace('__BARRA__', barra).replace('__FIO2__', fio2);
fs.writeFileSync(path.join(dir, 'declaracao.html'), out);
const { hyphenateSync } = req('hyphen/pt');
const b = await chromium.launch(); const pg = await b.newPage(); 
await pg.goto('file://' + path.join(dir, 'declaracao.html'));
await pg.evaluate(() => document.fonts.ready);
if (process.env.HY !== 'off') {
  const palavras = await pg.evaluate(() => [...document.querySelectorAll('.jus')].flatMap(p => p.textContent.split(/\s+/)).filter(Boolean));
  const dic = {}; for (const w of new Set(palavras)) { const h = hyphenateSync(w.replace(/[^\p{L}]/gu, c => c), { hyphenChar: '\u00ad', minWordLength: 5 }); if (h !== w) dic[w] = h; }
  await pg.evaluate(({ dic, zona, maxSeg }) => { 
    for (const p of document.querySelectorAll('.jus')) { const hifenizar = true;
      // envolve cada palavra (com o espaço que a segue) num <span>
      const alvo = []; const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); while (tw.nextNode()) alvo.push(tw.currentNode);
      for (const n of alvo) {
        const partes = n.textContent.match(/\S+\s*|\s+/g) || []; const f = document.createDocumentFragment();
        for (const t of partes) { const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = t; f.appendChild(sp); }
        n.replaceWith(f);
      }
      const ws = () => [...p.querySelectorAll('.w')];
      const medir = () => { const cs = getComputedStyle(p); const dir = p.getBoundingClientRect().right;
        const linhas = []; let topo = null; for (const w of ws()) { const r = w.getBoundingClientRect(); if (topo === null || Math.abs(r.top - topo) > 3) { linhas.push([]); topo = r.top; } linhas[linhas.length - 1].push(w); }
        return { dir, linhas }; };
      const saveAlign = p.style.textAlign; p.style.textAlign = 'left';
      let mudou = true, voltas = 0;
      while (hifenizar && mudou && voltas++ < 60) {
        mudou = false; const { dir, linhas } = medir(); let seguidos = 0;
        for (let i = 0; i < linhas.length - 1; i++) {
          const ult = linhas[i][linhas[i].length - 1]; const prox = linhas[i + 1][0];
          const terminaHifen = /\u00ad$|-\s*$/.test(ult.textContent.replace(/\u200b/g,''));
          if (terminaHifen) { seguidos++; continue; }
          // largura útil da linha sem o espaço final; sobra = margem direita - fim do texto visível
          const rr = document.createRange(); rr.selectNodeContents(ult); const caixa = rr.getBoundingClientRect();
          const txt = ult.textContent; const larguraEsp = txt.length - txt.trimEnd().length;
          const sobra = (dir - caixa.right) * 0.75 + (larguraEsp ? 0 : 0);
          const pal = prox.textContent.trim(); const h = dic[pal];
          if (sobra > zona && h && seguidos < maxSeg) {
            const pedacos = h.split('\u00ad'); let melhor = null;
            for (let k = pedacos.length - 1; k >= 1; k--) {
              const pre = pedacos.slice(0, k).join(''); if (pre.length < 2 || pedacos.slice(k).join('').replace(/[^\p{L}]/gu, '').length < 3) continue; const tmp = document.createElement('span'); tmp.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden'; tmp.style.font = getComputedStyle(prox).font; tmp.style.letterSpacing = getComputedStyle(prox).letterSpacing; tmp.style.fontWeight = getComputedStyle(prox).fontWeight; tmp.textContent = pre + '-'; p.appendChild(tmp);
              const wpre = tmp.getBoundingClientRect().width * 0.75; tmp.remove();
              if (wpre + 3 <= sobra) { melhor = k; break; }
            }
            if (melhor) { prox.textContent = pedacos.slice(0, melhor).join('') + '\u00ad' + pedacos.slice(melhor).join('') + prox.textContent.slice(pal.length); mudou = true; seguidos++; break; }
          } else seguidos = 0;
        }
      }
      p.style.textAlign = saveAlign;
      // última linha: fica sem justificar, com o espaço natural da fonte (o negativo só serve para a quebra)
      { const { linhas } = medir(); for (const w of linhas[linhas.length - 1]) w.style.wordSpacing = '0pt'; }
    }
  }, { dic, zona: 30, maxSeg: 3 });
}
await pg.pdf({ path: path.join(dir, process.env.OUT || 'declaracao-ficticia.pdf'), preferCSSPageSize: true, printBackground: true });
await b.close();
console.log('ok');
