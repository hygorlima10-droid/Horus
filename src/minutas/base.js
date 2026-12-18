// Motor de minutas no Worker (portado de docs/poc-minutas/motor.mjs): estilos "F …" do modelo do escritório -> HTML A4 autossuficiente.
// Sem APIs do Node: fontes e imagens entram como data URI (ativos); a hifenização é calculada aqui e o resto (hifenização, última linha, paginação) roda NO NAVEGADOR que imprime (Browser Run),
// por um script embutido no próprio HTML, que marca <body data-pronto="1"> quando termina.
export const P = (emu) => emu / 12700; // EMU -> pt
export const T = (tw) => tw / 20;      // twips -> pt
export const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export const dataExtenso = (x) => `${x.getDate()} de ${MESES[x.getMonth()]} de ${x.getFullYear()}`;

// ---------- texto ----------
// Word quebra linha depois de hífen antes de número; o Chrome não -> espaço de largura zero
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/-(?=\d)/g, '-​');
// versaletes como o Word: maiúscula digitada em corpo cheio; minúscula vira maiúscula a 82%
/* versaletes: letra por letra (o texto é escapado depois de separar as letras; senão o "amp" de "&amp;" virava letras soltas e o nome "Prado & Prado" saía quebrado) */
export const versaletes = (s) => { const cs = Array.from(String(s == null ? '' : s)); return cs.map((c, i) => (/\p{L}/u.test(c) ? (c === c.toUpperCase() ? esc(c) : `<span class="vs">${esc(c.toUpperCase())}</span>`) : (c === '-' && /\d/.test(cs[i + 1] || '') ? '-\u200b' : esc(c)))).join(''); };
export const nome = (s) => `<b class="l">${versaletes(s)}</b>`;      // nome em negrito + versaletes + espaçamento 0,7 pt
export const nomeSL = (s) => `<b>${versaletes(s)}</b>`;                // nome em negrito + versaletes, sem espaçamento entre letras
export const b = (s) => `<b>${esc(s)}</b>`;
export const i = (s) => `<i>${esc(s)}</i>`;
export const l = (s) => `<span class="l">${esc(s)}</span>`;           // trecho com espaçamento entre letras de 0,7 pt

// ---------- blocos (estilos do modelo) ----------
export const B = {
  // F Endereçamento: centralizado, negrito, 10,5 pt, espaçamento 0,7 pt, entrelinha 1,5
  titulo: (t, { tam = 10.5, antes = 0 } = {}) => `<p class="end" style="font-size:${tam}pt;margin-top:${antes}pt;position:relative;top:${tam < 11 ? 1.2 : 0}pt;padding-bottom:${0.5 * 1.3301 * tam}pt">${esc(t)}</p>`,
  // F Título: laranja, negrito, filete acima
  secao: (t, tam = 12) => `<p class="tit" style="font-size:${tam}pt">${esc(t)}</p>`,
  // F Parágrafo (noProof: sem hifenização). L = todo o parágrafo com espaçamento entre letras
  par: (h, { L = false, antes = 0, tam = 11 } = {}) => `<p class="par${L ? ' L' : ''}" style="font-size:${tam}pt;margin-top:${antes}pt">${h}</p>`,
  // parágrafo comum (sem noProof): hifeniza
  txt: (h, { L = true, tam = 11 } = {}) => `<p class="hy${L ? ' L' : ''}" style="font-size:${tam}pt">${h}</p>`,
  clausula: (n, h) => `<p class="par cl"><b class="n">${n}.</b>${h}</p>`,                       // F Cláusula Contrato: "1." laranja
  check: (h) => `<p class="par chk"><svg viewBox="0 0 10 10" width="9" height="9"><path d="M.6 5.6C1.3 5.2 2 6.4 2.9 9 4.3 5.1 6.6 2.4 9.4.8" fill="none" stroke="#CB863F" stroke-width="1.15" stroke-linecap="round"/></svg>${h}</p>`, // F Lista de Check
  vazio: ({ antes = 0, depois = 0 } = {}) => `<p class="vaz" style="margin-top:${antes}pt;margin-bottom:${depois}pt"></p>`,
  // tabela de assinatura (célula 1: filete + rótulo; célula 2: local e data)
  // rótulos: texto ou { nome, sub } (sub = cargo e empresa, em letra menor embaixo do nome: representantes de pessoa jurídica)
  assinatura: (rotulos, local, data) => rotulos.map((r, k) => `<div class="sigt" style="${k ? 'margin-top:6pt' : ''}"><div class="c1"><p>${typeof r === 'string' ? esc(r) : esc(r.nome) + (r.sub ? `<br><span style="font-weight:400;font-size:8.5pt;letter-spacing:0">${esc(r.sub)}</span>` : '')}</p></div><div class="c2">${k ? '' : `<p>${esc(local)}, ${esc(data)}<span class="pt">.</span></p>`}</div></div>`).join(''),
};

