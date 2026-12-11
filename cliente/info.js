/* "i" ÚNICO do app (10/12, decisão do proprietário: legenda que ensina a usar vira um "i" com bolha; nada de texto fixo na tela).
   Regra de bolso: texto que carrega dado (valor, data, nome, contagem) FICA; texto que ensina a usar vira "i"; texto que repete o título SOME.
   Como usar numa tela nova:  titulo + infoHtml('Explicação curta.')                       (botão "i" pronto)
   Numa tela antiga (já tem a legenda como elemento):  infoAplicar(elementoDaLegenda, elementoOndeFicaOI)   (esconde a legenda e põe o "i")
   Visual = o `.info-btn` já existente (círculo âmbar com "i", 24 px, área de toque confortável); a bolha abre ao tocar/clicar e fecha ao tocar fora, Esc, rolar ou girar a tela.
   As duas versões antigas (Finanças `aplicarInfoFin` e Obra `data-ob-info`) usam o mesmo botão e a mesma bolha. Guarda: test/info.test.mjs. */
var II_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" opacity=".16"/><path d="M12 11v6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="7.4" r="1.4" fill="currentColor"/></svg>';
var iiAberto = null;   /* { btn, bolha } */
var iiSeq = 0;
function infoHtml(html, rotulo, dentroDeBotao){
  /* html = texto da bolha (pode ter <b>, <br>, <ol>); quem chama escapa o que veio do usuário.
     dentroDeBotao = true quando o "i" fica dentro de OUTRO botão (ex.: cartão clicável): um botão dentro de botão quebra a página, então vira <span role="button"> */
  var tag = dentroDeBotao ? 'span role="button" tabindex="0"' : 'button type="button"';
  return '<' + tag + ' class="info-btn" data-info-txt="' + escapeHtml(String(html == null ? '' : html)) + '" aria-expanded="false" aria-label="' + escapeHtml(rotulo || 'Mais informações') + '">' + II_SVG + '</' + (dentroDeBotao ? 'span' : 'button') + '>';
}
function infoFechar(){
  if (!iiAberto) return;
  try { iiAberto.btn.setAttribute('aria-expanded', 'false'); iiAberto.btn.removeAttribute('aria-describedby'); } catch (e) {}
  if (iiAberto.bolha.parentNode) iiAberto.bolha.parentNode.removeChild(iiAberto.bolha);
  iiAberto = null;
}
function infoConteudo(btn){
  if (btn.__infoNota && btn.__infoNota.innerHTML) return btn.__infoNota.innerHTML;
  var t = btn.getAttribute('data-info-txt');
  if (t != null) return t;
  var k = btn.getAttribute('data-info-btn');   /* ponte: notas de Finanças (aplicarInfoFin) */
  if (k != null){
    var g = btn.closest('[data-info-id]');
    if (g) return Array.prototype.map.call(g.querySelectorAll('.info-nota[data-info-grupo="' + k + '"]'), function(n){ return '<div>' + n.innerHTML + '</div>'; }).join('');
  }
  if (btn.hasAttribute('data-ob-info')){   /* ponte: nota da Construção */
    var bl = btn.closest('.financeiro-bloco'), n2 = bl && bl.querySelector('[data-ob-nota]');
    if (n2) return n2.innerHTML;
  }
  return '';
}
function infoPosicionar(btn, d){
  d.style.left = '0px'; d.style.top = '0px'; d.classList.remove('acima');
  var r = btn.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  var cx = r.left + r.width / 2, x = Math.min(Math.max(8, cx - 24), Math.max(8, vw - w - 8));
  var y = r.bottom + 9;
  if (y + h > vh - 8 && r.top - 9 - h > 8){ y = r.top - 9 - h; d.classList.add('acima'); }
  d.style.left = x + 'px'; d.style.top = Math.max(8, y) + 'px';
  d.style.setProperty('--seta', Math.max(10, Math.min(w - 22, cx - x - 5)) + 'px');
}
function infoAbrir(btn){
  var abriaEsta = iiAberto && iiAberto.btn === btn;
  infoFechar();
  if (abriaEsta) return;
  var html = infoConteudo(btn);
  if (!html) return;
  var d = document.createElement('div');
  d.className = 'info-bolha'; d.id = 'iiBolha' + (++iiSeq); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', btn.getAttribute('aria-label') || 'Mais informações');
  d.innerHTML = html;
  document.body.appendChild(d);
  btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-describedby', d.id);
  iiAberto = { btn: btn, bolha: d };
  infoPosicionar(btn, d);
}
function infoAplicar(nota, ancora, rotulo){
  /* tela antiga: esconde a legenda `nota` (continua no HTML) e põe um "i" no fim de `ancora` com o mesmo texto */
  if (!nota || !ancora || nota.__infoFeito) return null;
  nota.__infoFeito = true; nota.classList.add('ii-oculta');
  var tmp = document.createElement('span'); tmp.innerHTML = infoHtml('', rotulo);
  var b = tmp.firstChild; b.removeAttribute('data-info-txt'); b.__infoNota = nota;
  ancora.appendChild(b);
  return b;
}
(function(){
  var st = document.createElement('style');
  st.textContent =
    '.ii-oculta{display:none!important}' +
    '.info-bolha{position:fixed;z-index:9000;box-sizing:border-box;width:max-content;max-width:min(320px,calc(100vw - 16px));background:var(--surface);color:var(--ink);border:1px solid var(--border);box-shadow:var(--shadow);border-radius:12px;padding:11px 13px;font-size:var(--t3);line-height:1.45;font-weight:400;text-transform:none;letter-spacing:0;text-align:left}' +
    '.info-bolha:before{content:"";position:absolute;top:-6px;left:var(--seta,14px);width:10px;height:10px;background:var(--surface);border-left:1px solid var(--border);border-top:1px solid var(--border);transform:rotate(45deg)}' +
    '.info-bolha.acima:before{top:auto;bottom:-6px;transform:rotate(225deg)}' +
    '.info-bolha ol,.info-bolha ul{margin:6px 0 0 18px;padding:0}.info-bolha li{margin:3px 0}.info-bolha div+div{margin-top:6px}' +
    /* área de toque de 36 px (regra do app) sem aumentar o desenho: as margens negativas devolvem o espaço */
    '.info-btn{width:36px;height:36px;min-width:36px;margin:-6px -6px -6px 2px}.info-btn svg{width:22px;height:22px}' +
    '.info-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}';
  document.head.appendChild(st);
  document.addEventListener('click', function(ev){
    var t = ev.target;
    var b = t && t.closest ? t.closest('.info-btn') : null;
    if (b){ ev.stopPropagation(); ev.preventDefault(); infoAbrir(b); return; }
    if (iiAberto && !(t.closest && t.closest('.info-bolha'))) infoFechar();
  }, true);
  document.addEventListener('keydown', function(ev){
    if (ev.key === 'Escape' && iiAberto){ var b = iiAberto.btn; infoFechar(); try { b.focus(); } catch (e) {} return; }
    var t = ev.target;
    if ((ev.key === 'Enter' || ev.key === ' ') && t && t.classList && t.classList.contains('info-btn') && t.tagName !== 'BUTTON'){ ev.preventDefault(); ev.stopPropagation(); infoAbrir(t); }
  }, true);
  window.addEventListener('resize', infoFechar);
  window.addEventListener('scroll', function(ev){ if (iiAberto && !(ev.target && ev.target.closest && ev.target.closest('.info-bolha'))) infoFechar(); }, true);
})();
/* M4/M5 (11/12): marque a legenda com o atributo data-ii e ela vira "i" sozinha, no título que vem antes dela (irmão anterior que seja título/rótulo, ou o título da seção).
   Sem título por perto a legenda continua à vista (nunca some sem "i"). Funciona também em telas que se redesenham: um observador cuida das legendas novas. */
