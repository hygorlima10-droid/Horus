// Documentos de várias páginas (contrato): paginação própria ao estilo do Word + cabeçalhos/rodapés por página.
// O fluxo é medido uma vez; cada página mostra uma janela do fluxo (clone deslocado), com o papel timbrado da sua posição.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { esc, nomeSL, salvarHtmlFinal } from './motor.mjs';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const P = (emu) => emu / 12700;
const T = (tw) => tw / 20;

export const PAG = { w: 595.32, h: 841.92, esq: T(1928), larg: T(11906 - 1928 * 2), topo: T(1701), base: T(1418) };
PAG.alturaUtil = PAG.h - PAG.topo - PAG.base; // 685,97 pt

// ---------- blocos do contrato (estilos F …) ----------
export const C = {
  titulo: (t, antes = 24) => `<p class="end c" style="margin-top:${antes}pt;margin-bottom:30pt;padding-bottom:${0.5 * 1.3301 * 10.5}pt">${esc(t)}</p>`,
  rt: (t) => `<p class="rt">${esc(t)}</p>`,                                   // F Resumo Título
  par: (h, o = {}) => `<p class="par c" style="${o.align ? `text-align:${o.align};` : ''}${o.antes ? `margin-top:${o.antes}pt;` : ''}">${h}</p>`,
  na: (h) => `<p class="na">${h}<i class="barra-na"></i></p>`,                // F Nome da Ação (barra laranja)
  secao: (t) => `<p class="secao" data-keep="1">${esc(t)}</p>`,               // F Seção
  c0: (n, h) => `<p class="par c cl0"><b class="num">${n}.</b>${h}</p>`,
  c1: (n, m, h) => `<p class="par c cl1"><b class="num">${n}.${m}.</b>${h}</p>`,
  chk: (h) => `<p class="par c chk"><span class="ck"><svg viewBox="0 0 10 10" width="10" height="10"><path d="M.6 5.6C1.3 5.2 2 6.4 2.9 9 4.3 5.1 6.6 2.4 9.4.8" fill="none" stroke="#CB863F" stroke-width="1.1" stroke-linecap="round"/></svg></span>${h}</p>`,
  vazio: (o = {}) => `<p class="par c vz" style="margin-top:${o.antes ?? 0}pt;margin-bottom:${o.depois ?? 12}pt"></p>`,
  pb: () => `<div class="pb" data-pb="1"></div>`,
  // quadro resumo: linhas = [[titulo, html], [titulo, html]]
  quadro: (linhas) => `<div class="qr" data-un="1"><div class="qr-h"><p>Quadro Resumo</p></div>${linhas.map((l) => `<div class="qr-l">${l.map(([t, h]) => `<div class="qr-c"><p class="rt j">${esc(t)}</p><p class="rp">${h}</p></div>`).join('')}</div>`).join('')}</div>`,
  // parágrafo vazio que carrega a imagem da assinatura do advogado (ancorada ao parágrafo, atrás do texto)
  vazioImg: (src) => `<p class="par c vz" style="position:relative"><img class="sig-img" src="${src}"></p>`,
  // bloco do contratado (tabela do modelo): nome, OAB, 2 linhas em branco, linha de assinatura e rótulo
  assinatura: (o) => `<div class="sig" data-un="1"><p class="ass1">${esc(o.nome)}</p><p class="ass2">${esc(o.oab)}</p><div class="sig-gap"></div>${o.partes.map((p, k) => `<p class="ass3" style="${k ? 'margin-top:30pt' : ''}">${'_'.repeat(40)}<br>${p.nome ? `${esc(p.nome)}<br><span class="ass4">${esc(p.rotulo)}</span>` : esc(p.rotulo)}</p>`).join('')}</div>`,
};

