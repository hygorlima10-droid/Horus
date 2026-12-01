/* Sugestões de peças e prazos para a TAREFA DELEGADA (publicação, Agenda e a ficha da aba Delegadas).
   Três atalhos, todos opcionais (quem não quiser usar nenhum escreve a tarefa como sempre):
   1) peças sugeridas para a publicação (as mesmas do quadro "Peça sugerida" das Publicações), com o prazo calculado;
   2) prazos que o processo já tem na Agenda (clicar usa o nome e a data do prazo, e a tarefa fica ligada a ele);
   3) todas as peças do sistema + as que você cadastrou nas Configurações (com busca).
   Escolher preenche o campo "Tarefa" e, quando há data, marca o prazo fatal (dá para trocar). Só preenche: nada é gravado até "Lançar tarefa". */
var dgpS = {};   /* por formulário (prefixo pbdg / agdg / dgf): { ctx, ligacao, itens, prazos, sug } */

function dgpNumProc(p){ return typeof prNum === 'function' ? prNum(p || '') : String(p || '').replace(/\D/g, ''); }
function dgpPrazosDoProcesso(proc, ignorarKey){
  var n = dgpNumProc(proc);
  if (!n || typeof agItens !== 'function') return [];
  return agItens({ quadro: true }).filter(function(x){ return x.tipo === 'prazo' && !x.concluido && !x.cancelado && x.data && x.key !== ignorarKey && x.processo && dgpNumProc(x.processo) === n; })
    .sort(function(a, b){ return String(a.data).localeCompare(String(b.data)); });
}
/* peças do sistema e as suas, com prazo em dias quando houver; na publicação já vem resolvido (texto, vara) */
function dgpCatalogo(ctx){
  if (ctx.pub && typeof pbCatLista === 'function'){ try{ return pbCatLista(ctx.pub, pbPecasDe(ctx.pub)); }catch(e){} }
  var l = [];
  if (typeof pbManuais === 'function') pbManuais().forEach(function(e){ l.push({ peca: e.peca, base: e.base || 'cadastrado por você', dias: e.dias || 0, contagem: e.contagem || 'uteis', grupo: 'Cadastradas por você' }); });
  if (typeof pbCatSistema === 'function') pbCatSistema().forEach(function(x){ l.push({ peca: x.peca, base: x.base || '', dias: typeof x.dias === 'number' ? x.dias : 0, contagem: 'uteis', grupo: x.grupo }); });
  return l;
}
function dgpVenc(ctx, it){
  if (!ctx.pub || !it || !(it.dias > 0) || typeof pbCalcular !== 'function') return '';
  try{ var tipo = it.contagem === 'corridos' ? 'corridos' : 'uteis'; return pbCalcular(ctx.pub.data, it.dias, tipo, typeof pbRegimeDaConta === 'function' ? pbRegimeDaConta(ctx.pub, tipo) : '').venc || ''; }catch(e){ return ''; }
}
function dgpCtxDe(pre){ var s = dgpS[pre]; if (!s) return { processo: '' }; var c = s.ctx; return { pub: c.pub, ignorarKey: c.ignorarKey, processo: typeof c.processo === 'function' ? c.processo() : c.processo }; }

