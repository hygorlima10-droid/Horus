// Verificador de layout (não é um teste: é usado pelos testes de tela). Roda DENTRO da página e devolve a lista de problemas de desenho de uma região:
//  - rolagem lateral da página inteira; itens fora da tela (à direita ou à esquerda);
//  - texto cortado (caixa com overflow escondido e conteúdo maior que a caixa) em botões, rótulos, títulos e textos;
//  - alvo de toque pequeno (botão, campo, link ou resumo com menos de `minToque` px de altura; links de texto, com menos de 24);
//  - botões ou campos que se sobrepõem;
//  - texto espremido (coluna estreita demais: muitas linhas numa caixa estreita);
//  - campo ou botão maior que a largura útil da região.
// uso:  const p = await auditar(page, '#overlayMn .modal', { celular: true });  →  [] quando está tudo certo
export async function auditar(page, regiao, { celular = false, ignorar = [] } = {}) {
  return page.evaluate(({ regiao, celular, ignorar }) => {
    const raiz = document.querySelector(regiao); if (!raiz) return [{ tipo: 'região', desc: 'não achei ' + regiao }];
    const vw = window.innerWidth, minToque = celular ? 36 : 30, out = [];
    const fechado = (e) => { for (let a = e.parentElement; a; a = a.parentElement) { if (a.tagName === 'DETAILS' && !a.open) { const sm = [...a.children].find((c) => c.tagName === 'SUMMARY'); if (!(sm && sm.contains(e))) return true; } } return false; };
    const visivel = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0' && !e.closest('[hidden]') && !fechado(e); };
    /* parte do elemento que aparece de fato (recortada pelas caixas com rolagem ou overflow escondido) */
    const recorte = (e) => { const r = e.getBoundingClientRect(); let L = r.left, T = r.top, R = r.right, B = r.bottom; for (let a = e.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const q = a.getBoundingClientRect(); if (cs.overflowX !== 'visible') { L = Math.max(L, q.left); R = Math.min(R, q.right); } if (cs.overflowY !== 'visible') { T = Math.max(T, q.top); B = Math.min(B, q.bottom); } } } return { left: L, top: T, right: R, bottom: B, width: Math.max(0, R - L), height: Math.max(0, B - T) }; };
    const nome = (e) => { const t = (e.getAttribute('data-mna') || e.getAttribute('data-mnt') || e.getAttribute('data-au-a') || e.getAttribute('data-au') || e.getAttribute('data-cpj') || e.id || e.className || e.tagName).toString().slice(0, 40); return e.tagName.toLowerCase() + '[' + t + '] "' + (e.textContent || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 40) + '"'; };
    const rolagemH = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if ((o === 'auto' || o === 'scroll') && a.scrollWidth > a.clientWidth + 1) return true; } return false; };
    const lista = [...raiz.querySelectorAll('*')].filter((e) => visivel(e) && !ignorar.some((s) => e.matches(s) || e.closest(s)) && !['SCRIPT', 'STYLE', 'OPTION', 'DATALIST', 'path', 'line', 'svg', 'use', 'circle', 'rect', 'polyline', 'g'].includes(e.tagName) && !(e instanceof SVGElement));
    if (document.documentElement.scrollWidth > vw + 1) out.push({ tipo: 'rolagem lateral', desc: 'a página tem ' + document.documentElement.scrollWidth + ' px de largura para uma tela de ' + vw });
    const rr = raiz.getBoundingClientRect();
    for (const e of lista) {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if ((r.right > vw + 1 || r.left < -1) && !rolagemH(e) && cs.position !== 'fixed') out.push({ tipo: 'fora da tela', desc: nome(e), medida: Math.round(r.left) + '→' + Math.round(r.right) + ' de ' + vw });
      if (['BUTTON', 'A', 'LABEL', 'SPAN', 'B', 'SMALL', 'P', 'H1', 'H2', 'H3', 'H4', 'LI', 'SUMMARY'].includes(e.tagName) && (cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && e.scrollWidth > e.clientWidth + 2 && e.children.length === 0) out.push({ tipo: 'texto cortado', desc: nome(e), medida: e.scrollWidth + ' > ' + e.clientWidth });
      const inter = ['BUTTON', 'SELECT', 'TEXTAREA', 'SUMMARY'].includes(e.tagName) || (e.tagName === 'INPUT' && !['hidden', 'checkbox', 'radio', 'file'].includes(e.type)) || (e.tagName === 'A' && e.hasAttribute('href'));
      if (inter) {
        const textoLink = e.classList.contains('btn-text') || (e.tagName === 'BUTTON' && cs.textDecorationLine.includes('underline') && !e.classList.contains('btn')) || (e.tagName === 'A' && !e.classList.contains('btn'));
        const lim = textoLink ? 24 : minToque;
        if (r.height < lim - 0.5) out.push({ tipo: 'toque pequeno', desc: nome(e), medida: Math.round(r.height) + ' px (mín. ' + lim + ')' });
        if (r.width < 28) out.push({ tipo: 'toque estreito', desc: nome(e), medida: Math.round(r.width) + ' px' });
        if (r.width > rr.width + 2 && !rolagemH(e)) out.push({ tipo: 'maior que a região', desc: nome(e), medida: Math.round(r.width) + ' > ' + Math.round(rr.width) });
        else if (r.right > rr.right + 1 && !rolagemH(e) && cs.position !== 'fixed') out.push({ tipo: 'passa da borda da região', desc: nome(e), medida: Math.round(r.right) + ' > ' + Math.round(rr.right) });
      }
      { const pai = e.parentElement; if (pai && ['BUTTON', 'A'].includes(e.tagName) && pai.matches('.f-rod-in, .pb-acts, .lc-acts')) { const q = pai.getBoundingClientRect(); if (r.right > q.right + 1 || r.left < q.left - 1) out.push({ tipo: 'passa da barra de botões', desc: nome(e), medida: Math.round(r.left) + '→' + Math.round(r.right) + ' em ' + Math.round(q.left) + '→' + Math.round(q.right) }); } }
      const txt = (e.textContent || '').trim();
      if (e.children.length === 0 && txt.length > 24 && r.width > 0) {
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3, linhas = r.height / lh;
        if (r.width < 110 && linhas > 3.5) out.push({ tipo: 'texto espremido', desc: nome(e), medida: Math.round(r.width) + ' px de largura, ~' + Math.round(linhas) + ' linhas' });
      }
    }
    // botões e campos que se sobrepõem (só os que não estão um dentro do outro)
    const alvos = lista.filter((e) => ['BUTTON', 'SELECT', 'TEXTAREA'].includes(e.tagName) || (e.tagName === 'INPUT' && !['hidden', 'checkbox', 'radio', 'file'].includes(e.type)) || (e.tagName === 'A' && e.classList.contains('btn')));
    for (let i = 0; i < alvos.length; i++) for (let j = i + 1; j < alvos.length; j++) {
      const a = alvos[i], b = alvos[j]; if (a.contains(b) || b.contains(a)) continue;
      if (a.closest('.f-rod-in') !== b.closest('.f-rod-in')) continue; /* rodapé fixo da folha: o conteúdo rola por baixo dele */
      const x = recorte(a), y = recorte(b), w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
      if (w > 4 && h > 4 && (w * h) / Math.min(x.width * x.height, y.width * y.height) > 0.2) out.push({ tipo: 'sobreposição', desc: nome(a) + ' × ' + nome(b), medida: Math.round(w) + 'x' + Math.round(h) });
    }
    return out;
  }, { regiao, celular, ignorar });
}
/* confere e imprime; devolve true se está tudo certo */
export function relatar(check, rotulo, problemas) {
  const unicos = []; const vistos = new Set(); for (const p of problemas) { const k = p.tipo + '|' + p.desc; if (!vistos.has(k)) { vistos.add(k); unicos.push(p); } }
  check(unicos.length === 0, rotulo + (unicos.length ? ' — ' + unicos.length + ' problema(s): ' + unicos.slice(0, 6).map((p) => p.tipo + ': ' + p.desc + (p.medida ? ' (' + p.medida + ')' : '')).join(' | ') : ''));
  return unicos.length === 0;
}
