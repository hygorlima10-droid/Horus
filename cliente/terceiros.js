/* ============================================================
   COMPRAS PARA TERCEIROS (prefixo ter) — "alguém me pede para comprar alguma coisa e me paga por Pix"
   Dinheiro de terceiro puro ("terceiros" na conferência) não registra nada. Aqui cada pessoa tem uma CONTA CORRENTE:
   - saída: o que EU paguei por ela (Pix, débito, ou compra no meu cartão de crédito);
   - entrada: o que ELA me pagou (Pix), antes ou depois da compra.
   Saldo = entradas − saídas: negativo = ela me deve; positivo = eu devo a ela (ela pagou antes e eu ainda não comprei); zero = quitado.
   Nada disso é despesa nem receita minha: não entra nos gastos do dia a dia, nas receitas, nas análises nem no orçamento.
   Guardado na coleção de extratos (tipo "terceiro", um documento por pessoa), então vai junto do backup.
   ============================================================ */
function terChave(nome){ return EX.norm(String(nome || '')).replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'SEM-NOME'; }
function terId(nome){ return 'ter_' + terChave(nome); }
function terDocs(){ return extratos.filter(function(d){ return d.tipo === 'terceiro'; }); }
function terSaldo(d){ return r2((d.movs || []).reduce(function(t, m){ return t + (m.tipo === 'entrada' ? 1 : -1) * (Number(m.valor) || 0); }, 0)); }
function terTotais(d){ var e = 0, s = 0; (d.movs || []).forEach(function(m){ if (m.tipo === 'entrada') e += Number(m.valor) || 0; else s += Number(m.valor) || 0; }); return { entrou: r2(e), saiu: r2(s) }; }
function terSituacao(d){
  var s = terSaldo(d);
  if (Math.abs(s) < 0.005) return { cls: 'ok', txt: 'quitado' };
  return s < 0 ? { cls: 'dev', txt: 'te deve ' + fmtMoeda(-s) } : { cls: 'cre', txt: 'você deve ' + fmtMoeda(s) + ' (ele pagou antes)' };
}
function terAdd(nome, mov){
  nome = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!nome) return Promise.reject(new Error('Informe o nome da pessoa.'));
  var id = terId(nome), d = extDocPorId(id), movs = d ? (d.movs || []).slice() : [], apelidos = d ? (d.apelidos || []).slice() : [];
  if (mov.h && movs.some(function(m){ return m.h === mov.h && m.tipo === mov.tipo; })) return Promise.resolve();   /* a mesma linha do extrato não entra duas vezes */
  if (mov.fk && movs.some(function(m){ return m.fk === mov.fk; })) return Promise.resolve();
  movs.push(Object.assign({ id: uid() }, mov));
  var ap = EX.norm(mov.contra || '').replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(Boolean).slice(0, 3).join(' ');
  if (ap && ap.length >= 5 && apelidos.indexOf(ap) < 0) apelidos.push(ap);   /* "quem aparece no extrato" aprendido: o nome da conta de onde veio o Pix */
  return extGravar(id, { tipo: 'terceiro', pessoa: d ? d.pessoa : nome, apelidos: apelidos, movs: movs, atualizadoEm: new Date().toISOString() });
}
function terRemoverMov(id, movId){
  var d = extDocPorId(id); if (!d) return Promise.resolve();
  var movs = (d.movs || []).filter(function(m){ return m.id !== movId; });
  return extGravar(id, Object.assign({}, d, { movs: movs, atualizadoEm: new Date().toISOString() }));
}
function terRemoverFatura(faturaId){   /* desfazer a fatura: as compras de terceiros dela saem das contas */
  var cadeia = Promise.resolve();
  terDocs().forEach(function(d){
    if (!(d.movs || []).some(function(m){ return m.fatura === faturaId; })) return;
    cadeia = cadeia.then(function(){ return extGravar(d.id, Object.assign({}, d, { movs: d.movs.filter(function(m){ return m.fatura !== faturaId; }), atualizadoEm: new Date().toISOString() })); });
  });
  return cadeia;
}
function terPessoasOpcoes(){ return terDocs().map(function(d){ return d.pessoa; }).sort(function(a, b){ return a.localeCompare(b, 'pt-BR'); }); }
function terDatalistHtml(){ return '<datalist id="terLista">' + terPessoasOpcoes().map(function(p){ return '<option value="' + escapeHtml(p) + '">'; }).join('') + '</datalist>'; }
/* sugestão para uma linha do extrato: o nome de quem aparece nela é de uma pessoa que já tem conta, e o sentido bate com o saldo
   (entrada de quem me deve; saída para quem pagou antes de mim). Só sugere; o Confirmar é seu. */