/* a barra do rodapé (cinza claro, ponta esquerda arredondada, texto à esquerda): medidas e cores lidas da imagem original do rodapé; Segoe UI a 7,04 pt dá a mesma largura de texto */
export const RODAPE_CSS = `.rodape{background:#F2F2F1;border-radius:12.75pt 0 0 12.75pt;color:#4C4A4A;display:flex;align-items:center;padding-left:17.6pt;overflow:hidden;box-sizing:border-box}
.rodape span{font-family:"Segoe UI";font-size:7.04pt;white-space:pre;display:inline-block;line-height:1}`;
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* a barra do rodapé: com texto do cadastro do escritório desenha a barra e o texto; sem texto usa a imagem original (que já traz um endereço escrito) */
export function barraRodape(A, rodape, { classe = '', estilo = '' } = {}) {
  return rodape
    ? `<div class="${classe ? classe + ' ' : ''}rodape"${estilo ? ` style="${estilo}"` : ''}><span>${escHtml(rodape)}</span></div>`
    : `<img${classe ? ` class="${classe}"` : ''}${estilo ? ` style="${estilo}"` : ''} src="${A('image3.png')}">`;
}
/* roda no navegador: modelos de uma página que não cabem (ex.: pessoa jurídica com vários representantes) continuam numa 2ª página (e 3ª…), com o papel timbrado das páginas seguintes.
   Parágrafos soltos são os átomos; o título de seção fica com o que vem depois; as linhas de assinatura (e a data, que está na 1ª linha) vão juntas. */
