/* PADRÃO v2 (14/12, aprovado pelo dono no esboço `padrao-botoes.png`): 5 TIPOS, uma cor por função, tamanho pelo tipo, NUNCA "+" no texto.
   Principal (ouro cheio; criar/salvar; no máximo 1 por tela ou ficha) · Confirmar (verde cheio; pagar/receber/concluir) · Secundário (cinza com borda; o resto)
   · Excluir (vermelho suave) · Só ícone (quadrado). Altura: principal/confirmar 44 px no celular e 36 no computador; secundário/excluir/ícone 40 e 32.
   Como funciona: `tipoBotao()` marca cada botão com data-bt="pri|ver|sec|per|ic|cmp" (cmp = botão-campo ▾, só ganha a altura) e o CSS no fim deste arquivo
   (com dois `:not(#_)` para vencer o CSS próprio de cada módulo) dá a aparência. Botão novo: use class="btn btn-primary" (principal), "btn btn-ghost" (secundário),
   "acao-excluir" (excluir) ou "acao-pagar" (confirmar); o texto também define o tipo (Excluir…, Pagar…, Concluir…, Novo…, Salvar…). Teste que impede o erro de voltar: test/botoes-padrao.test.mjs.
   ---- (regras anteriores, de 20/11) ----
   PADRÃO — todo botão de ação é um cartão (20/11, decisão do proprietário; vale para o app inteiro e para tudo que for criado daqui para frente).
   Cartão = 36 px de altura, cantos de 9 px, texto de 12 px em negrito, uma linha só (sem quebra), nunca maior que o cartão que o contém.
   Cor pela função: ouro = criar (Adicionar, Novo, Lançar, Cadastrar); verde = pagar / registrar entrada / confirmar; vermelho = excluir; cinza = o resto
   (Editar, Anexar, Ver, links "ver … ›"). Editar e Excluir que vêm em fila com outros botões (Construção) viram quadrados de 36 px com ícone.
   As classes antigas de "botão só de texto" (btn-text, md-link, es-lk) já nascem como cartão; as linhas clicáveis dos resumos (md-fase, md-at) também.
   Botão novo: use `class="btn btn-ghost"` (ou btn-text/md-link, que agora são cartão). Nunca crie um botão com fundo e borda transparentes.
   Teste que impede o erro de voltar: test/botoes-guarda.test.mjs. */