export const CSS_C = `
.c{font-size:12pt}
.fl{position:absolute;left:0;width:${PAG.larg}pt;display:flow-root}
.fl p{line-height:1.3301}
.end.c{font-size:10.5pt;font-weight:700;letter-spacing:.7pt;text-align:center;position:relative;top:1.2pt}
.rt{font-weight:700;color:#CB863F;text-align:left;font-size:12pt;margin:0}
.rt.j{text-align:justify}
.par.c{text-align:justify;margin:0 0 12pt;word-spacing:${process.env.WSC ?? -0.8}pt}
.par.c.vz{height:${1.3301 * 12}pt}
.cl0{padding-left:18pt;text-indent:-18pt}.cl0 .num{display:inline-block;min-width:18pt;text-indent:0;color:#CB863F}
.cl1{padding-left:39.6pt;text-indent:-21.6pt}.cl1 .num{display:inline-block;min-width:21.6pt;text-indent:0;color:#CB863F}
.chk{padding-left:${T(1571)}pt;text-indent:-18pt}.chk .ck{display:inline-block;width:18pt;text-indent:0}
.na{position:relative;margin:36pt 0;padding:0 32pt 0 28.5pt;font-style:italic;text-align:justify;font-size:12pt;word-spacing:${process.env.WSC ?? -0.8}pt}
.na .barra-na{position:absolute;left:4.85pt;top:-1.7pt;width:7.45pt;height:57.1pt;border-radius:3.7pt;background:#CB863F}
.secao{font-family:"Segoe UI Semibold","Segoe UI";font-style:italic;color:#CB863F;text-align:center;font-size:14pt;margin:24pt 0 18pt}
.red{color:#FF0000}
.qr{width:${(4930 / 5000) * PAG.larg}pt;margin-left:5.7pt;font-size:12pt}
.qr-h{border-bottom:.5pt solid #CB863F;padding:7.1pt 5.4pt 7.1pt}
.qr-h p{font-weight:700;font-variant:small-caps;color:#CB863F;text-align:center;margin:0 34.85pt 12pt 28.5pt}
.qr-l{display:flex}
.qr-c{padding:7.1pt 5.4pt;box-sizing:border-box}
.qr-l .qr-c:nth-child(1){width:46.68%}.qr-l .qr-c:nth-child(2){width:53.32%}
.qr .rp{font-size:9pt;text-align:justify;margin:0}
.sig{position:relative;width:${T(4201)}pt;margin:0 auto;padding:9.9pt 0}
.sig p{margin:0;text-align:center;font-size:12pt}
.sig .ass1{font-weight:700}.sig .ass2{font-size:8pt;margin-bottom:12pt}.sig-gap{height:41.8pt}.sig .ass3{font-weight:700}.sig .ass3 .ass4{font-weight:400;font-size:8pt}
.sig-img{position:absolute;left:${P(1822671)}pt;top:${P(271642)}pt;width:${P(1720215)}pt;height:${P(603885)}pt}
.pg{position:relative;width:${PAG.w}pt;height:${PAG.h}pt;overflow:hidden;page-break-after:always;break-after:page}
.vp{position:absolute;left:${PAG.esq}pt;top:${PAG.topo}pt;width:${PAG.larg}pt;overflow:hidden}
`;

// ---------- papel timbrado por tipo de página (medidas lidas de header1/2 e footer1/2 do contrato) ----------
export function decoracao(k, N, A) {
  const a = (f) => 'file://' + path.join(A, f);
  if (k === 1) {
    const cw = P(330835), ch = P(9879965), r = cw * 1.00197;
    return `<img style="position:absolute;left:${(PAG.w - P(1470392)) / 2}pt;top:${T(709) + P(-310736)}pt;width:${P(1470392)}pt;height:${P(1057524)}pt" src="${a('image2.png')}">
<svg style="position:absolute;left:${PAG.esq + P(-396239)}pt;top:${T(709) + P(8254)}pt;overflow:visible" width="${P(2381885)}pt" height="1pt"><line x1="0" y1="0" x2="${P(2381885)}" y2="0" stroke="#CB863F" stroke-width=".5"/></svg>
<svg style="position:absolute;left:${PAG.esq + P(-721041)}pt;top:${T(709) + P(9842)}pt;overflow:visible" width="${cw}pt" height="${ch}pt" viewBox="0 0 ${cw} ${ch}"><path fill="none" stroke="#CB863F" stroke-width=".5" d="M ${cw},0 A ${cw},${r} 0 0 0 0,${r} L 0,${ch - r} A ${cw},${r} 0 0 0 ${cw},${ch}"/></svg>
<img style="position:absolute;left:${PAG.esq + P(-400049)}pt;top:${T(709) + P(9727486)}pt;width:${P(6887210)}pt;height:${P(323850)}pt" src="${a('image3.png')}">`;
  }
  const bw = P(354330), bh = P(9555198), br = 21.8;
  return `<img style="position:absolute;left:${PAG.esq + P(5120640)}pt;top:${T(709) + P(-294833)}pt;width:${P(1084194)}pt;height:${P(779765)}pt" src="${a('image2.png')}">
<svg style="position:absolute;left:${PAG.esq + P(-1349578)}pt;top:${T(709) + P(-340359)}pt;overflow:visible" width="${bw}pt" height="${bh}pt" viewBox="0 0 ${bw} ${bh}"><path fill="none" stroke="#CB863F" stroke-width="1" d="M 0,0 A ${bw},${br} 0 0 1 ${bw},${br} L ${bw},${bh - br} A ${bw},${br} 0 0 1 0,${bh}"/></svg>
<div style="position:absolute;left:${PAG.esq + P(-1303793)}pt;top:${T(709) + P(-354799)}pt;width:${P(1431235)}pt;height:${P(325755)}pt;box-sizing:border-box;border:1pt solid #CB863F;border-radius:4.27pt;background:#fff;display:flex;align-items:center;justify-content:center;font-size:8pt;font-variant:small-caps">Contrato de Honorários</div>
<img style="position:absolute;left:${PAG.esq + P(-1000124)}pt;top:${T(709) + 0 + 806.8 - 35.45 - 0}pt;width:${P(6887210)}pt;height:${P(323850)}pt;margin-top:0" src="${a('image3.png')}">
<div style="position:absolute;left:${PAG.esq + P(5641658)}pt;top:805pt;width:${P(1061864)}pt;height:${P(334645)}pt;border-radius:13.2pt;background:#CB863F"></div>
<div style="position:absolute;left:${PAG.esq + P(5641658)}pt;top:805pt;width:${595.32 - (PAG.esq + P(5641658))}pt;height:${P(334645)}pt;display:flex;align-items:center;justify-content:center;font-size:8pt"><b>${k}</b>&nbsp;–&nbsp;${N}</div>`;
}

