/* TELA DO IPHONE (app na tela de início, 1/12): depois de fechar o teclado, o Safari às vezes deixa a "área da página" menor que a tela visível.
   A barra de baixo e o botão + são "fixos" nessa área menor, então ficam no meio da tela e tampam o conteúdo (print do proprietário na aba Finanças).
   Duas defesas, só no iPhone/iPad:
   1) depois de sair de um campo de texto (e ao voltar para o app, e ao girar), "cutuca" a rolagem em 1 px e volta: o Safari refaz as contas do tamanho da tela;
   2) se mesmo assim a tela visível passar da área da página, a diferença vai para a variável --vv-folga, que abaixa a barra e o botão + (CSS: .btbar e .fab).
   Com o teclado aberto a tela visível é MENOR que a página, a folga é 0 e nada muda. */
(function(){
  var vv = window.visualViewport;
  if (!/iP(hone|ad|od)/.test(navigator.userAgent) || !vv) return;
  var raiz = document.documentElement;
  function folga(){ var f = Math.round(vv.height + vv.offsetTop - window.innerHeight); return f > 24 ? f : 0; }
  function ajustar(){ raiz.style.setProperty('--vv-folga', folga() + 'px'); }
  function recalcular(){ var x = window.pageXOffset, y = window.pageYOffset; window.scrollTo(x, y + 1); window.scrollTo(x, y); ajustar(); }
  vv.addEventListener('resize', ajustar); vv.addEventListener('scroll', ajustar);
  window.addEventListener('orientationchange', function(){ setTimeout(recalcular, 400); });
  document.addEventListener('focusout', function(e){ var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)){ setTimeout(recalcular, 300); setTimeout(recalcular, 1000); } });
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) setTimeout(recalcular, 300); });
  ajustar();
})();