function terSugerir(l, valor){
  var txt = ' ' + EX.norm(String(l.n || '') + ' ' + String(l.s || '')).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ', achou = null;
  terDocs().forEach(function(d){
    var s = terSaldo(d); if (valor > 0 && s >= -0.005) return; if (valor < 0 && s <= 0.005) return;
    var nomes = (d.apelidos || []).slice(); var toks = EX.norm(d.pessoa).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(function(t){ return t.length >= 3; });
    var bate = nomes.some(function(a){ return txt.indexOf(' ' + a + ' ') >= 0 || txt.indexOf(' ' + a) >= 0; }) || (toks.length >= 2 && toks.every(function(t){ return txt.indexOf(' ' + t) >= 0; }));
    if (bate && !achou) achou = d;
  });
  return achou ? { pessoa: achou.pessoa, motivo: 'conta de terceiro de ' + achou.pessoa + ' (' + terSituacao(achou).txt + '): confirme' } : null;
}
function terCardHtml(d){
  var sit = terSituacao(d), t = terTotais(d), aberto = !!terS.ab[d.id];
  var movs = (d.movs || []).slice().sort(function(a, b){ return String(b.data || '').localeCompare(String(a.data || '')); });
  var via = { pix: 'Pix', cartao: 'cartão de crédito', conta: 'conta', ajuste: 'acerto' };
  var h = '<div class="ter-card"><button type="button" class="ter-top" data-ter="abrir" data-id="' + escapeHtml(d.id) + '" aria-expanded="' + (aberto ? 'true' : 'false') + '"><span class="ter-nome"><b>' + escapeHtml(d.pessoa) + '</b><small>você pagou ' + fmtMoeda(t.saiu) + ' · recebeu ' + fmtMoeda(t.entrou) + '</small></span><span class="ter-sit ' + sit.cls + '">' + escapeHtml(sit.txt) + '</span><span class="ter-chev">' + (aberto ? '▾' : '▸') + '</span></button>';
  if (aberto){
    h += '<div class="ter-movs">' + (movs.length ? movs.map(function(m){ return '<div class="ter-mov"><span>' + escapeHtml(fmtData(m.data || '')) + ' · ' + (m.tipo === 'entrada' ? 'recebi' : 'paguei') + ' (' + escapeHtml(via[m.via] || 'conta') + ')' + (m.desc ? ' · ' + escapeHtml(m.desc) : '') + '</span><b class="' + (m.tipo === 'entrada' ? 'pos' : 'neg') + '">' + fmtMoeda(m.valor) + '</b><button type="button" class="btn-text ter-x" data-ter="del" data-id="' + escapeHtml(d.id) + '" data-m="' + escapeHtml(m.id) + '" aria-label="Tirar este lançamento">Tirar</button></div>'; }).join('') : '<div class="saldo-data">Sem lançamentos.</div>') +
      '<div class="ter-acoes">' + (Math.abs(terSaldo(d)) >= 0.005 ? '<button type="button" class="btn btn-ghost" data-ter="quitar" data-id="' + escapeHtml(d.id) + '">Acertar (dar por quitado)</button>' : '') + '<button type="button" class="btn-text" data-ter="apagar" data-id="' + escapeHtml(d.id) + '">Apagar a conta</button></div></div>';
  }
  return h + '</div>';
}
var terS = { ab: {} };
function terHtml(){
  var ds = terDocs().sort(function(a, b){ var sa = Math.abs(terSaldo(a)) < 0.005 ? 1 : 0, sb = Math.abs(terSaldo(b)) < 0.005 ? 1 : 0; return sa - sb || a.pessoa.localeCompare(b.pessoa, 'pt-BR'); });
  if (!ds.length) return '';
  var deve = 0, devo = 0; ds.forEach(function(d){ var s = terSaldo(d); if (s < 0) deve += -s; else devo += s; });
  return '<div class="financeiro-secao-head"><h4>Compras para terceiros</h4></div><div class="saldo-data" style="margin-bottom:6px">Compras que você pagou por outras pessoas (Pix, débito ou cartão) e o que elas já te pagaram. <b>Não é despesa nem receita sua.</b>' + (deve > 0.004 ? ' Te devem <b>' + fmtMoeda(deve) + '</b>.' : '') + (devo > 0.004 ? ' Você deve <b>' + fmtMoeda(devo) + '</b> a quem pagou antes.' : '') + '</div>' + ds.map(terCardHtml).join('');
}
function terRender(){ var el = qs('extTerc'); if (el) el.innerHTML = terHtml() + terDatalistHtml(); }
function terQuitar(id){
  var d = extDocPorId(id); if (!d) return Promise.resolve();
  var s = terSaldo(d); if (Math.abs(s) < 0.005) return Promise.resolve();
  if (!confirm('Dar por quitada a conta de ' + d.pessoa + '? Vai entrar um acerto de ' + fmtMoeda(Math.abs(s)) + ' para o saldo ficar zerado.')) return Promise.resolve();
  var hoje = (typeof todayISO === 'function') ? todayISO() : new Date().toISOString().slice(0, 10);
  return terAdd(d.pessoa, { tipo: s < 0 ? 'entrada' : 'saida', via: 'ajuste', valor: Math.abs(s), data: hoje, desc: 'Acerto manual' }).then(function(){ terRender(); toast('Conta quitada.'); });
}
document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('[data-ter]') : null; if (!b) return;
  var a = b.getAttribute('data-ter'), id = b.getAttribute('data-id');
  if (a === 'abrir'){ terS.ab[id] = !terS.ab[id]; return terRender(); }
  if (a === 'del'){ if (!confirm('Tirar este lançamento da conta? O saldo da pessoa muda.')) return; return terRemoverMov(id, b.getAttribute('data-m')).then(function(){ terRender(); }); }
  if (a === 'quitar') return terQuitar(id);
  if (a === 'apagar'){ var d = extDocPorId(id); if (d && confirm('Apagar a conta de ' + d.pessoa + ' e todos os lançamentos dela?')) return extApagar(id).then(function(){ terRender(); }); }
});
(function(){
  var st = document.createElement('style');
  st.textContent = '.ter-card{background:var(--surface);border:1.5px solid var(--border);border-radius:14px;margin:0 0 8px;overflow:hidden}.ter-top{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 12px;background:transparent;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer}.ter-nome{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.ter-nome small{color:var(--ink-soft);font-size:var(--t1)}.ter-sit{font-size:var(--t2);font-weight:700;border-radius:99px;padding:3px 10px;white-space:normal;text-align:right}.ter-sit.dev{background:#fdf1d8;color:#7a4a00}.ter-sit.cre{background:#e3efff;color:#1b4f95}.ter-sit.ok{background:#e6f4ec;color:#1F8A4C}.ter-movs{padding:0 12px 10px}.ter-mov{display:flex;align-items:center;gap:8px;border-top:1px solid var(--border);padding:6px 0;font-size:var(--t3)}.ter-mov span{flex:1;min-width:0;overflow-wrap:anywhere}.ter-x{min-height:44px;padding:0 8px;color:var(--urgente,#b42318)}.ter-acoes{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}';
  document.head.appendChild(st);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { terAdd: terAdd, terSaldo: terSaldo, terSugerir: terSugerir, terDocs: terDocs, terRender: terRender, fatExcluirCadastradas: function(){ return fatExcluirCadastradas(); } });
})();