// ---------- paginação no navegador ----------
function paginarNoNavegador({ H }) {
  const fl = document.querySelector('#fluxo');
  const top0 = fl.getBoundingClientRect().top;
  const px = (v) => v * 0.75; // px -> pt
  const atoms = [...fl.children].map((el) => {
    const r = el.getBoundingClientRect(); const a = { el, top: px(r.top - top0), bottom: px(r.bottom - top0), keep: !!el.dataset.keep, pb: !!el.dataset.pb, un: !!el.dataset.un, lines: null };
    if (el.tagName === 'P' && !a.un && el.textContent.trim()) {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const rg = document.createRange(); const L = []; let t = null, n;
      while ((n = tw.nextNode())) for (let k = 0; k < n.length; k++) {
        if (n.data[k] === '​') continue; rg.setStart(n, k); rg.setEnd(n, k + 1); const q = rg.getClientRects()[0]; if (!q || q.width === 0 && /\s/.test(n.data[k])) continue;
        if (t === null || Math.abs(q.top - t) > 3) { L.push({ top: px(q.top - top0), bottom: px(q.bottom - top0) }); t = q.top; } else L[L.length - 1].bottom = Math.max(L[L.length - 1].bottom, px(q.bottom - top0));
      }
      a.lines = L;
    }
    return a;
  });
  const quebras = [0]; let y0 = 0; let i = 0; let guarda = 0;
  const primeirasLinhas = (a, n) => (a.lines && a.lines.length ? a.lines[Math.min(n, a.lines.length) - 1].bottom : a.bottom);
  while (i < atoms.length && guarda++ < 5000) {
    const a = atoms[i];
    if (a.pb) { const prox = atoms[i + 1]; if (prox) { y0 = prox.top; quebras.push(y0); } i += 2; continue; }
    if (a.bottom - y0 <= H) {
      if (a.keep && atoms[i + 1]) { const nx = atoms[i + 1]; if (primeirasLinhas(nx, 2) - y0 > H && a.top > y0 + 1) { y0 = a.top; quebras.push(y0); continue; } }
      i++; continue;
    }
    // não cabe
    if (a.lines && a.lines.length >= 2) {
      let k = -1; for (let j = 0; j < a.lines.length; j++) if (a.lines[j].bottom - y0 <= H) k = j;      // última linha que cabe
      const n = a.lines.length;
      if (k >= 0) {
        // linhas órfãs (mín. 2 na página) e viúvas (mín. 2 na seguinte)
        if (k + 1 < 2) k = -1; else if (n - (k + 1) < 2) k = n - 3;
        if (k + 1 < 2) k = -1;
      }
      if (k >= 0) { y0 = a.lines[k + 1].top; quebras.push(y0); atoms[i] = { ...a, lines: a.lines.slice(k + 1), top: y0 }; atoms[i].lines = a.lines.slice(k + 1); continue; }
    }
    if (a.top > y0 + 0.5) { y0 = a.top; quebras.push(y0); continue; }
    i++; // átomo maior que a página: deixa passar
  }
  return quebras;
}