function dgpHtml(pre, ctx){
  dgpS[pre] = { ctx: ctx, ligacao: null, itens: [], prazos: [], sug: [] };
  return '<div class="field dgp" id="' + pre + '_dgp">' + dgpCorpo(pre) + '</div>';
}
function dgpCorpo(pre){
  var s = dgpS[pre], c = dgpCtxDe(pre), h = '';
  s.sug = []; s.prazos = dgpPrazosDoProcesso(c.processo, c.ignorarKey); s.itens = dgpCatalogo(c); s.sig = s.prazos.slice(0, 8).map(function(x){ return x.key; }).join('|');
  if (c.pub && typeof pbPecasDe === 'function'){
    try{ var pc = pbPecasDe(c.pub); ((pc && pc.itens) || []).forEach(function(it){ if (it.kind !== 'registro' && it.dias > 0 && s.sug.length < 4 && !s.sug.some(function(x){ return x.peca === it.peca; })) s.sug.push({ peca: it.peca, dias: it.dias, contagem: it.contagem || 'uteis', base: it.base || '' }); }); }catch(e){}
  }
  h += '<label class="field-label">Usar uma peça ou um prazo <small class="saldo-data">(opcional; ou escreva a tarefa acima)</small></label>';
  if (s.sug.length){
    h += '<div class="dgp-sub">Sugeridas para esta publicação</div><div class="dgp-l">' + s.sug.map(function(x, k){
      var v = dgpVenc(c, x);
      return '<button type="button" class="dgp-p dgp-s" data-dgp="sug" data-pre="' + pre + '" data-k="' + k + '"><span class="dgp-n">' + escapeHtml(x.peca) + '</span><span class="dgp-m">' + (v ? 'vence ' + escapeHtml(fmtData(v)) + ' · ' : '') + x.dias + ' dias ' + (x.contagem === 'corridos' ? 'corridos' : 'úteis') + (x.base ? ' · ' + escapeHtml(x.base) : '') + '</span></button>';
    }).join('') + '</div>';
  }
  if (s.prazos.length){
    s.prazos = s.prazos.slice(0, 8);
    h += '<div class="dgp-sub">Prazos deste processo na Agenda</div><div class="dgp-l">' + s.prazos.map(function(x, k){
      return '<button type="button" class="dgp-p" data-dgp="prazo" data-pre="' + pre + '" data-k="' + k + '"><span class="dgp-n">' + escapeHtml(x.titulo) + '</span><span class="dgp-m">vence ' + escapeHtml(fmtData(x.data)) + '</span></button>';
    }).join('') + '</div>';
  }
  h += '<div class="pbdg-ch" style="margin-top:8px"><button type="button" class="pbdg-c" data-dgp="cat" data-pre="' + pre + '" aria-expanded="false">Todas as peças ▾</button></div><div class="dgp-cat" id="' + pre + '_dgpCat" hidden></div>';
  return h;
}
function dgpCatHtml(pre, filtro){
  var s = dgpS[pre]; if (!s) return '';
  var nz = function(t){ return typeof pcNorm === 'function' ? pcNorm(t) : String(t || '').toLowerCase(); }, q = nz(filtro || ''), h = '';
  var grupos = typeof PB_CAT_GRUPOS !== 'undefined' ? PB_CAT_GRUPOS : ['Cadastradas por você', 'Manifestações e defesas', 'Recursos', 'Execução e cumprimento', 'Aprendidas com você'];
  grupos.forEach(function(g){
    var l = [];
    s.itens.forEach(function(x, k){ if (x.grupo === g && (!q || nz(x.peca + ' ' + x.base).indexOf(q) >= 0)) l.push([x, k]); });
    if (!l.length) return;
    h += '<div class="pb-cat-g">' + escapeHtml(g) + '</div>' + l.map(function(p){ var x = p[0]; return '<button type="button" class="pb-cat-i" data-dgp="item" data-pre="' + pre + '" data-k="' + p[1] + '"><span>' + escapeHtml(x.peca) + '</span><small>' + (x.dias > 0 ? x.dias + ' dias ' + (x.contagem === 'corridos' ? 'corridos' : 'úteis') + ' · ' : '') + escapeHtml(x.base) + '</small></button>'; }).join('');
  });
  return h || '<div class="saldo-data" style="padding:10px 12px">Nenhuma peça com esse nome.</div>';
}
/* preenche o formulário: título e (se houver) o prazo fatal */
function dgpUsar(pre, titulo, data, ligacao, marca){
  var t = qs(pre + '_titulo'); if (t) t.value = titulo;
  if (dgpS[pre]) dgpS[pre].ligacao = ligacao || null;
  if (data){
    if (pre === 'dgf'){ var f = qs('dgf_fatal'); if (f) f.value = data; }
    else {
      var box = qs(pre + '_prazos');
      if (box){
        var ach = null; Array.prototype.forEach.call(box.children, function(c){ if (c.getAttribute('data-d') === data) ach = c; });
        if (!ach){
          ach = document.createElement('button'); ach.type = 'button'; ach.className = 'pbdg-c'; ach.setAttribute('data-' + pre, 'prazo'); ach.setAttribute('data-d', data); ach.textContent = 'Prazo da peça (' + fmtData(data).slice(0, 5) + ')';
          box.insertBefore(ach, box.lastElementChild);
        }
        if (!ach.classList.contains('on')) ach.click();
      }
    }
  }
  var e = qs(pre + '_erro'); if (e) e.textContent = '';
  if (t){ try{ t.focus(); }catch(x){} }
  Array.prototype.forEach.call(document.querySelectorAll('#' + pre + '_dgp .dgp-p'), function(b){ b.classList.remove('on'); });
  if (marca && marca.classList) marca.classList.add('on');
  var cx = qs(pre + '_dgpCat'); if (cx) cx.hidden = true;
  var bt = document.querySelector('#' + pre + '_dgp [data-dgp="cat"]'); if (bt) bt.setAttribute('aria-expanded', 'false');
}
/* a ligação com um prazo da Agenda (campos para gravar junto da tarefa); vale só se o título continua o do prazo escolhido */
function dgpLigacao(pre, titulo){
  var s = dgpS[pre]; if (!s || !s.ligacao) return {};
  if (titulo !== undefined && String(titulo).trim() !== s.ligacao.titulo) return {};
  return { agendaKey: s.ligacao.key, agendaTitulo: s.ligacao.titulo };
}

