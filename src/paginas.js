/* Páginas de entrada do Horus (login, criar acesso, recuperar). Uma só moldura para as três. */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const OLHO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const ESTILO = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;
background:radial-gradient(760px 420px at 50% -8%,rgba(237,161,0,.18),transparent 62%),var(--bg)}
.lg{width:min(380px,100%);text-align:center}
.lg .marca{margin:0 auto;position:relative;z-index:1;border-radius:26%;box-shadow:0 10px 28px rgba(0,0,0,.35)}
form{background:var(--surface);border-radius:var(--radius-lg);padding:60px 24px 24px;margin-top:-44px;box-shadow:var(--shadow);text-align:left}
h1{font-size:1.5rem;line-height:1.2;margin:0 0 6px;text-align:center;font-weight:700;letter-spacing:-.01em}
.sub{margin:0 0 18px;text-align:center;color:var(--ink-soft);font-size:.875rem;line-height:1.4}
label{display:block;font-size:.8125rem;font-weight:600;margin:12px 0 6px;color:var(--ink-soft)}
.campo{position:relative}
input{width:100%;height:52px;padding:0 50px 0 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface-2);color:var(--ink);font:inherit;font-size:1rem;outline:none;transition:border-color .15s,box-shadow .15s}
input:focus{border-color:var(--c-gold);box-shadow:0 0 0 3px rgba(237,161,0,.22)}
.olho{position:absolute;right:6px;top:6px;width:40px;height:40px;border:0;background:none;color:var(--ink-soft);border-radius:12px;cursor:pointer;display:flex;align-items:center;justify-content:center}
.olho svg{width:22px;height:22px}
.olho:hover{color:var(--ink)}
button.entrar{width:100%;height:52px;margin-top:18px;border:0;border-radius:14px;background:var(--gold-btn);color:var(--gold-ink);font:inherit;font-size:1rem;font-weight:700;cursor:pointer;box-shadow:0 10px 24px rgba(201,133,0,.32);transition:transform .1s,filter .15s}
button.entrar:active{transform:scale(.99)}
button.entrar[disabled]{filter:grayscale(.3) brightness(.95);cursor:wait}
.erro{margin-top:14px;padding:10px 12px;border-radius:12px;background:rgba(220,47,47,.1);color:var(--urgente);font-size:.8125rem;font-weight:600;text-align:center}
.nota{margin-top:14px;color:var(--ink-soft);font-size:.78rem;line-height:1.45;text-align:center}
.lk{display:block;margin-top:14px;text-align:center;font-size:.8125rem;font-weight:700;color:var(--ink-soft)}
.rodape{margin-top:18px;color:var(--ink-soft);font-size:.75rem}
[hidden]{display:none!important}
.so,.em{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:52px;margin-top:12px;border-radius:14px;font:inherit;font-size:1rem;font-weight:600;cursor:pointer;text-decoration:none;border:1px solid var(--border)}
.so{background:#fff;color:#111}.so svg{width:20px;height:20px}
.em{background:var(--surface-2);color:var(--ink)}
.ult{position:absolute;right:-6px;top:-10px;background:var(--gold-btn);color:var(--gold-ink);font-size:.6875rem;font-weight:800;border-radius:7px;padding:3px 8px}
.so:active,.em:active{transform:scale(.99)}
.sc{}
html[data-fixo] body{padding:0;align-items:stretch;background:radial-gradient(520px 360px at 50% -6%,rgba(237,161,0,.30),transparent 65%),#0A0A0B}
.lg.sc{width:min(420px,100%);min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;padding:0 26px max(26px,env(safe-area-inset-bottom));position:relative}
.sc form{background:none;border-radius:0;padding:0;margin:0;box-shadow:none}
.sc .topo{margin-top:clamp(70px,16vh,150px);text-align:center}
.sc .marca{display:block;width:116px;height:116px;margin:0 auto;border-radius:26%;box-shadow:0 12px 34px rgba(0,0,0,.5);transition:width .2s,height .2s}
.sc .topo h1{font-size:1.75rem;margin:18px 0 4px}
.sc .topo .sub{color:#b9b9c0;font-size:.95rem;margin:0}
.sc .topo .erro{margin-top:16px}
.sc .bts{margin-top:auto;padding-top:24px}
.sc .so,.sc .em{height:54px;font-size:1rem;margin-top:0;margin-bottom:12px}
.sc .em{background:rgba(255,255,255,.10);border-color:rgba(255,255,255,.14);color:#F5F5F6}
.sc .rodape{margin:6px 0 0;text-align:center;line-height:1.5;padding:0 10px;color:#8D8D95}
.veu{position:fixed;inset:0;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .2s;z-index:4}
.aberto .veu{opacity:1;pointer-events:auto}
.painel{position:fixed;left:0;right:0;bottom:0;width:min(440px,100%);margin:0 auto;z-index:5;background:var(--surface);border-radius:28px 28px 0 0;padding:22px 22px max(30px,env(safe-area-inset-bottom));box-shadow:0 -12px 40px rgba(0,0,0,.5);text-align:left;max-height:92dvh;overflow:auto}
.painel h2{font-size:1.25rem;margin:0 0 2px;font-weight:700}
.painel .volta{display:block;width:100%;margin-top:12px;border:0;background:none;color:var(--ink-soft);font:inherit;font-size:.8125rem;cursor:pointer;padding:6px}
.aberto .marca{width:84px;height:84px}.aberto .topo .sub{display:none}
`;
/* opcoes: { titulo, sub, acao, campos:[{name,type,label,auto,valor,senha}], botao, ocupado, msg, nota, link:{href,txt} } */
const G_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>';
const campos = (o) => (o.campos || []).map((c, i) => `<label for="c${i}">${esc(c.label)}</label><div class="campo"><input type="${c.senha ? 'password' : esc(c.type || 'text')}" name="${esc(c.name)}" id="c${i}" autocomplete="${esc(c.auto || 'off')}" value="${esc(c.valor || '')}"${c.senha ? ' minlength="1"' : ''}${c.ler ? ' readonly tabindex="-1" style="opacity:.75"' : ''}${!c.ler && !(o.campos || []).slice(0, i).some((x) => !x.ler) ? ' autofocus' : ''}${c.ler ? '' : ' required'}>${c.senha ? `<button type="button" class="olho" aria-label="Mostrar senha" data-o="c${i}">${OLHO}</button>` : ''}</div>`).join('');
const moldura = (o, social, corpo) => `<!doctype html><html lang="pt-BR" ${social ? 'data-theme="dark" data-fixo' : 'data-theme="light"'}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#18181b"><title>Horus</title>
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=4"><link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png?v=4"><link rel="shortcut icon" href="/favicon.ico?v=4"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4"><link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/tema.css?v=1">
<style>${ESTILO}</style></head><body>
${corpo}
<script>
(function(){if(document.documentElement.hasAttribute('data-fixo'))return;try{var t=localStorage.getItem('controlePeticoes.tema');if(t!=='light'&&t!=='dark'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light')}catch(e){}})();
Array.prototype.forEach.call(document.querySelectorAll('.olho'),function(o){o.addEventListener('click',function(){var s=document.getElementById(o.getAttribute('data-o')),v=s.type==='password';s.type=v?'text':'password';o.setAttribute('aria-label',v?'Ocultar senha':'Mostrar senha');s.focus()})});
(function(){var p=document.getElementById('mail'),g=document.getElementById('bg'),sc=document.querySelector('.sc');if(!g||!sc)return;var u='';try{u=localStorage.getItem('horus.ultimoLogin')||''}catch(e){}
Array.prototype.forEach.call(document.querySelectorAll('.ult'),function(x){x.hidden=x.getAttribute('data-u')!==u});
function abrir(){sc.classList.add('aberto');p.hidden=false;var i=p.querySelector('input:not([readonly])');if(i)i.focus()}
function fechar(){sc.classList.remove('aberto');p.hidden=true}
document.getElementById('bem').addEventListener('click',abrir);document.getElementById('volta').addEventListener('click',fechar);document.getElementById('veu').addEventListener('click',fechar);
if(!p.hidden)sc.classList.add('aberto');
g.addEventListener('click',function(){try{localStorage.setItem('horus.ultimoLogin','google')}catch(e){}});
document.getElementById('f').addEventListener('submit',function(){try{localStorage.setItem('horus.ultimoLogin','email')}catch(e){}})})();
document.getElementById('f').addEventListener('submit',function(){var b=document.getElementById('b');if(!b)return;b.disabled=true;b.textContent='${esc(o.ocupado || 'Entrando…')}'});
</script></body></html>`;
const paginaCartao = (o) => moldura(o, false, `<main class="lg"><img class="marca" src="/logo/logo-dark.png?v=2" alt="Horus" width="96" height="96">
<form method="post" action="${esc(o.acao)}" id="f"><h1>${esc(o.titulo || 'Horus')}</h1><p class="sub">${esc(o.sub || '')}</p>
${campos(o)}
${o.semBotao ? '' : `<button type="submit" class="entrar" id="b" data-t="${esc(o.botao || 'Entrar')}">${esc(o.botao || 'Entrar')}</button>`}${o.msg ? `<div class="erro" role="alert">${esc(o.msg)}</div>` : ''}${o.nota ? `<div class="nota">${o.nota}</div>` : ''}${o.link ? `<a class="lk" href="${esc(o.link.href)}">${esc(o.link.txt)}</a>` : ''}</form>
<div class="rodape">Acesso restrito · seus dados ficam protegidos</div></main>`);
/* entrada com Google: tela cheia escura, botões embaixo; o formulário de e-mail sobe como uma folha */
const paginaSocial = (o) => moldura(o, true, `<main class="lg sc${o.abrirEmail ? ' aberto' : ''}">
<div class="topo"><img class="marca" src="/logo/logo-dark.png?v=2" alt="Horus" width="116" height="116"><h1>${esc(o.titulo || 'Horus')}</h1><p class="sub">${esc(o.sub || '')}</p>${o.msg && !o.abrirEmail ? `<div class="erro" role="alert">${esc(o.msg)}</div>` : ''}</div>
<div class="bts"><a class="so" id="bg" href="${esc(typeof o.google === 'string' ? o.google : '/auth/google')}">${G_SVG}Continuar com o Google<span class="ult" data-u="google" hidden>Último usado</span></a><button type="button" class="em" id="bem">✉ ${esc(o.rotuloEmail || 'Continuar com e-mail')}<span class="ult" data-u="email" hidden>Último usado</span></button></div>
<div class="rodape">Acesso restrito · só entram pessoas cadastradas pelo escritório</div>
<div class="veu" id="veu"></div>
<form method="post" action="${esc(o.acao)}" id="f"><div id="mail" class="painel"${o.abrirEmail ? '' : ' hidden'}><h2>${esc(o.rotuloEmail || 'Entrar com e-mail')}</h2>
${campos(o)}
${o.semBotao ? '' : `<button type="submit" class="entrar" id="b" data-t="${esc(o.botao || 'Entrar')}">${esc(o.botao || 'Entrar')}</button>`}${o.msg && o.abrirEmail ? `<div class="erro" role="alert">${esc(o.msg)}</div>` : ''}${o.nota ? `<div class="nota">${o.nota}</div>` : ''}${o.link ? `<a class="lk" href="${esc(o.link.href)}">${esc(o.link.txt)}</a>` : ''}<button type="button" class="volta" id="volta">‹ Voltar às outras formas de entrar</button></div></form></main>`);
export const pagina = (o) => (o.google ? paginaSocial(o) : paginaCartao(o));
export const htmlResp = (corpo, status = 200, extra = {}) => new Response(corpo, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...extra } });