(function(){
  var st = document.createElement('style');
  var T = 'button.btn-text,button.md-link,button.es-lk,button.btn-pagas';
  st.textContent =
    ':root{--bp-ouro-bg:rgba(201,133,0,.17);--bp-ouro-fg:#7A4E00;--bp-ouro-bd:rgba(201,133,0,.42);--bp-verde-bg:rgba(23,137,90,.14);--bp-verde-fg:#0F6B46;--bp-verde-bd:rgba(23,137,90,.38);--bp-verm-bg:rgba(217,59,59,.10);--bp-verm-fg:#B42323;--bp-verm-bd:rgba(217,59,59,.32)}' +
    ':root[data-theme="dark"]{--bp-ouro-bg:rgba(242,176,30,.18);--bp-ouro-fg:#F2C260;--bp-ouro-bd:rgba(242,176,30,.45);--bp-verde-bg:rgba(34,197,94,.16);--bp-verde-fg:#6FDBA8;--bp-verde-bd:rgba(34,197,94,.42);--bp-verm-bg:rgba(239,68,68,.16);--bp-verm-fg:#FCA5A5;--bp-verm-bd:rgba(239,68,68,.4)}' +
    T + '{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;min-height:36px;box-sizing:border-box;padding:0 12px!important;border-radius:9px!important;font-family:inherit;font-size:12px!important;font-weight:700!important;line-height:1;white-space:nowrap;background:var(--surface-2)!important;color:var(--ink)!important;border:1px solid var(--border)!important;cursor:pointer;width:auto;max-width:100%;flex:0 0 auto;text-decoration:none}' +
    T.split(',').map(function(x){ return x + ':hover'; }).join(',') + '{border-color:var(--ink-soft)!important}' +
    'button.bp-ouro{background:var(--bp-ouro-bg)!important;color:var(--bp-ouro-fg)!important;border-color:var(--bp-ouro-bd)!important}' +
    'button.bp-verde{background:var(--bp-verde-bg)!important;color:var(--bp-verde-fg)!important;border-color:var(--bp-verde-bd)!important}' +
    'button.bp-verm{background:var(--bp-verm-bg)!important;color:var(--bp-verm-fg)!important;border-color:var(--bp-verm-bd)!important}' +
    'button.bp-quad{width:36px;min-width:36px;padding:0!important}button.bp-quad svg{width:16px;height:16px}' +
    /* linhas de ações: uma linha só, alinhadas à direita, sem passar do cartão (só quebram em tela muito estreita) */
    '#bodyObra .ob-etapa-acoes,#bodyObra .ob-gasto-val>span,#bodyObra .ob-mo-acoes,#bodyObra .ob-edit{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;min-width:0}' +
    '#bodyObra .ob-gasto-val>span,#bodyObra .ob-edit{justify-content:flex-end}#bodyObra .ob-gasto-val{min-width:0;max-width:100%}' +
    '@media (max-width:340px){#bodyObra .ob-etapa-acoes,#bodyObra .ob-gasto-val>span{flex-wrap:wrap}}' +
    /* linhas clicáveis dos resumos viram cartão cinza com a seta ›, em todas as abas */
    '.md-fase{grid-template-columns:minmax(0,1.3fr) minmax(40px,1fr) auto 12px!important;background:var(--surface-2)!important;border:1px solid var(--border)!important;margin:4px 0!important;padding:8px 10px!important;box-sizing:border-box!important;border-radius:10px!important}' +
    'button.md-at,button.md-at:first-of-type{background:var(--surface-2)!important;border:1px solid var(--border)!important;border-radius:10px!important;padding:8px 10px!important;margin:4px 0;box-sizing:border-box}' +
    '.md-fase::after,button.md-at::after{content:"›";color:var(--ink-soft);font-weight:800;flex:none;margin-left:2px}' +
    '.md-fase:hover,button.md-at:hover{border-color:var(--ink-soft)!important}';
  document.head.appendChild(st);

  var PAPEIS = [[/^(excluir|remover|apagar|descartar|desfazer tudo)/i, 'verm'], [/^(adicionar|nov[oa]\b|lan[çc]ar|cadastrar|criar|\+)/i, 'ouro'], [/^(pagar|registrar (pagamento|libera[çc][ãa]o|repasse|recebimento)|marcar (como )?recebid|confirmar|vincular)/i, 'verde']];
  function classificar(b){
    if (b.getAttribute('data-bp')) return;
    var t = (b.innerText || b.textContent || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(), papel = '';
    if (b.classList.contains('acao-excluir') || b.classList.contains('btn-danger-text')) papel = 'verm';
    else if (b.classList.contains('acao-pagar')) papel = 'verde';
    else for (var i = 0; i < PAPEIS.length; i++) if (PAPEIS[i][0].test(t)){ papel = PAPEIS[i][1]; break; }
    b.setAttribute('data-bp', papel || 'cinza');
    if (papel) b.classList.add('bp-' + papel);
    /* Construção: Editar e Excluir em fila com outros botões viram quadrados com ícone */
    if (b.closest && b.closest('#bodyObra') && (t === 'Editar' || t === 'Excluir') && typeof ico === 'function'){
      b.classList.add('bp-quad'); b.setAttribute('aria-label', t); b.setAttribute('title', t); b.innerHTML = ico(t === 'Editar' ? 'pencil' : 'trash-2', 16);
    }
  }
  var SEL = 'button.btn-text:not([data-bp]),button.md-link:not([data-bp]),button.es-lk:not([data-bp]),button.btn-pagas:not([data-bp])', timer = null;

  /* ===== PADRÃO v2: tipo de cada botão ===== */
  var CAND = 'button.btn,summary.btn,button.btn-primary,button.btn-ghost,button.btn-text,button.btn-danger-text,button.md-link,button.es-lk,button.btn-pagas,button.btn-mais,button.acao-excluir,button.acao-pagar,button.pd-bt,button.pa-soneca,button.pa-disp,button.kc-avancar,button.q-b,button.ag-novo,button.ag-novodia,button.ag-sadd,button.pb-fora,button.dg-sel,button.ct-ed,button.btn-abat-lista,button.acao,button.agc-ok,button.dg-fbtn,.acx>button,.kc-acoes>button';
  var RX_PER = /^(sim, )?(excluir|remover|apagar|descartar|desfazer tudo)/i, RX_VER = /^(pe[çc]a pronta|realizada|protocolar|pagar|quitar|marcar (como )?(paga|pago|recebid|protocolad|feit)|registrar (pagamento|libera[çc][ãa]o|repasse|recebimento)|receber|concluir|confirmar|vincular)/i, RX_PRI = /^(adicionar|nov[oa]\b|lan[çc]ar|cadastrar|criar|salvar)/i;
  function tipoBotao(b){
    if (b.hasAttribute('data-bt')) return;
    var t = (b.textContent || '').replace(/\s+/g, ' ').trim(), c = b.classList, tp;
    if (c.contains('pb-fora') || c.contains('dg-sel') || (c.contains('acao') && /^Recebi/.test(t))) tp = 'cmp';   /* campo ▾ e o cartão grande "Recebi R$" do Início: só ganham a altura mínima */
    else if (c.contains('agc-ok')) tp = 'ver';
    else if (c.contains('acao-ouro')) tp = 'pri';   /* o botão-bloco dourado (ex.: "Gasto" da Construção) é o principal da tela */   /* o "concluir" (✓) do cartão da Agenda é um Confirmar */
    else if (!/[A-Za-zÀ-ú0-9]/.test(t)){ tp = 'ic'; b.setAttribute('data-bt-ic', '1'); }   /* se o texto chegar depois (ex.: "Ver todos (23)" do Início nasce vazio), marcarTipos reclassifica */
    else if (c.contains('acao-excluir') || c.contains('btn-danger-text') || RX_PER.test(t)) tp = 'per';
    else if (c.contains('acao-pagar') || c.contains('q-verde') || RX_VER.test(t)) tp = 'ver';
    else if (c.contains('btn-primary') || c.contains('kc-avancar') || c.contains('q-ouro') || c.contains('ag-novo') || c.contains('ag-novodia') || c.contains('ag-sadd') || RX_PRI.test(t)) tp = 'pri';
    else tp = 'sec';
    b.setAttribute('data-bt', tp);
  }
  var X = ':not(#_bt1):not(#_bt2)';
  var css2 =
    ':root{--bt-h1:36px;--bt-h2:32px;--bt-fs:13px;--bt-pri-bg:#F2B01E;--bt-pri-fg:#2B1C00;--bt-pri-bd:#D99A0E;--bt-ver-bg:#17895A;--bt-ver-fg:#fff;--bt-ver-bd:#117049;--bt-per-bg:#FCE9E9;--bt-per-fg:#B42323;--bt-per-bd:#F1BFBF}' +
    ':root[data-theme="dark"]{--bt-ver-bg:#1F9D68;--bt-ver-bd:#17895A;--bt-per-bg:rgba(239,68,68,.16);--bt-per-fg:#FCA5A5;--bt-per-bd:rgba(239,68,68,.4)}' +
    '@media(max-width:700px){:root{--bt-h1:44px;--bt-h2:40px;--bt-fs:14px}}' +
    ':where(button[data-bt]:not([hidden]):not([data-bt="cmp"]),summary[data-bt]){display:inline-flex;align-items:center;justify-content:center;gap:6px}' +
    '[data-bt]' + X + '{box-sizing:border-box}' +
    'button[data-bt]' + X + ',summary[data-bt]' + X + '{height:auto!important;min-height:var(--bt-h2)!important;padding-top:4px!important;padding-bottom:4px!important}' +
    'button[data-bt="pri"]' + X + ',button[data-bt="ver"]' + X + '{min-height:var(--bt-h1)!important}' +
    'button[data-bt]:not([data-bt="cmp"])' + X + ',summary[data-bt]' + X + '{padding-left:14px!important;padding-right:14px!important;border-radius:9px!important;font-family:inherit;font-size:var(--bt-fs)!important;font-weight:700!important;line-height:1.2!important;white-space:normal;text-align:center;border-width:1px!important;border-style:solid!important;text-decoration:none;cursor:pointer;list-style:none}' +
    'button[data-bt="sec"]' + X + ',button[data-bt="ic"]' + X + ',summary[data-bt]' + X + '{border-color:var(--border)!important;background:var(--surface-2)!important;color:var(--ink)!important}' +
    'button[data-bt="pri"]' + X + '{background:var(--bt-pri-bg)!important;color:var(--bt-pri-fg)!important;border-color:var(--bt-pri-bd)!important}' +
    'button[data-bt="ver"]' + X + '{background:var(--bt-ver-bg)!important;color:var(--bt-ver-fg)!important;border-color:var(--bt-ver-bd)!important}' +
    'button[data-bt="per"]' + X + '{background:var(--bt-per-bg)!important;color:var(--bt-per-fg)!important;border-color:var(--bt-per-bd)!important}' +
    'button[data-bt="ic"]' + X + ',summary[data-bt="ic"]' + X + '{width:var(--bt-h2)!important;min-width:var(--bt-h2)!important;padding-left:0!important;padding-right:0!important}' +
    'button[data-bt]:not([data-bt="cmp"])' + X + ':hover{filter:brightness(.96)}' +
    'button[data-bt]' + X + ':disabled{opacity:.5;cursor:not-allowed;filter:none}' +
    'button[data-bt]' + X + ':focus-visible,summary[data-bt]' + X + ':focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
    'summary[data-bt]::-webkit-details-marker{display:none}';
  var st2 = document.createElement('style'); st2.id = 'botoesPadraoV2'; st2.textContent = css2; document.head.appendChild(st2);
  function marcarTipos(){ try{ Array.prototype.forEach.call(document.querySelectorAll('button[data-bt-ic]'), function(x){ if (/[A-Za-zÀ-ú0-9]/.test(x.textContent || '')){ x.removeAttribute('data-bt-ic'); x.removeAttribute('data-bt'); } }); }catch(e){ console.error('tipos de botão', e); }
    try{ Array.prototype.forEach.call(document.querySelectorAll(CAND.split(',').map(function(x){ return x + ':not([data-bt])'; }).join(',')), tipoBotao); }catch(e){ console.error('tipos de botão', e); } }
  function varrer(){ timer = null; try{ Array.prototype.forEach.call(document.querySelectorAll(SEL), classificar); }catch(e){ console.error('botões', e); } marcarTipos(); }
  function agendar(){ if (!timer) timer = setTimeout(varrer, 20); }
  try{ new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true }); }catch(e){}
  varrer();
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { bpVarrer: varrer, bpTipo: tipoBotao });
})();