export function paginarSeExceder({ H, deco }) {
  const pag1 = document.querySelector('.pag'), c1 = pag1 && pag1.querySelector('.corpo'); if (!c1) return;
  const px = H / 0.75, paginas = [pag1];
  let corpo = c1;
  for (let guarda = 0; guarda < 4; guarda++) {
    const bl = [...corpo.children]; if (bl.length < 2) break;
    const lim = corpo.getBoundingClientRect().top + px;
    let i = bl.findIndex((el) => el.getBoundingClientRect().bottom > lim + 0.5); if (i <= 0) break;
    while (i > 0 && bl[i - 1].classList.contains('tit')) i--;                       // título de seção não fica sozinho no fim da página
    if (bl[i].classList.contains('sigt') || (i > 0 && bl[i - 1].classList.contains('sigt'))) while (i > 0 && bl[i - 1].classList.contains('sigt')) i--;   // assinaturas juntas
    if (i <= 0) break;
    const nova = document.createElement('div'); nova.className = 'pag'; nova.innerHTML = '<div class="corpo"></div>';
    const proximo = nova.querySelector('.corpo'); for (const el of bl.slice(i)) proximo.appendChild(el);
    paginas[paginas.length - 1].after(nova); paginas.push(nova); corpo = proximo;
  }
  if (paginas.length < 2) return;
  const N = paginas.length;
  document.documentElement.style.height = 'auto'; document.body.style.height = 'auto'; document.body.style.overflow = 'visible';
  paginas.forEach((p, k) => {
    p.style.position = 'relative'; p.style.pageBreakAfter = 'always'; p.style.breakAfter = 'page';
    if (k > 0) p.insertAdjacentHTML('afterbegin', deco.split('{{K}}').join(String(k + 1)).split('{{N}}').join(String(N)));
  });
}
/* roda no navegador: se o texto do rodapé não couber na barra, reduz a letra aos poucos (até 4,5 pt) */
export function ajustarRodape() {
  document.querySelectorAll('.rodape').forEach((r) => {
    const t = r.firstElementChild; if (!t) return;
    let px = parseFloat(getComputedStyle(t).fontSize); const lim = r.clientWidth - parseFloat(getComputedStyle(r).paddingLeft) - 12; let n = 0;
    while (t.scrollWidth > lim && px > 6 && n++ < 80) { px -= 0.1; t.style.fontSize = px + 'px'; }
  });
}
export const CSS = `
@page{size:595.32pt 841.92pt;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:595.32pt;height:841.92pt;background:#fff}
body{position:relative;font-family:"Segoe UI";font-size:11pt;color:#000;overflow:hidden;font-kerning:normal}
.pag{position:absolute;left:0;top:0;width:595.32pt;height:841.92pt;overflow:hidden}
.corpo{position:absolute;left:${T(1928)}pt;top:${T(1701)}pt;width:${T(11906 - 1928 * 2)}pt;hyphens:manual}
p{line-height:1.3301}
.vs{font-size:82%}
.l{letter-spacing:.7pt}
.end{text-align:center;font-weight:700;letter-spacing:.7pt}
.tit{border-top:.5pt solid #CB863F;padding-top:10pt;margin-top:${T(240)}pt;margin-bottom:${T(120)}pt;color:#CB863F;font-weight:700}
.par{text-align:justify;margin-bottom:${T(240)}pt;word-spacing:-0.8pt}
.par.L{letter-spacing:.7pt;word-spacing:-1.0pt}
.hy.L{letter-spacing:.7pt;word-spacing:-1.0pt}
.hy{text-align:justify;word-spacing:-1.0pt}
.vaz{height:${1.3301 * 11}pt}
.cl{position:relative;padding-left:18pt}.cl .n{position:absolute;left:0;color:#CB863F;letter-spacing:0}
.chk{position:relative;padding-left:${T(342)}pt;font-size:10pt;margin-bottom:0}.chk svg{position:absolute;left:-.9pt;top:3.2pt}
.sigt{display:flex;gap:${T(198)}pt;padding:${T(198)}pt;width:${T(11906 - 1928 * 2)}pt;margin-top:0}
.sigt .c1{width:${T(3921)}pt;padding:0 5.4pt}.sigt .c2{width:${T(3535)}pt;padding:0 5.4pt}
.sigt .c1 p{text-align:center;font-weight:700;font-size:10.5pt;border-top:.5pt solid #595959;padding-top:10pt}
.sigt .c2 p{text-align:center;font-size:10pt}.sigt .pt{font-size:12pt}
.ass{position:relative;text-align:center;font-weight:700;letter-spacing:.7pt}
.ass i{position:absolute;left:50%;margin-left:${-P(3013710) / 2}pt;top:8.5pt;width:${P(3013710)}pt;border-top:.5pt solid #000}
/* papel timbrado da 1ª página (geometria lida de header2.xml e footer2.xml) */
.logo{position:absolute;left:${T(1928)}pt;top:${T(709) + P(-214850)}pt;width:${P(1084194)}pt;height:${P(779765)}pt}
.fio{position:absolute;left:${T(1928) + P(-405296)}pt;top:${T(709) + P(-4942)}pt;width:${P(421419)}pt;height:1pt;overflow:visible}
.col{position:absolute;left:${T(1928) + P(-716280)}pt;top:${T(709) + P(14605)}pt}
.barra{position:absolute;left:${T(1928) + P(-270344)}pt;width:${P(6887210)}pt;height:${P(323850)}pt;bottom:11.75pt}
${RODAPE_CSS}
.fio2{position:absolute;left:${T(1928) + P(-427990)}pt;width:${P(2381885)}pt;height:1pt;bottom:27.3pt;overflow:visible}
`;

