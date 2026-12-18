/* ============================================================
   VISUALIZADOR DE ARQUIVOS (prefixo vz) — "Conferir": abre o documento DENTRO do app (sem baixar e sem sair para outra aba).
   Foto (com zoom), PDF (páginas desenhadas pelo pdf.js, com zoom), vídeo e áudio (pula para o meio), Word (.docx, o mesmo leitor das petições) e texto.
   Planilhas e formatos que o navegador não mostra: aviso + botão Baixar. Setas (‹ ›) passam para o documento anterior/seguinte da lista;
   Esc ou o "voltar" do celular fecham. O arquivo vem de /api/documentos/<id>/arquivo (mesma sessão; vídeo/áudio usam Range, então pulam sem baixar tudo).
   Uso: vzAbrir(lista, indice)  — lista = documentos como a ficha os recebe do servidor ({ id, nome, tipo, tam }).
   ============================================================ */
var vzS = { lista: [], i: 0, zoom: 1, tok: 0, pdf: null, obs: null, hist: false };
function vzPodeVer(d){ return !!d && /^(pdf|jpeg|png|gif|webp|heic|mp4|mov|3gp|webm|mp3|m4a|wav|ogg|docx|txt|csv)$/.test(d.tipo); }
function vzUrl(d, baixar){ return '/api/documentos/' + encodeURIComponent(d.id) + '/arquivo' + (baixar ? '?baixar=1' : ''); }
function vzEl(id){ return document.getElementById(id); }
function vzDoc(){ return vzS.lista[vzS.i] || null; }
function vzBaixar(d){
  var a = document.createElement('a'); a.href = vzUrl(d, true); a.download = d.nome || 'arquivo'; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click(); setTimeout(function(){ if (a.parentNode) a.parentNode.removeChild(a); }, 500);
}
function vzCss(){
  if (vzEl('vzCss')) return;
  var st = document.createElement('style'); st.id = 'vzCss';
  st.textContent =
    '.vz{position:fixed;inset:0;z-index:8500;display:flex;flex-direction:column;background:var(--bg,#f3f4f6);color:var(--ink)}' +
    '.vz-top{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;background:var(--surface);border-bottom:1px solid var(--border)}' +
    '.vz-nm{flex:1;min-width:0}.vz-nm b{display:block;font-size:var(--t4);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vz-nm small{display:block;color:var(--ink-soft);font-size:var(--t2)}' +
    '.vz-ac{display:flex;align-items:center;gap:6px;flex:0 0 auto}.vz-ac button{min-height:40px;min-width:40px;border:1px solid var(--border);background:var(--surface);color:var(--ink);border-radius:12px;font-size:var(--t3);font-weight:600;padding:0 12px;cursor:pointer}' +
    '.vz-ac button.vz-x{font-size:22px;line-height:1;padding:0}' +
    '.vz-corpo{position:relative;flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;text-align:center;padding:8px 8px calc(72px + env(safe-area-inset-bottom))}' +
    '.vz-msg{margin:40px auto;max-width:360px;color:var(--ink-soft);font-size:var(--t4);line-height:1.5;text-align:center}.vz-msg .btn{margin-top:14px}' +
    '.vz-img img{display:block;margin:0 auto;max-width:100%;border-radius:6px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.18);touch-action:pan-x pan-y pinch-zoom}.vz-img.z img{max-width:none;max-height:none}' +
    '.vz-pg{display:block;margin:0 auto 10px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.18);border-radius:4px;overflow:hidden}.vz-pg canvas{display:block}' +
    '.vz-corpo video{max-width:100%;max-height:100%;border-radius:8px;background:#000}.vz-corpo audio{width:100%;max-width:520px;margin-top:40px}' +
    '.vz-txt{display:block;margin:0 auto;max-width:900px;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;font:var(--t3)/1.5 ui-monospace,Menlo,Consolas,monospace;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px}' +
    '.vz-corpo .lei-folha{margin:0 auto;background:#fff;color:#111;text-align:left;box-shadow:0 1px 6px rgba(0,0,0,.18);border-radius:4px}' +
    '.vz-nav{position:absolute;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2;width:52px;height:52px;border-radius:26px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font-size:28px;line-height:1;box-shadow:var(--shadow);cursor:pointer}' +
    '.vz-ant{left:14px}.vz-prox{right:14px}.vz-nav[disabled]{opacity:.35}' +
    '.vz-pos{position:absolute;bottom:calc(26px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:var(--t2);color:var(--ink-soft);pointer-events:none}';
  document.head.appendChild(st);
}
function vzMsg(html){ var c = vzEl('vzCorpo'); if (c) c.innerHTML = '<div class="vz-msg">' + html + '</div>'; }
function vzSemVer(d, motivo){
  vzMsg((motivo || 'Este tipo de arquivo não abre aqui.') + '<br><button type="button" class="btn btn-primary" data-vz="baixar">Baixar ' + escapeHtml(d.nome || 'arquivo') + '</button>');
}
function vzAcertarBarra(d){
  var n = vzS.lista.length, nm = vzEl('vzNome'), sub = vzEl('vzSub');
  if (nm) nm.textContent = d.nome || 'Documento';
  if (sub) sub.textContent = (n > 1 ? (vzS.i + 1) + ' de ' + n + ' · ' : '') + (typeof dkTam === 'function' ? dkTam(d.tam) : '');
  var zoom = /^(pdf|jpeg|png|gif|webp|heic)$/.test(d.tipo);
  ['vzMenos', 'vzMais'].forEach(function(i){ var b = vzEl(i); if (b) b.style.display = zoom ? '' : 'none'; });
  var a = vzEl('vzAnt'), p = vzEl('vzProx'); if (a) a.disabled = vzS.i <= 0; if (p) p.disabled = vzS.i >= n - 1; if (a) a.style.display = p.style.display = n > 1 ? '' : 'none';
}
function vzLimpar(){
  vzS.tok++;
  if (vzS.obs){ try{ vzS.obs.disconnect(); }catch(e){} vzS.obs = null; }
  if (vzS.pdf){ try{ vzS.pdf.destroy(); }catch(e){} vzS.pdf = null; }
  var c = vzEl('vzCorpo'); if (c){ Array.prototype.forEach.call(c.querySelectorAll('video,audio'), function(m){ try{ m.pause(); m.removeAttribute('src'); m.load(); }catch(e){} }); c.innerHTML = ''; c.scrollTop = 0; }
}
function vzMostrar(){
  var d = vzDoc(); if (!d) return;
  vzLimpar(); vzS.zoom = 1; vzAcertarBarra(d);
  var c = vzEl('vzCorpo'), tok = vzS.tok, url = vzUrl(d), t = d.tipo;
  if (/^(jpeg|png|gif|webp|heic)$/.test(t)){
    c.innerHTML = '<div class="vz-img" id="vzImg"><img alt="' + escapeHtml(d.nome || '') + '"></div>';
    var im = c.querySelector('img'); im.onerror = function(){ if (tok === vzS.tok) vzSemVer(d, t === 'heic' ? 'Este aparelho não mostra fotos HEIC aqui.' : 'Não consegui abrir esta foto.'); };
    im.ondblclick = function(){ vzZoom(vzS.zoom > 1 ? 1 : 2.5); }; im.src = url; return;
  }
  if (/^(mp4|mov|3gp|webm)$/.test(t)){
    c.innerHTML = '<video controls playsinline preload="metadata"></video>'; var v = c.querySelector('video');
    v.onerror = function(){ if (tok === vzS.tok) vzSemVer(d, 'Este aparelho não consegue tocar esse vídeo aqui.'); }; v.src = url; return;
  }
  if (/^(mp3|m4a|wav|ogg)$/.test(t)){
    c.innerHTML = '<audio controls preload="metadata"></audio>'; var au = c.querySelector('audio');
    au.onerror = function(){ if (tok === vzS.tok) vzSemVer(d, 'Este aparelho não consegue tocar esse áudio aqui.'); }; au.src = url; return;
  }
  vzMsg('Abrindo…');
  if (t === 'pdf'){ vzPdf(d, tok); return; }
  fetch(url, { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('Não consegui abrir o arquivo.'); return t === 'docx' ? r.arrayBuffer() : r.text(); }).then(function(x){
    if (tok !== vzS.tok) return;
    if (t === 'docx'){
      if (typeof leiLerDocx !== 'function') throw new Error('sem leitor');
      return leiLerDocx(x).then(function(doc){ if (tok !== vzS.tok) return; try{ leiInjetarCss(); }catch(e){} c.innerHTML = ''; c.appendChild(leiDesenharDoc(doc, [], Math.max(280, c.clientWidth - 24))); });
    }
    var corte = x.length > 200000; c.innerHTML = '<pre class="vz-txt"></pre>'; c.querySelector('pre').textContent = corte ? x.slice(0, 200000) + '\n\n… (o arquivo continua; use Baixar para ver tudo)' : x;
  }).catch(function(er){ if (tok === vzS.tok) vzSemVer(d, 'Não consegui mostrar este arquivo aqui' + (er && er.message ? ' (' + escapeHtml(er.message) + ')' : '') + '.'); });
}
function vzPdf(d, tok){
  var url = vzUrl(d);
  Promise.all([extCarregarPdfJs(), fetch(url, { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('Não consegui baixar o arquivo.'); return r.arrayBuffer(); })]).then(function(r){
    return r[0].getDocument({ data: new Uint8Array(r[1]) }).promise;
  }).then(function(pdf){
    if (tok !== vzS.tok){ try{ pdf.destroy(); }catch(e){} return; }
    vzS.pdf = pdf; vzPdfDesenhar(tok);
  }).catch(function(er){ if (tok === vzS.tok) vzSemVer(d, /password/i.test(String(er && (er.name || er.message))) ? 'Este PDF tem senha; baixe para abrir.' : 'Não consegui abrir este PDF aqui.'); });
}
function vzPdfDesenhar(tok){
  var pdf = vzS.pdf, c = vzEl('vzCorpo'); if (!pdf || !c) return;
  if (vzS.obs){ try{ vzS.obs.disconnect(); }catch(e){} vzS.obs = null; }
  var larg = Math.max(260, c.clientWidth - 16) * vzS.zoom, topo = c.scrollTop / Math.max(1, c.scrollHeight);
  pdf.getPage(1).then(function(p1){
    if (tok !== vzS.tok) return;
    var v1 = p1.getViewport({ scale: 1 }), alt0 = Math.round(larg * v1.height / v1.width);
    c.innerHTML = '';
    var feitas = {};
    function pintar(n, caixa){
      if (feitas[n]) return; feitas[n] = true;
      pdf.getPage(n).then(function(pg){
        if (tok !== vzS.tok) return;
        var v = pg.getViewport({ scale: 1 }), esc = larg / v.width, dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(esc * dpr, 3200 / v.width);
        var vp = pg.getViewport({ scale: k }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        cv.style.width = Math.round(larg) + 'px'; cv.style.height = Math.round(larg * v.height / v.width) + 'px';
        caixa.style.height = cv.style.height; caixa.innerHTML = ''; caixa.appendChild(cv);
        return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      }).catch(function(){ feitas[n] = false; });
    }
    var caixas = [];
    for (var n = 1; n <= pdf.numPages; n++){ var cx = document.createElement('div'); cx.className = 'vz-pg'; cx.style.width = Math.round(larg) + 'px'; cx.style.height = alt0 + 'px'; cx.setAttribute('data-n', n); c.appendChild(cx); caixas.push(cx); }
    if ('IntersectionObserver' in window){
      vzS.obs = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) pintar(+e.target.getAttribute('data-n'), e.target); }); }, { root: c, rootMargin: '600px 0px' });
      caixas.forEach(function(x){ vzS.obs.observe(x); });
    } else caixas.slice(0, 40).forEach(function(x, i){ pintar(i + 1, x); });
    c.scrollTop = topo * c.scrollHeight;
    var sub = vzEl('vzSub'); if (sub && pdf.numPages > 1 && !/página/.test(sub.textContent)) sub.textContent += ' · ' + pdf.numPages + ' páginas';
  });
}
function vzZoom(z){
  var d = vzDoc(); if (!d) return; z = Math.max(1, Math.min(4, z)); if (z === vzS.zoom) return; vzS.zoom = z;
  if (d.tipo === 'pdf'){ vzPdfDesenhar(vzS.tok); return; }
  var box = vzEl('vzImg'), im = box && box.querySelector('img'); if (!im) return;
  box.classList.toggle('z', z > 1); im.style.width = z > 1 ? Math.round(vzEl('vzCorpo').clientWidth * z) + 'px' : ''; im.style.height = z > 1 ? 'auto' : '';
}
function vzIr(delta){ var n = vzS.i + delta; if (n < 0 || n >= vzS.lista.length) return; vzS.i = n; vzMostrar(); }
function vzFechar(viaPop){
  var ov = vzEl('vzOv'); if (!ov) return;
  vzLimpar(); ov.remove(); document.documentElement.style.overflow = vzS.antesOverflow || '';
  if (vzS.hist){ vzS.hist = false; if (!viaPop){ try{ history.back(); }catch(e){} } }
  vzS.lista = [];
}
function vzAbrir(lista, indice){
  lista = (lista || []).filter(vzPodeVer); if (!lista.length) return;
  var i = typeof indice === 'number' ? indice : Math.max(0, lista.map(function(x){ return x.id; }).indexOf(indice));
  vzCss(); if (vzEl('vzOv')) vzFechar(true);
  vzS.lista = lista; vzS.i = Math.min(Math.max(0, i), lista.length - 1);
  var ov = document.createElement('div'); ov.id = 'vzOv'; ov.className = 'vz'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Conferir documento');
  ov.innerHTML = '<div class="vz-top"><div class="vz-nm"><b id="vzNome"></b><small id="vzSub"></small></div><div class="vz-ac">' +
    '<button type="button" id="vzMenos" data-vz="menos" aria-label="Diminuir">−</button><button type="button" id="vzMais" data-vz="mais" aria-label="Aumentar">+</button>' +
    '<button type="button" data-vz="baixar">Baixar</button><button type="button" class="vz-x" data-vz="fechar" aria-label="Fechar">×</button></div></div>' +
    '<div class="vz-corpo" id="vzCorpo"></div><button type="button" class="vz-nav vz-ant" id="vzAnt" data-vz="ant" aria-label="Documento anterior">‹</button><button type="button" class="vz-nav vz-prox" id="vzProx" data-vz="prox" aria-label="Próximo documento">›</button>';
  document.body.appendChild(ov); vzS.antesOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
  try{ history.pushState({ vz: 1 }, ''); vzS.hist = true; }catch(e){ vzS.hist = false; }
  vzMostrar();
  var fb = ov.querySelector('[data-vz="fechar"]'); try{ fb.focus(); }catch(e){}
}
(function(){
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('#vzOv [data-vz]') : null; if (!b) return;
    ev.preventDefault(); var a = b.getAttribute('data-vz'), d = vzDoc();
    if (a === 'fechar') vzFechar(); else if (a === 'ant') vzIr(-1); else if (a === 'prox') vzIr(1);
    else if (a === 'mais') vzZoom(vzS.zoom + (vzS.zoom < 2 ? 0.5 : 1)); else if (a === 'menos') vzZoom(vzS.zoom - (vzS.zoom <= 2 ? 0.5 : 1));
    else if (a === 'baixar' && d) vzBaixar(d);
  });
  document.addEventListener('keydown', function(ev){
    if (!vzEl('vzOv')) return;
    if (ev.key === 'Escape'){ ev.preventDefault(); vzFechar(); } else if (ev.key === 'ArrowLeft' && !/^(INPUT|SELECT|TEXTAREA|VIDEO|AUDIO)$/.test((ev.target || {}).tagName || '')) vzIr(-1); else if (ev.key === 'ArrowRight' && !/^(INPUT|SELECT|TEXTAREA|VIDEO|AUDIO)$/.test((ev.target || {}).tagName || '')) vzIr(1);
  });
  window.addEventListener('popstate', function(){ if (vzEl('vzOv')) vzFechar(true); });
})();
window.vzAbrir = vzAbrir; window.vzPodeVer = vzPodeVer;
window.__horusTeste = Object.assign(window.__horusTeste || {}, { vzAbrir: vzAbrir });