export async function gerarPdfPaginado(blocos, saida, ASSETS, { decor = decoracao, final = false } = {}) {
  const A = (f) => 'file://' + path.join(ASSETS, f);
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
@font-face{font-family:"Segoe UI";src:url("${A('segoeui.ttf')}");font-weight:400}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuib.ttf')}");font-weight:700}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuii.ttf')}");font-weight:400;font-style:italic}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuibi.ttf')}");font-weight:700;font-style:italic}
@font-face{font-family:"Segoe UI Semibold";src:url("${A('seguisbi.ttf')}");font-weight:400;font-style:italic}
@page{size:${PAG.w}pt ${PAG.h}pt;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:"Segoe UI";font-size:12pt;color:#000;font-kerning:normal}
.vs{font-size:82%}.l{letter-spacing:.7pt}
#medida{position:absolute;left:-9999pt;top:0;width:${PAG.larg}pt}
#medida .fl{position:static}
${CSS_C}
</style></head><body><div id="medida"><div class="fl" id="fluxo">${blocos}</div></div><div id="paginas"></div></body></html>`;
  fs.writeFileSync(saida.replace(/\.pdf$/, '.html'), html);
  const bw = await chromium.launch(); const pg = await bw.newPage();
  await pg.goto('file://' + path.resolve(saida.replace(/\.pdf$/, '.html'))); await pg.evaluate(() => document.fonts.ready);
  // última linha de cada parágrafo sem compressão de espaços (mesma regra do motor de 1 página)
  await pg.evaluate(() => {
    for (const p of document.querySelectorAll('#fluxo p.par, #fluxo p.na')) {
      const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); const r = document.createRange(); const nos = []; while (tw.nextNode()) nos.push(tw.currentNode);
      let topo = null, ini = null;
      for (const n of nos) for (let k = 0; k < n.length; k++) { r.setStart(n, k); r.setEnd(n, k + 1); const q = r.getClientRects()[0]; if (!q || n.data[k] === '​') continue; if (topo === null || Math.abs(q.top - topo) > 3) { topo = q.top; ini = [n, k]; } }
      if (!ini) continue; const rg = document.createRange();
      const numEl = ini[0].parentElement && ini[0].parentElement.closest('.num,.ck');
      if (numEl) rg.setStartAfter(numEl); else rg.setStart(ini[0], ini[1]);
      rg.setEnd(p, p.childNodes.length);
      const sp = document.createElement('span'); sp.style.wordSpacing = '0pt'; sp.appendChild(rg.extractContents()); rg.insertNode(sp);
    }
  });
  const quebras = await pg.evaluate(paginarNoNavegador, { H: PAG.alturaUtil });
  const N = quebras.length;
  const paginasHtml = await pg.evaluate(({ quebras, H }) => {
    const fl = document.querySelector('#fluxo'); const total = fl.getBoundingClientRect().height * 0.75; const out = [];
    quebras.forEach((y0, k) => {
      const fim = k + 1 < quebras.length ? quebras[k + 1] : total; const h = Math.min(H, fim - y0 + 0.5);
      out.push({ y0, h, html: fl.innerHTML });
    });
    return out;
  }, { quebras, H: PAG.alturaUtil });
  await pg.evaluate(({ paginasHtml, deco }) => {
    const cont = document.querySelector('#paginas');
    paginasHtml.forEach((p, k) => {
      const d = document.createElement('div'); d.className = 'pg';
      d.innerHTML = deco[k] + `<div class="vp" style="height:${p.h}pt"><div class="fl" style="top:${-p.y0}pt">${p.html}</div></div>`;
      cont.appendChild(d);
    });
    document.querySelector('#medida').remove();
  }, { paginasHtml, deco: paginasHtml.map((_, k) => decor(k + 1, N, ASSETS)) });
  await pg.evaluate(() => document.fonts.ready);
  if (final) await salvarHtmlFinal(pg, saida);
  await pg.pdf({ path: saida, preferCSSPageSize: true, printBackground: true });
  await bw.close();
  return { paginas: N, quebras };
}