// ---------- fontes ----------
export const FONTES_CSS = (A) => `
@font-face{font-family:"Segoe UI";src:url("${A('segoeui.ttf')}");font-weight:400}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuib.ttf')}");font-weight:700}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuii.ttf')}");font-weight:400;font-style:italic}
@font-face{font-family:"Segoe UI";src:url("${A('segoeuibi.ttf')}");font-weight:700;font-style:italic}
@font-face{font-family:"Segoe UI Semibold";src:url("${A('seguisbi.ttf')}");font-weight:400;font-style:italic}`;

// ---------- 1 página (declaração, procurações) ----------
export function paginaUnica(corpo, A, script, rodape) {
  const cw = P(321310), ch = P(9870440), r = cw * 1.00197;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${FONTES_CSS(A)}
${CSS}</style></head><body><div class="pag">
<img class="logo" src="${A('image2.png')}">
<svg class="fio"><line x1="0" y1="0" x2="${P(421419)}" y2="0" stroke="#CB863F" stroke-width=".5"/></svg>
<svg class="col" width="${cw}pt" height="${ch}pt" viewBox="0 0 ${cw} ${ch}" style="overflow:visible"><path fill="none" stroke="#CB863F" stroke-width=".5" d="M ${cw},0 A ${cw},${r} 0 0 0 0,${r} L 0,${ch - r} A ${cw},${r} 0 0 0 ${cw},${ch}"/></svg>
<svg class="fio2"><line x1="0" y1="0" x2="${P(2381885)}" y2="0" stroke="#CB863F" stroke-width=".5"/></svg>
${barraRodape(A, rodape, { classe: 'barra' })}<!-- a linha fica ATRÁS da barra, como no Word -->
<div class="corpo">${corpo}</div></div><script>${script}</script></body></html>`;
}

// palavras dos parágrafos que hifenizam (.hy): o dicionário vai para o navegador
export function dicionarioHifen(html, hifenizar) {
  const palavras = new Set();
  for (const m of html.matchAll(/<p class="hy[^"]*"[^>]*>([\s\S]*?)<\/p>/g)) for (const w of m[1].replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').split(/\s+/)) if (w) palavras.add(w);
  const dic = {};
  for (const w of palavras) { const h = hifenizar(w); if (h !== w) dic[w] = h; }
  return dic;
}

// ---------- passo no navegador: hifenização estilo Word (só .hy), última linha sem compressão de espaços (.hy e .par) ----------
export function posProcessarNoNavegador({ dic, zona, maxSeg }) {
  // última linha: o negativo de word-spacing só serve para a quebra; a linha final volta ao natural
  const ultimaLinha = (p) => {
    const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); const r = document.createRange();
    let topo = null, ini = null;
    const nos = []; while (tw.nextNode()) nos.push(tw.currentNode);
    for (const n of nos) for (let k = 0; k < n.length; k++) {
      r.setStart(n, k); r.setEnd(n, k + 1); const q = r.getClientRects()[0]; if (!q || n.data[k] === '​') continue;
      if (topo === null || Math.abs(q.top - topo) > 3) { topo = q.top; ini = [n, k]; }
    }
    if (!ini) return;
    const [n, k] = ini; const rg = document.createRange(); rg.setStart(n, k); rg.setEnd(p, p.childNodes.length);
    const sp = document.createElement('span'); sp.style.wordSpacing = '0pt'; sp.appendChild(rg.extractContents()); rg.insertNode(sp);
  };
  for (const p of document.querySelectorAll('.hy')) {
    const alvo = []; const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); while (tw.nextNode()) alvo.push(tw.currentNode);
    for (const n of alvo) {
      const partes = n.textContent.match(/\S+\s*|\s+/g) || []; const f = document.createDocumentFragment();
      for (const t of partes) { const sp = document.createElement('span'); sp.className = 'w'; sp.textContent = t; f.appendChild(sp); }
      n.replaceWith(f);
    }
    const ws = () => [...p.querySelectorAll('.w')];
    const medir = () => { const dir = p.getBoundingClientRect().right; const linhas = []; let topo = null;
      for (const w of ws()) { const r = w.getBoundingClientRect(); if (topo === null || Math.abs(r.top - topo) > 3) { linhas.push([]); topo = r.top; } linhas[linhas.length - 1].push(w); }
      return { dir, linhas }; };
    p.style.textAlign = 'left';
    let mudou = true, voltas = 0;
    while (mudou && voltas++ < 60) {
      mudou = false; const { dir, linhas } = medir(); let seguidos = 0;
      for (let li = 0; li < linhas.length - 1; li++) {
        const ult = linhas[li][linhas[li].length - 1]; const prox = linhas[li + 1][0];
        if (/­$|-\s*$/.test(ult.textContent.replace(/​/g, ''))) { seguidos++; continue; }
        const rr = document.createRange(); rr.selectNodeContents(ult); const sobra = (dir - rr.getBoundingClientRect().right) * 0.75;
        const pal = prox.textContent.trim(); const h = dic[pal];
        if (sobra > zona && h && seguidos < maxSeg) {
          const ped = h.split('­'); let melhor = null;
          for (let k = ped.length - 1; k >= 1; k--) {
            const pre = ped.slice(0, k).join('');
            if (pre.length < 2 || ped.slice(k).join('').replace(/[^\p{L}]/gu, '').length < 3) continue;
            const tmp = document.createElement('span'); const cs = getComputedStyle(prox);
            tmp.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden'; tmp.style.font = cs.font; tmp.style.letterSpacing = cs.letterSpacing; tmp.textContent = pre + '-'; p.appendChild(tmp);
            const wpre = tmp.getBoundingClientRect().width * 0.75; tmp.remove();
            if (wpre + 3 <= sobra) { melhor = k; break; }
          }
          if (melhor) { prox.textContent = ped.slice(0, melhor).join('') + '­' + ped.slice(melhor).join('') + prox.textContent.slice(pal.length); mudou = true; seguidos++; break; }
        } else seguidos = 0;
      }
    }
    p.style.textAlign = '';
    const { linhas } = medir(); for (const w of linhas[linhas.length - 1]) w.style.wordSpacing = '0pt';
  }
  for (const p of document.querySelectorAll('.par')) ultimaLinha(p);
}

/* roda no navegador: procuração numa página só. Se o texto não cabe, a letra diminui aos poucos (de 11 pt até no mínimo `minPt`, 9 pt como no Word); nada abaixo de `minPt`
   (o que já era menor, como o rodapé das assinaturas, não muda). Formatação, cores, filetes e proporções continuam as mesmas; só o tamanho do texto muda.
   Último recurso, se nem em 9 pt couber: os espaços entre os blocos diminuem até 25%; depois, excepcionalmente, a letra desce até 8 pt (extrPt); se ainda assim não couber, a procuração segue em mais de uma página com 9 pt (paginarSeExceder).
   A hifenização e o acerto das últimas linhas (posProcessar) mudam a altura do texto, então cada tentativa de tamanho passa por eles e se mede o resultado de verdade. */
export function ajustarEPosProcessar(cfg, posProcessar) {
  const { H, minPt } = cfg, extrPt = cfg.extrPt || minPt;   // extrPt: último recurso, só quando nem em 9 pt com os espaços no mínimo cabe
  let piso = minPt;   // menor tamanho que a tentativa atual pode usar
  const corpo = document.querySelector('.corpo');
  if (!corpo) { posProcessar(cfg); return; }
  const alvo = H / 0.75;   // altura útil em px
  const cabe = () => corpo.getBoundingClientRect().height <= alvo - 0.5;
  const html0 = corpo.innerHTML;
  // tamanhos originais, lidos uma vez (em pt), na ordem dos elementos
  const sel = 'p, .pt';
  const orig = [...corpo.querySelectorAll(sel)].map((e) => parseFloat(getComputedStyle(e).fontSize) * 0.75);
  const corpoPt = Math.max(...orig.filter((f) => f <= 11.01), 11);
  const espOrig = [...corpo.querySelectorAll('p, .sigt')].map((e) => { const c = getComputedStyle(e); return { mt: parseFloat(c.marginTop), mb: parseFloat(c.marginBottom), h: e.classList.contains('vaz') ? parseFloat(c.height) : null, pt: parseFloat(c.paddingTop), pb: parseFloat(c.paddingBottom) }; });
  const tentar = (k, f) => {
    corpo.innerHTML = html0;
    if (k < 1) [...corpo.querySelectorAll(sel)].forEach((e, i) => { e.style.fontSize = Math.max(Math.min(orig[i], piso), orig[i] * k).toFixed(3) + 'pt'; });
    if (f < 1) [...corpo.querySelectorAll('p, .sigt')].forEach((e, i) => { const x = espOrig[i]; e.style.marginTop = (x.mt * f) + 'px'; e.style.marginBottom = (x.mb * f) + 'px'; if (x.h != null) e.style.height = (x.h * f) + 'px'; if (e.classList.contains('sigt')) { e.style.paddingTop = (x.pt * f) + 'px'; e.style.paddingBottom = (x.pb * f) + 'px'; } });
    posProcessar(cfg);
    document.body.setAttribute('data-fonte-pt', (corpoPt * k > piso ? corpoPt * k : Math.max(piso, corpoPt * k)).toFixed(2));
    return cabe();
  };
  if (tentar(1, 1)) { document.body.setAttribute('data-fonte-pt', '11'); return; }
  const kmin = minPt / corpoPt;
  const busca = (a, b, f2) => { let lo = a, hi = b; for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (f2(mid)) lo = mid; else hi = mid; } return lo; };
  if (tentar(kmin, 1)) { const k = busca(kmin, 1, (m) => tentar(m, 1)); tentar(k, 1); if (!cabe()) tentar(kmin, 1); return; }
  document.body.setAttribute('data-fonte-pt', String(minPt));
  if (tentar(kmin, 0.25)) { const f = busca(0.25, 1, (m) => tentar(kmin, m)); tentar(kmin, f); if (!cabe()) tentar(kmin, 0.25); return; }
  // exceção (pedido do proprietário, 5/12/2026): a letra pode ir abaixo de 9 pt, até no mínimo extrPt (8 pt), com os espaços já no mínimo; depois os espaços voltam a crescer até onde couber
  if (extrPt < minPt) {
    piso = extrPt; const k8 = extrPt / corpoPt;
    if (tentar(k8, 0.25)) { const k = busca(k8, kmin, (m) => tentar(m, 0.25)); const f = busca(0.25, 1, (m) => tentar(k, m)); tentar(k, f); if (!cabe()) tentar(k, 0.25); return; }
  }
  // nem em 8 pt cabe: segue para a página seguinte, com a letra normal de 9 pt e os espaços de sempre
  piso = minPt; tentar(kmin, 1); document.body.setAttribute('data-fonte-pt', String(minPt));
}

// o script que roda na página: espera as fontes, pós-processa e avisa que está pronto
/* o empacotador do Worker (esbuild) injeta __name(...) nas funções; na página ele não existe, então os scripts embutidos definem um neutro */
export const NOME_NEUTRO = 'var __name=function(t){return t};';
export const scriptUnica = (dic, deco, H, umaPagina = false) => `${NOME_NEUTRO}(async()=>{await document.fonts.ready;${umaPagina ? `(${ajustarEPosProcessar.toString()})(${JSON.stringify({ dic, zona: 30, maxSeg: 3, H, minPt: 9, extrPt: 8 })}, ${posProcessarNoNavegador.toString()});` : `(${posProcessarNoNavegador.toString()})(${JSON.stringify({ dic, zona: 30, maxSeg: 3 })});`}(${paginarSeExceder.toString()})(${JSON.stringify({ H, deco })});(${ajustarRodape.toString()})();document.body.setAttribute('data-pronto','1');})();`;