var II_TITULO = '.pb-sec-t,.fsec-t,.md-k,.mf-t,legend,label,h1,h2,h3,h4,.msub,.sec-t';
function infoLegendas(raiz){
  Array.prototype.forEach.call((raiz || document).querySelectorAll('[data-ii]'), function(n){
    if (n.__infoFeito) return;
    var anc = null, p = n.previousElementSibling;
    while (p && !anc){ if (p.matches && p.matches(II_TITULO)) anc = p; else if (p.querySelector && p.children.length <= 2) anc = p.querySelector(II_TITULO); p = anc ? null : p.previousElementSibling; }
    if (!anc){ var sec = n.closest('.pb-sec,.fsec,.field,.modal'); if (sec){ anc = sec.querySelector(':scope > ' + II_TITULO.split(',').join(', :scope > ')) || sec.querySelector(II_TITULO); } }
    if (anc && !anc.contains(n)) infoAplicar(n, anc, n.getAttribute('data-ii') || undefined);
  });
}
(function(){
  var agendado = false;
  function roda(){ agendado = false; try { infoLegendas(document); } catch (e) {} }
  var obs = new MutationObserver(function(ms){
    if (agendado) return;
    for (var i = 0; i < ms.length; i++){ var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++){ var n = a[j]; if (n.nodeType === 1 && (n.hasAttribute('data-ii') || (n.querySelector && n.querySelector('[data-ii]')))){ agendado = true; (window.requestAnimationFrame || setTimeout)(roda); return; } } }
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
})();
window.infoLegendas = infoLegendas;
window.infoHtml = infoHtml; window.infoAplicar = infoAplicar; window.infoFechar = infoFechar;   /* para testes e para os outros módulos */
