// Gera os esboços "antes × depois" do minimalismo (ferramenta de apoio, não é teste de regressão). Grupo 'auditoria'.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816', OUT = process.env.FOTOS || '/tmp/esbocos';
fs.mkdirSync(OUT, { recursive: true });
const TOK = 'tok-dono-0000000000000000000000000001';
const br = await chromium.launch();
async function abrir(w) {
  const ctx = await br.newContext({ viewport: { width: w, height: w < 600 ? 800 : 900 }, hasTouch: w < 600, isMobile: w < 600, deviceScaleFactor: 1 }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
  const p = await ctx.newPage(); await p.route(/fonts\./, (x) => x.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto && document.getElementById('mainTabs'), null, { timeout: 60000 }); await p.waitForTimeout(2500); return p;
}
const aba = async (p, t) => { await p.evaluate((t) => document.querySelector('#drawer [data-tab="' + t + '"]').click(), t); await p.waitForTimeout(1000); };
const clica = async (p, sel, txt) => { await p.evaluate(([s, t]) => { const b = [...document.querySelectorAll(s)].filter((x) => x.offsetParent && (!t || x.textContent.trim().startsWith(t)))[0]; if (b) b.click(); }, [sel, txt]); await p.waitForTimeout(900); };

/* ---- simulação do desenho novo sobre a tela real (só para o esboço; não altera o app) ---- */
const CSS = `.ii{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;min-width:18px;border-radius:50%;background:#f3e6c4;color:#8a5a00;font:700 11px/1 Inter,system-ui,sans-serif;border:0;margin-left:6px;vertical-align:middle;cursor:pointer;padding:0;text-transform:none;letter-spacing:0}
.ii-bolha{position:fixed;z-index:9999;max-width:310px;background:#fff;border:1px solid #e2d3a8;box-shadow:0 10px 28px rgba(0,0,0,.2);border-radius:12px;padding:11px 13px;font:13px/1.4 Inter,system-ui,sans-serif;color:#1d1d1f;text-transform:none;letter-spacing:0;font-weight:400}
.ii-bolha:before{content:"";position:absolute;top:-6px;left:var(--seta,14px);width:10px;height:10px;background:#fff;border-left:1px solid #e2d3a8;border-top:1px solid #e2d3a8;transform:rotate(45deg)}
.ii-bolha ol{margin:6px 0 0 16px;padding:0}.ii-bolha li{margin:3px 0}
.nb-bar{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;margin:0 0 12px}.nb-bar .md-abas{flex:1 1 auto;min-width:0;margin:0}
.nb-ic{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;min-width:40px;padding:0 12px;border-radius:12px;border:1px solid var(--border,#ddd);background:var(--card,#fff);color:var(--ink,#111);font:600 13px Inter,system-ui,sans-serif;cursor:pointer;flex:none}
.nb-ic svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.nb-prim{background:#a26a00;border-color:#a26a00;color:#fff}
.nb-sub{display:flex;align-items:center;gap:4px;margin:2px 0 10px}.nb-sub .segmented{max-width:340px;flex:0 1 340px}.nb-sub .seg-btn{padding:8px 12px;min-height:36px;font-size:13px}
.nb-mais{margin:8px 0 14px;display:flex;align-items:center;gap:8px;padding:10px 14px;border:1px dashed var(--border,#ccc);border-radius:12px;color:var(--ink-soft,#666);font:600 13px Inter,system-ui,sans-serif;background:transparent}
.nb-kc{display:flex;gap:8px;align-items:center;margin-top:8px}.nb-kc .nb-m{height:36px;min-width:36px;padding:0;border-radius:10px;border:1px solid var(--border,#ddd);background:var(--card,#fff);font-size:18px;line-height:1;cursor:pointer}
.nb-aviso{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;border:1px solid #ead9aa;border-left:3px solid #c08a1c;border-radius:12px;background:#fffaf0;font:13px Inter,system-ui,sans-serif;margin:6px 0 12px}.nb-aviso b{font-weight:700}.nb-aviso button{min-height:30px;padding:0 10px;border-radius:9px;border:1px solid var(--border,#ddd);background:#fff;font:600 12px Inter,system-ui,sans-serif}`;
const IC = { busca: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>', funil: '<svg viewBox="0 0 24 24"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>', mais: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>', plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>' };
const PRE = ([css, IC]) => {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  window.__ii = (alvo, texto, html) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ii'; b.textContent = 'i'; b.setAttribute('aria-label', 'Mais informações'); b.dataset.txt = html || texto; alvo.appendChild(b); return b; };
  window.__folhas = (raiz, re) => [...raiz.querySelectorAll('*')].filter((e) => e.offsetParent && !e.querySelector('div,p,button,li,table') && re.test((e.innerText || '').trim()));
  window.__tira = (raiz, re, alvoSel) => { const l = window.__folhas(raiz, re); const t = l.map((e) => e.innerText.trim()).join(' '); l.forEach((e) => { e.style.display = 'none'; }); return t; };
  window.__bolha = (b) => { const r = b.getBoundingClientRect(), d = document.createElement('div'); d.className = 'ii-bolha'; d.innerHTML = b.dataset.txt; d.style.left = '0px'; d.style.top = '0px'; document.body.appendChild(d); const w = d.offsetWidth; let x = Math.min(Math.max(8, r.left - 14), innerWidth - w - 8); d.style.left = x + 'px'; d.style.top = (r.bottom + 9) + 'px'; d.style.setProperty('--seta', Math.max(10, r.left - x + 4) + 'px'); };
  window.__minMd = (raiz) => {   // regra geral dos cartões: subtítulo que só repete some; explicação vira "i" ao lado do título
    raiz.querySelectorAll('.md-card').forEach((c) => {
      const k = c.querySelector('.md-k') || c.querySelector('.md-h') || c.firstElementChild; const kpi = c.classList.contains('md-kpi'); let txt = [];
      c.querySelectorAll('.md-foot').forEach((f) => { const t = f.innerText.trim(); if (!t) return;
        if (kpi && (/R\$|há |\d/.test(t) && t.length < 36)) return;
        if (kpi && t.length <= 30) { f.style.display = 'none'; return; }
        txt.push(t); f.style.display = 'none'; });
      if (txt.length && k) window.__ii(k, txt.join(' '));
    });
  };
};
const ACOES = `<button class="nb-ic" data-nb="busca" aria-label="Buscar">${IC.busca}</button><button class="nb-ic" data-nb="filtro" aria-label="Filtros">${IC.funil}<span class="nb-t">Filtros</span></button><button class="nb-ic nb-prim" data-nb="novo">${IC.plus}<span class="nb-t">Novo</span></button><button class="nb-ic" data-nb="mais" aria-label="Mais ações" title="Calculadora de prazos…">${IC.mais}</button>`;
const AGENDA = ([quadro, larg, ACOES]) => {   // barra única + "Minha agenda | Escritório" no título + cartão com ⋯
  const body = document.getElementById('bodyAgenda'); const seg = document.getElementById('agSeg'); const es = document.getElementById('esBarra');
  if (es) { const sg = es.querySelector('.es-seg'); const tt = document.querySelector('.tb-ttl'); if (sg && tt) { tt.querySelectorAll(':scope > *').forEach((x, i) => { if (i > 0) x.style.display = 'none'; }); sg.style.margin = '6px 0 0'; sg.style.transform = 'scale(.9)'; sg.style.transformOrigin = 'left'; tt.appendChild(sg); } es.style.display = 'none'; }
  const acoes = document.querySelector('.ag-acoes'), busca = document.getElementById('agBusca'), filt = document.querySelector('.ag-filtros'), dica = document.querySelector('.ag-dica'), modo = document.querySelector('.pb-seg-lin');
  [acoes, busca, filt, dica].forEach((e) => e && e.style.setProperty('display', 'none', 'important'));
  const barra = document.createElement('div'); barra.className = 'nb-bar'; seg.parentNode.insertBefore(barra, seg); barra.appendChild(seg); barra.insertAdjacentHTML('beforeend', ACOES);
  if (larg < 600) barra.querySelectorAll('.nb-t').forEach((e) => (e.style.display = 'none'));
  if (larg < 600) { barra.style.flexWrap = 'wrap'; seg.style.flex = '1 1 100%'; barra.insertAdjacentHTML('beforeend', ''); }
  if (modo) { modo.classList.add('nb-sub'); modo.style.margin = '0 0 10px'; const ib = window.__ii(modo, 'Arraste um cartão para Concluído para marcar como feito.<br>Para mudar a data de um prazo, use “Adiar”.'); ib.style.marginLeft = '10px'; window.__ibA = ib; }
  document.querySelectorAll('.ag-kc').forEach((c) => {
    const bs = [...c.querySelectorAll('button')].filter((b) => b.offsetParent); const prim = bs.filter((b) => /^(Concluir|Marcar)/.test(b.textContent.trim()))[0];
    if (!bs.length) return; const par = bs[0].parentElement; bs.forEach((b) => { if (b !== prim) b.style.display = 'none'; });
    const m = document.createElement('button'); m.className = 'nb-m'; m.setAttribute('aria-label', 'Mais ações'); m.textContent = '⋯'; m.style.cssText = 'height:36px;min-width:36px;margin-left:8px;border-radius:10px;border:1px solid #ddd;background:#fff;font-size:18px;line-height:1;vertical-align:middle'; (prim || par.lastElementChild).insertAdjacentElement('afterend', m);
  });
};
const FIN_VISAO = () => {
  const r = document.getElementById('finResumo'); window.__minMd(r);
  const kp = [...r.querySelectorAll('.md-kpi')].filter((k) => /RESERVA|RECEBIDO/i.test(k.querySelector('.md-k').innerText));
  if (kp.length) { const grid = kp[0].parentElement; const bar = document.createElement('div'); bar.className = 'nb-mais'; bar.innerHTML = 'Mais indicadores <span style="margin-left:auto;font-weight:500">Reserva de emergência · Recebido no mês ▾</span>'; kp.forEach((k) => (k.style.display = 'none')); grid.parentNode.insertBefore(bar, grid.nextSibling); }
};
const FIN_ORC = () => {
  const r = document.getElementById('finOrcamento'); window.__minMd(r);
  const como = window.__folhas(r, /^Como funciona$/)[0]; let html = '';
  if (como) { const card = como.closest('.md-card, .financeiro-bloco, section, article, div[class*=card]') || como.parentElement; html = '<b>Como funciona</b><ol>' + [...card.querySelectorAll('li')].map((li) => '<li>' + li.innerHTML + '</li>').join('') + '</ol>'; card.style.display = 'none'; const alvo = r.querySelector('.md-k, h3, h4, b') ; }
  const ttl = window.__folhas(r, /^Limite × gasto/)[0]; window.__tira(r, /^Toque numa categoria/); if (ttl) window.__ibO = window.__ii(ttl, '', html);
};
const FIN_PJ = () => {
  const r = document.getElementById('bodyFinanceiro'); const ttl = window.__folhas(r, /^PROJEÇÃO/)[0]; const t = window.__tira(r, /^(Sem saldo informado: considera|O que ainda vai entrar)/);
  if (ttl) window.__ibP = window.__ii(ttl, t);
};
const EXT = () => {
  const r = document.getElementById('bodyExtratos'); const t1 = window.__tira(r, /^Envie extratos, boletos/); const ttl = window.__folhas(r, /^Documentos do banco/)[0]; if (ttl) window.__ibE = window.__ii(ttl, t1);
  const t2 = window.__tira(r, /^Lançamentos de datas anteriores/); const lab = window.__folhas(r, /^Importar lançamentos a partir de/)[0]; if (lab) window.__ii(lab, t2);
  window.__folhas(r, /^Nada para conferir agora/).forEach((e) => (e.textContent = 'Nada para conferir.')); window.__tira(r, /^corrija categoria e nome/);
};
const PUB = () => {
  const r = document.getElementById('pbWrap'); window.__minMd(r);
  const av = [...r.querySelectorAll('.aviso-sis')].filter((e) => e.offsetParent); const tx = av.map((a) => a.innerText.replace(/\s+/g, ' ').trim());
  if (av.length) { av.forEach((a) => (a.style.display = 'none')); const d = document.createElement('div'); d.className = 'nb-aviso'; d.innerHTML = '<span>⚠ <b>Leitura automática</b> ainda não rodou</span><button>Buscar agora ⟳</button><span style="margin-left:auto"><b>4</b> do escritório fora da sua visão</span><button>Ver</button>'; av[0].parentNode.insertBefore(d, av[0]); }
};
const DEL = () => {
  const r = document.getElementById('dgWrap'); const t = window.__tira(r, /^Digite a tarefa e tecle/); const th = window.__folhas(r, /^TAREFA/i)[0]; if (th) window.__ibD = window.__ii(th, t);
};
const MDGERAL = () => { window.__minMd(document.querySelector('.wrap')); };
const FORM = () => {   // formulário: a explicação vai para o "i" ao lado do rótulo do campo
  const ov = document.querySelector('.overlay.show'); if (!ov) return;
  [...ov.querySelectorAll('.saldo-data, .field-hint, .dica')].filter((e) => e.offsetParent && e.innerText.trim().length > 28).forEach((e, i) => { const f = e.closest('.field, .ag-campo, div'); const lab = (f && f.querySelector('label')) || e.previousElementSibling; const t = e.innerText.trim(); e.style.display = 'none'; if (lab) { const b = window.__ii(lab, t); if (!window.__ibF) window.__ibF = b; } });
};
const CENAS = [
  { n: 'agenda-quadro', w: [1280, 390], pre: async (p) => { await aba(p, 'agenda'); await clica(p, '[data-ag="vista"]', 'Quadro'); }, dep: (w) => [AGENDA, [true, w, ACOES]], bolha: '__ibA' },
  { n: 'agenda-resumo', w: [1280, 390], pre: async (p) => { await aba(p, 'agenda'); await clica(p, '[data-ag="vista"]', 'Resumo'); }, dep: (w) => [AGENDA, [false, w, ACOES]], extra: () => window.__minMd(document.getElementById('agCorpo')) },
  { n: 'fin-visao', w: [1280, 390], pre: async (p) => { await aba(p, 'financeiro'); await clica(p, '.md-abas button', 'Visão geral'); }, dep: () => [FIN_VISAO, []] },
  { n: 'fin-orc', w: [1280], pre: async (p) => { await aba(p, 'financeiro'); await clica(p, '.md-abas button', 'Orçamento'); }, dep: () => [FIN_ORC, []], bolha: '__ibO' },
  { n: 'fin-pj', w: [1280], pre: async (p) => { await aba(p, 'financeiro'); await clica(p, '.md-abas button', 'PJ'); }, dep: () => [FIN_PJ, []], bolha: '__ibP' },
  { n: 'extratos', w: [1280], pre: async (p) => { await aba(p, 'extratos'); }, dep: () => [EXT, []], bolha: '__ibE' },
  { n: 'pub-resumo', w: [1280], pre: async (p) => { await aba(p, 'publicacoes'); await clica(p, '#pbSeg button, .md-abas button', 'Resumo'); }, dep: () => [PUB, []] },
  { n: 'delegadas', w: [1280], pre: async (p) => { await aba(p, 'delegadas'); }, dep: () => [DEL, []], bolha: '__ibD' },
  { n: 'alvaras', w: [1280], pre: async (p) => { await aba(p, 'alvaras'); await clica(p, '.md-abas button', 'Resumo'); }, dep: () => [MDGERAL, []] },
  { n: 'form-agenda', w: [1280], pre: async (p) => { await aba(p, 'agenda'); await clica(p, '[data-ag="novo"]', ''); await p.waitForTimeout(600); }, dep: () => [FORM, []], bolha: '__ibF' },
];
const SO = (process.env.SO || '').split(',').filter(Boolean);
for (const c of CENAS) {
  if (SO.length && !SO.includes(c.n)) continue;
  for (const w of c.w) {
    const p = await abrir(w); await c.pre(p); await p.screenshot({ path: OUT + '/' + c.n + '-antes-' + w + '.png' });
    await p.evaluate(PRE, [CSS, IC]); const [fn, arg] = c.dep(w); await p.evaluate(fn, arg); if (c.extra) await p.evaluate(c.extra); await p.waitForTimeout(300);
    if (c.bolha) await p.evaluate((k) => { const b = window[k]; if (b) { b.scrollIntoView({ block: 'center' }); window.__bolha(b); } }, c.bolha);
    await p.screenshot({ path: OUT + '/' + c.n + '-depois-' + w + '.png' }); await p.context().close();
  }
}
console.log('ok'); await br.close();
