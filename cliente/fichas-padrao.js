/* FICHAS (Parte 9 da auditoria, 14/12): regras comuns a todas as fichas (.overlay > .modal).
   1) Celular: a ficha é uma folha de baixo com cabeçalho e rodapé fixos e UMA só rolagem (o corpo). Campo de texto longo cresce sozinho, sem rolagem própria.
   2) Teclado virtual: a folha acompanha a parte visível da tela (visualViewport), para o rodapé Salvar/Cancelar não ficar escondido atrás do teclado.
   3) Cancelar / × / toque fora, depois de o usuário digitar algo, pergunta "Descartar o que você digitou?" (janela própria, não a do navegador).
   Teste: test/fichas-celular.test.mjs (reproduz todas as fichas a 390 px). */
(function(){
  var st = document.createElement('style');
  st.textContent =
    '@media (max-width:999.98px){' +
      '.overlay .modal{max-height:92vh;max-height:calc(var(--vvh,100dvh) - 10px)}' +
      '.overlay .modal .modal-body{scroll-padding:12px 0 96px;overscroll-behavior:contain}' +
      '.overlay .modal textarea{overflow-y:hidden;resize:none}' +
      '.overlay .modal .dg-bt,.overlay .modal .dg-contar{min-height:36px;padding-top:8px;padding-bottom:8px}' +
    '}' +
    '.fp-desc{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,16,17,.45)}' +
    '.fp-desc>div{background:var(--surface,#fff);color:var(--ink,#111);border-radius:16px;padding:20px;max-width:340px;width:100%;box-shadow:0 12px 40px rgba(0,0,0,.28)}' +
    '.fp-desc b{display:block;font-size:17px;margin-bottom:6px}.fp-desc p{margin:0 0 16px;color:var(--ink-soft,#555);font-size:14px}' +
    '.fp-desc .fp-ac{display:flex;gap:10px}.fp-desc .fp-ac button{flex:1;justify-content:center}';
  document.head.appendChild(st);

  var vv = window.visualViewport;
  function ajustaTeclado(){
    var r = document.documentElement, teclado = vv && (window.innerHeight - vv.height) > 120;
    if (teclado){ r.style.setProperty('--vvh', vv.height + 'px'); }
    else { r.style.removeProperty('--vvh'); }
    [].forEach.call(document.querySelectorAll('.overlay.show'), function(o){
      if (teclado){ o.style.top = vv.offsetTop + 'px'; o.style.bottom = 'auto'; o.style.height = vv.height + 'px'; }
      else { o.style.top = ''; o.style.bottom = ''; o.style.height = ''; }
    });
    if (teclado){ var f = document.activeElement; if (f && f.closest && f.closest('.overlay.show .modal-body') && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) setTimeout(function(){ try{ f.scrollIntoView({ block: 'center' }); }catch(e){} }, 60); }
  }
  if (vv){ vv.addEventListener('resize', ajustaTeclado); vv.addEventListener('scroll', ajustaTeclado); }

  /* campo que ganha foco fica sempre entre o cabeçalho e o rodapé fixos (nem escondido atrás do rodapé, nem do teclado) */
  function garantir(f){
    if (!f || !/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) || !f.closest) return;
    var c = f.closest('.overlay.show .modal-body'); if (!c) return;
    var m = c.closest('.modal'), rod = m && m.querySelector('.f-rod-in, .modal-foot'), cb = c.getBoundingClientRect(), r = f.getBoundingClientRect();
    var base = Math.min(cb.bottom, rod ? rod.getBoundingClientRect().top : cb.bottom);
    if (r.bottom > base - 8 || r.top < cb.top + 4) c.scrollTop += (r.top + r.bottom) / 2 - (cb.top + base) / 2;
  }
  document.addEventListener('focusin', function(e){ var f = e.target; setTimeout(function(){ garantir(f); }, 80); });
  window.addEventListener('resize', function(){ setTimeout(function(){ garantir(document.activeElement); }, 120); });
  function cresce(t){ if (!t || t.tagName !== 'TEXTAREA' || !t.closest('.overlay .modal')) return; t.style.height = 'auto'; if (t.scrollHeight > t.clientHeight) t.style.height = t.scrollHeight + 2 + 'px'; }
  function crescerTodos(o){ [].forEach.call((o || document).querySelectorAll('.overlay.show .modal textarea'), cresce); }
  document.addEventListener('input', function(e){
    cresce(e.target);
    var o = e.target.closest && e.target.closest('.overlay.show');
    if (o && o.id !== 'overlayRpt' && e.isTrusted && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'search' && !e.target.closest('[data-fp-livre]')) o.setAttribute('data-fp-sujo', '1');
  }, true);
  /* ao abrir uma ficha: limpa a marca de "digitado" e ajusta os campos longos; ao fechar, limpa */
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      var o = m.target; if (!o.classList || !o.classList.contains('overlay')) return;
      var abre = o.classList.contains('show'); if ((o.getAttribute('data-fp-aberta') === '1') === abre) return;
      o.setAttribute('data-fp-aberta', abre ? '1' : '0'); o.removeAttribute('data-fp-sujo');
      if (abre){ setTimeout(function(){ crescerTodos(o); ajustaTeclado(); }, 30); }
      else { o.style.top = ''; o.style.bottom = ''; o.style.height = ''; }
    });
  }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });

  function perguntar(seguir){
    if (document.querySelector('.fp-desc')) return;
    var d = document.createElement('div'); d.className = 'fp-desc'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div><b>Descartar o que você digitou?</b><p>Se sair agora, o que foi preenchido nesta ficha será perdido.</p><div class="fp-ac"><button type="button" class="btn btn-ghost" data-fp="voltar">Continuar editando</button><button type="button" class="btn acao-excluir" data-fp="descartar">Descartar</button></div></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function(e){
      var b = e.target.closest && e.target.closest('[data-fp]'); if (!b && e.target !== d) return;
      d.remove(); if (b && b.getAttribute('data-fp') === 'descartar') seguir();
    });
    var v = d.querySelector('[data-fp=voltar]'); if (v) v.focus();
  }
  /* captura o clique de Cancelar, do × e do toque fora, antes dos tratadores de cada ficha */
  document.addEventListener('click', function(e){
    if (!e.isTrusted) return;
    var o = e.target.closest ? (e.target.closest('.overlay.show') || (e.target.classList && e.target.classList.contains('overlay') && e.target.classList.contains('show') ? e.target : null)) : null;
    if (!o || !o.getAttribute('data-fp-sujo')) return;
    var fora = e.target === o, bt = e.target.closest && e.target.closest('button');
    if (bt && bt.closest('[data-fp-livre]')) return;   /* perguntas internas da ficha (ex.: "Cadastrar honorários?") têm o próprio Cancelar */
    var txt = bt ? (bt.textContent || '').replace(/\s+/g, ' ').trim() : '';
    /* um "×" que carrega dados (data-…) é ação do item (ex.: tirar uma palavra da lista), não o fechar da ficha */
    var acaoDoItem = bt && Array.prototype.some.call(bt.attributes, function(at){ return /^data-/.test(at.name) && at.name !== 'data-bt'; });
    var cancela = fora || (bt && (/^(cancelar|fechar)$/i.test(txt) || (!acaoDoItem && /^(×|✕|x)$/i.test(txt)) || /^closeModal/.test(bt.id || '') || bt.getAttribute('aria-label') === 'Fechar' || bt.classList.contains('modal-close')));
    if (!cancela) return;
    e.stopImmediatePropagation(); e.preventDefault();
    perguntar(function(){ o.removeAttribute('data-fp-sujo'); if (bt) bt.click(); else o.click(); });
  }, true);
})();