document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('[data-dgp]') : null; if (!b) return;
  var a = b.getAttribute('data-dgp'), pre = b.getAttribute('data-pre'), s = dgpS[pre]; if (!s) return;
  var k = parseInt(b.getAttribute('data-k'), 10), c = dgpCtxDe(pre);
  if (a === 'sug'){ var x = s.sug[k]; if (x) dgpUsar(pre, x.peca, dgpVenc(c, x), null, b); }
  else if (a === 'item'){ var y = s.itens[k]; if (y) dgpUsar(pre, y.peca, dgpVenc(c, y), null); }
  else if (a === 'prazo'){ var z = s.prazos[k]; if (z) dgpUsar(pre, z.titulo, z.data, { key: z.key, titulo: z.titulo }, b); }
  else if (a === 'cat'){
    var box = qs(pre + '_dgpCat'); if (!box) return;
    if (!box.hidden){ box.hidden = true; b.setAttribute('aria-expanded', 'false'); return; }
    box.innerHTML = '<input type="text" id="' + pre + '_dgpBusca" class="pb-cat-busca" placeholder="Digite para filtrar as peças…" autocomplete="off"><div class="pb-cat-lista" id="' + pre + '_dgpLista">' + dgpCatHtml(pre, '') + '</div>';
    box.hidden = false; b.setAttribute('aria-expanded', 'true');
    var bu = qs(pre + '_dgpBusca'); if (bu) bu.focus();
  }
});
document.addEventListener('input', function(ev){
  var t = ev.target, m = t && t.id && /^(\w+)_dgpBusca$/.exec(t.id); if (!m) return;
  var l = qs(m[1] + '_dgpLista'); if (l) l.innerHTML = dgpCatHtml(m[1], t.value);
});
/* na ficha da aba Delegadas o processo pode ser escolhido depois de abrir: a lista de prazos acompanha.
   Atualiza ao digitar (e não ao sair do campo: o "change" dispara no meio do toque num botão da lista e o botão sumia) e só se a lista mudou. */
function dgpRefazerDgf(){
  var el = qs('dgf_dgp'); if (!el || !dgpS.dgf) return;
  var c = dgpCtxDe('dgf'), sig = dgpPrazosDoProcesso(c.processo, c.ignorarKey).slice(0, 8).map(function(x){ return x.key; }).join('|');
  if (sig === dgpS.dgf.sig) return;
  el.innerHTML = dgpCorpo('dgf'); dgpS.dgf.sig = sig;
}
document.addEventListener('input', function(ev){ if (ev.target && ev.target.id === 'dgf_processo') dgpRefazerDgf(); });
document.addEventListener('change', function(ev){ if (ev.target && ev.target.id === 'dgf_processo') dgpRefazerDgf(); });
(function(){
  var st = document.createElement('style');
  st.textContent = '.dgp-sub{font-size:var(--t1);color:var(--ink-soft);font-weight:700;margin:8px 0 5px}.dgp-l{display:flex;flex-direction:column;gap:6px}' +
    '.dgp-p{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;width:100%;box-sizing:border-box;border:1.5px solid var(--line,#d6d9e0);border-left:4px solid #E3B25A;border-radius:12px;background:var(--surface,transparent);color:inherit;padding:9px 12px;font:inherit;cursor:pointer;min-height:44px}.dgp-s{border-left-color:#2A78D6}' +
    '.dgp-p.on{background:#fdf1d8;border-color:#e3b25a;color:#6b4500}.dgp-s.on{background:#e6f0fc;border-color:#2A78D6;color:#12365f}.dgp-p.on .dgp-m{color:inherit;opacity:.85}' +
    '.dgp-n{font-weight:700;font-size:var(--t2)}.dgp-m{font-size:var(--t1);color:var(--ink-soft)}.dgp-cat{margin-top:6px}';
  document.head.appendChild(st);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { dgpPrazosDoProcesso: dgpPrazosDoProcesso, dgpCatalogo: dgpCatalogo });
})();
