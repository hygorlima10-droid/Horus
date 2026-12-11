/* ============================================================
   ARQUIVOS DO CLIENTE E DO PROCESSO (prefixo dk): a aba "Documentos" das fichas (procuração, contrato, documentos pessoais, provas…).
   Servidor: src/documentos.js (rotas /api/documentos; arquivo no R2; lixeira de 30 dias). Quem usa: toda a equipe (o familiar não).
   Uma área só serve as duas fichas: o "escopo" é 'c:<idDoCliente>' ou 'p:<número do processo só com dígitos>'.
   Lista simples (tipo · nome · categoria · data · ⋯), "Enviar arquivo" (vários de uma vez; no computador também arrasta e solta), filtro por categoria.
   A categoria sai do nome do arquivo (procuração, contrato, RG…) ou do filtro escolhido; dá para trocar no ⋯. Nada é excluído de vez sem passar pela lixeira.
   ============================================================ */
var DK_MAX = 25 * 1024 * 1024;
var dkS = { cats: [], lista: {}, t: {}, carregado: {}, carregando: {}, filtro: {}, lix: {}, enviando: {}, msg: {}, ren: '', cat: '', exc: '', ap: '' };

function dkPode(){ try{ var p = ppPapel(); return !!window.__SERVIDOR && (p === 'proprietario' || p === 'advogado' || p === 'estagiario'); }catch(e){ return false; } }
function dkPodeLixeira(){ try{ if (ppDono()) return true; var e = window.__horusEu; return !!(e && e.permissoes && e.permissoes.excluir); }catch(e){ return false; } }
function dkEscCli(id){ return 'c:' + id; }
function dkEscProc(num){ return 'p:' + String(num || '').replace(/\D/g, ''); }
function dkApi(path, metodo, corpo, cab){
  var op = { method: metodo || 'GET', headers: cab || {}, credentials: 'same-origin' };
  if (corpo !== undefined){ if (corpo instanceof Blob || corpo instanceof ArrayBuffer){ op.body = corpo; } else { op.headers['content-type'] = 'application/json'; op.body = JSON.stringify(corpo); } }
  return fetch('/api/documentos' + path, op).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok){ var e = new Error((j.error && j.error.message) || 'Não deu certo.'); e.status = r.status; throw e; } return j; }); });
}
function dkTam(b){ b = Number(b) || 0; return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function dkCatNome(id){ var c = dkS.cats.filter(function(x){ return x.id === id; })[0]; return c ? c.nome : 'Outros'; }
var DK_ROTULO = { pdf: 'PDF', jpeg: 'FOTO', png: 'FOTO', gif: 'FOTO', webp: 'FOTO', heic: 'FOTO', docx: 'DOC', doc: 'DOC', rtf: 'DOC', xlsx: 'XLS', xls: 'XLS', txt: 'TXT', csv: 'TXT' };
function dkVePrevia(d){ return /^(pdf|jpeg|png|gif|webp)$/.test(d.tipo); }
/* palpite de categoria pelo nome do arquivo (a pessoa troca depois no ⋯ se errar) */
function dkAdivinha(nome){
  var n = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/procura/.test(n)) return 'procuracao';
  if (/contrato|honorario/.test(n)) return 'contrato';
  if (/comprovante|recibo|boleto|pix|extrato|transferencia/.test(n)) return 'comprovantes';
  if (/\b(rg|cpf|cnh|identidade|certidao|residencia|endereco|passaporte|titulo)\b|carteira/.test(n)) return 'pessoais';
  if (/peticao|sentenca|decisao|despacho|acordao|contestacao|recurso|laudo/.test(n)) return 'pecas';
  if (/prova|print|foto|audio|video|conversa/.test(n)) return 'provas';
  return '';
}

/* ---------- carga ---------- */
function dkQuery(esc, lix){
  var tipo = esc.charAt(0), v = esc.slice(2);
  return '?' + (tipo === 'c' ? 'cliente=' : 'processo=') + encodeURIComponent(v) + (lix ? '&lixeira=1' : '');
}
function dkChave(esc){ return (dkS.lix[esc] ? 'L' : 'A') + esc; }
function dkCarregar(esc, forcar){
  var k = dkChave(esc);
  if (dkS.carregando[k] || (dkS.carregado[k] && !forcar && Date.now() - (dkS.t[k] || 0) < 60000)) return;   /* já carregado há menos de 1 min: usa o que tem */
  dkS.carregando[k] = true;
  dkApi(dkQuery(esc, dkS.lix[esc])).then(function(j){ dkS.lista[k] = j.itens || []; if (j.categorias) dkS.cats = j.categorias; dkS.carregado[k] = true; dkS.t[k] = Date.now(); })
    .catch(function(e){ dkS.msg[esc] = { erro: e.message || 'Não consegui carregar os documentos.' }; dkS.carregado[k] = true; dkS.lista[k] = dkS.lista[k] || []; })
    .then(function(){ dkS.carregando[k] = false; dkRefazer(esc); });
}
function dkDoEscopo(esc){ return dkS.lista[dkChave(esc)] || []; }
function dkContagem(esc){ return (dkS.lista['A' + esc] || []).length; }

/* ---------- tela ---------- */
function dkLinha(d, esc, lix){
  var e = escapeHtml, ref = d.doProcesso ? ' · do processo ' + e(typeof auFmtCnj === 'function' ? auFmtCnj(d.doProcesso) : d.doProcesso) : (d.doCliente ? ' · do cliente' : '');
  var sub = e(dkCatNome(d.categoria)) + ' · ' + e(typeof fmtData === 'function' ? fmtData(String(d.dataDoDocumento || d.em).slice(0, 10)) : String(d.em).slice(0, 10)) + ' · ' + dkTam(d.tam) + ref + (d.assinado ? ' · <b class="dk-ok">Assinada ✓</b>' : '') + (lix && d.excluidoEm ? ' · na lixeira desde ' + e(String(d.excluidoEm).slice(0, 10).split('-').reverse().join('/')) : '');
  var corpo;
  if (dkS.ren === d.id){
    corpo = '<div class="dk-nm"><input type="text" class="dk-in" id="dkNovoNome" maxlength="120" value="' + e(d.nome) + '" aria-label="Novo nome"><div class="dk-acts"><button type="button" class="btn btn-primary" data-dk="ren-ok" data-id="' + e(d.id) + '">Salvar</button><button type="button" class="btn btn-ghost" data-dk="cancelar">Cancelar</button></div></div>';
  } else if (dkS.cat === d.id){
    corpo = '<div class="dk-nm"><b>' + e(d.nome) + '</b><select class="dk-in" id="dkNovaCat" aria-label="Categoria">' + dkS.cats.map(function(c){ return '<option value="' + e(c.id) + '"' + (c.id === d.categoria ? ' selected' : '') + '>' + e(c.nome) + '</option>'; }).join('') + '</select><div class="dk-acts"><button type="button" class="btn btn-primary" data-dk="cat-ok" data-id="' + e(d.id) + '">Salvar</button><button type="button" class="btn btn-ghost" data-dk="cancelar">Cancelar</button></div></div>';
  } else if (dkS.exc === d.id){
    corpo = '<div class="dk-nm"><b>' + e(d.nome) + '</b><small>Vai para a lixeira por 30 dias; depois é apagado.</small><div class="dk-acts"><button type="button" class="btn dk-del" data-dk="exc-ok" data-id="' + e(d.id) + '">Excluir</button><button type="button" class="btn btn-ghost" data-dk="cancelar">Cancelar</button></div></div>';
  } else if (dkS.ap === d.id){
    corpo = '<div class="dk-nm"><b>' + e(d.nome) + '</b><small>Apagar de vez? Não dá para desfazer.</small><div class="dk-acts"><button type="button" class="btn dk-del" data-dk="ap-ok" data-id="' + e(d.id) + '">Apagar de vez</button><button type="button" class="btn btn-ghost" data-dk="cancelar">Cancelar</button></div></div>';
  } else {
    var itens = lix
      ? '<button type="button" data-dk="restaurar" data-id="' + e(d.id) + '">Restaurar</button>' + (ppDono() ? '<button type="button" class="dk-perigo" data-dk="ap" data-id="' + e(d.id) + '">Apagar de vez</button>' : '')
      : '<button type="button" data-dk="abrir" data-id="' + e(d.id) + '">' + (dkVePrevia(d) ? 'Abrir' : 'Baixar') + '</button>' + (dkVePrevia(d) ? '<button type="button" data-dk="baixar" data-id="' + e(d.id) + '">Baixar</button>' : '') +
        '<button type="button" data-dk="ren" data-id="' + e(d.id) + '">Renomear</button><button type="button" data-dk="cat" data-id="' + e(d.id) + '">Mudar categoria</button><button type="button" data-dk="assina" data-id="' + e(d.id) + '">' + (d.assinado ? 'Tirar a marca de assinada' : 'Marcar como assinada') + '</button>' + (d.podeExcluir ? '<button type="button" class="dk-perigo" data-dk="exc" data-id="' + e(d.id) + '">Excluir</button>' : '');
    corpo = (lix ? '<div class="dk-nm"><b>' + e(d.nome) + '</b><small>' + sub + '</small></div>' : '<button type="button" class="dk-nm dk-abre" data-dk="abrir" data-id="' + e(d.id) + '"><b>' + e(d.nome) + '</b><small>' + sub + '</small></button>') +
      '<details class="dk-mais"><summary aria-label="Mais ações" title="Mais ações">⋯</summary><div class="dk-menu">' + itens + '</div></details>';
  }
  return '<div class="dk-lin" data-id="' + e(d.id) + '"><span class="dk-ic dk-t-' + e(DK_ROTULO[d.tipo] || 'TXT') + '" aria-hidden="true">' + (DK_ROTULO[d.tipo] || 'ARQ') + '</span>' + corpo + '</div>';
}
function dkInner(esc){
  var e = escapeHtml, lix = !!dkS.lix[esc], L = dkDoEscopo(esc), f = dkS.filtro[esc] || '', env = dkS.enviando[esc], m = dkS.msg[esc];
  var info = (typeof infoHtml === 'function') ? infoHtml('Aceita PDF, fotos, Word, Excel e texto, até 25 MB cada. No computador também dá para arrastar os arquivos para esta área. O que você exclui fica 30 dias na lixeira.', 'Sobre os documentos') : '';
  var h = '<div class="dk-bar"><button type="button" class="btn btn-primary dk-env" data-dk="enviar"' + (env ? ' disabled' : '') + '>Enviar arquivo</button>' + info + '<input type="file" class="dk-file" multiple accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.heic,.docx,.doc,.xlsx,.xls,.txt,.rtf,.csv" hidden></div>';
  if (env) h += '<div class="dk-st" role="status">Enviando ' + e(env.fez + 1 > env.total ? env.total : env.fez + 1) + ' de ' + e(env.total) + '… ' + e(env.nome || '') + '</div>';
  if (m && m.erro) h += '<div class="dk-st dk-erro" role="alert">' + e(m.erro) + '</div>';
  if (m && m.ok) h += '<div class="dk-st dk-okm" role="status">' + e(m.ok) + '</div>';
  var chips = '';
  if (!lix && L.length > 1){
    var cont = {}; L.forEach(function(d){ cont[d.categoria] = (cont[d.categoria] || 0) + 1; });
    chips = '<div class="dk-chips" role="group" aria-label="Filtrar por categoria"><button type="button" class="' + (!f ? 'on' : '') + '" data-dk="filtro" data-v="">Todos</button>' + dkS.cats.filter(function(c){ return cont[c.id]; }).map(function(c){ return '<button type="button" class="' + (f === c.id ? 'on' : '') + '" data-dk="filtro" data-v="' + e(c.id) + '">' + e(c.nome) + ' ' + cont[c.id] + '</button>'; }).join('') + '</div>';
  }
  h += chips;
  var vis = (!lix && f) ? L.filter(function(d){ return d.categoria === f; }) : L;
  if (!dkS.carregado[dkChave(esc)]) h += '<div class="dk-vazio">Carregando…</div>';
  else if (!vis.length) h += '<div class="dk-vazio">' + (lix ? 'A lixeira está vazia.' : 'Nenhum documento ainda.') + '</div>';
  else h += '<div class="dk-lista">' + vis.map(function(d){ return dkLinha(d, esc, lix); }).join('') + '</div>';
  if (dkPodeLixeira()) h += '<div class="dk-rod"><button type="button" class="btn-text" data-dk="lixeira">' + (lix ? '← Voltar aos documentos' : 'Ver lixeira') + '</button></div>';
  return h;
}
/* a área de uma ficha; a lista chega do servidor logo depois e é preenchida no mesmo lugar */
function dkAreaHtml(esc){
  if (!dkPode()) return '';
  setTimeout(function(){ dkCarregar(esc); }, 0);
  return '<div class="dk-box" data-dkbox="' + escapeHtml(esc) + '">' + dkInner(esc) + '</div>';
}
function dkRefazer(esc){
  Array.prototype.forEach.call(document.querySelectorAll('[data-dkbox="' + esc + '"]'), function(box){
    var antes = box.querySelector('.dk-in'), v = antes ? antes.value : null;
    box.innerHTML = dkInner(esc);
    var nv = box.querySelector('.dk-in'); if (nv){ if (v != null && dkS.ren === '' && dkS.cat === '') nv.value = v; try{ nv.focus(); if (nv.select && nv.tagName === 'INPUT') nv.select(); }catch(x){} }
  });
  var n = dkContagem(esc);
  Array.prototype.forEach.call(document.querySelectorAll('#pfAbas [data-v="doc"], #prAbas [data-v="docs"]'), function(bt){
    var box = bt.closest('.modal, .overlay, body'), tem = box && box.querySelector('[data-dkbox="' + esc + '"]'); if (!tem) return;
    var b = bt.querySelector('.md-n');
    if (n){ if (!b){ b = document.createElement('b'); b.className = 'md-n'; bt.appendChild(document.createTextNode(' ')); bt.appendChild(b); } b.textContent = n; } else if (b) b.remove();
  });
}

/* ---------- envio ---------- */
function dkEnviar(esc, arquivos){
  arquivos = Array.prototype.slice.call(arquivos || []); if (!arquivos.length || dkS.enviando[esc]) return;
  var tipo = esc.charAt(0), v = esc.slice(2), filtro = dkS.filtro[esc] || '', ok = 0, falhas = [];
  dkS.enviando[esc] = { fez: 0, total: arquivos.length, nome: '' }; delete dkS.msg[esc]; if (dkS.lix[esc]) dkS.lix[esc] = false; dkRefazer(esc);
  function proximo(i){
    if (i >= arquivos.length) return Promise.resolve();
    var f = arquivos[i]; dkS.enviando[esc].fez = i; dkS.enviando[esc].nome = f.name; dkRefazer(esc);
    if (f.size > DK_MAX){ falhas.push(f.name + ': passa de 25 MB'); return proximo(i + 1); }
    var cab = { 'x-nome': encodeURIComponent(f.name), 'x-categoria': filtro || dkAdivinha(f.name) || 'outros', 'content-type': f.type || 'application/octet-stream' };
    cab[tipo === 'c' ? 'x-cliente' : 'x-processo'] = v;
    return dkApi('', 'POST', f, cab).then(function(){ ok++; }).catch(function(er){ falhas.push(f.name + ': ' + (er.message || 'não enviou')); }).then(function(){ return proximo(i + 1); });
  }
  proximo(0).then(function(){
    delete dkS.enviando[esc];
    dkS.msg[esc] = falhas.length ? { erro: (ok ? ok + ' enviado(s). ' : '') + 'Não enviei: ' + falhas.join(' · ') } : { ok: ok === 1 ? 'Arquivo enviado.' : ok + ' arquivos enviados.' };
    dkS.carregado['A' + esc] = false; dkCarregar(esc, true);
    try{ if (typeof dkAposMudar === 'function') dkAposMudar(esc); }catch(x){}
  });
}

/* ---------- ações ---------- */
function dkAcharDoc(esc, id){ return dkDoEscopo(esc).filter(function(d){ return d.id === id; })[0]; }
function dkAcao(b){
  var box = b.closest('[data-dkbox]'); if (!box) return;
  var esc = box.getAttribute('data-dkbox'), a = b.getAttribute('data-dk'), id = b.getAttribute('data-id') || '', d = id ? dkAcharDoc(esc, id) : null;
  var det = b.closest('details'); if (det) det.open = false;
  function recarregar(msg){ dkS.ren = dkS.cat = dkS.exc = dkS.ap = ''; if (msg) dkS.msg[esc] = msg; else delete dkS.msg[esc]; dkS.carregado['A' + esc] = false; dkS.carregado['L' + esc] = false; dkCarregar(esc, true); try{ if (typeof dkAposMudar === 'function') dkAposMudar(esc); }catch(x){} }
  function falhou(er){ dkS.ren = dkS.cat = dkS.exc = dkS.ap = ''; dkS.msg[esc] = { erro: er.message || 'Não deu certo.' }; dkRefazer(esc); }
  if (a === 'enviar'){ var inp = box.querySelector('.dk-file'); if (inp) inp.click(); return; }
  if (a === 'filtro'){ dkS.filtro[esc] = b.getAttribute('data-v') || ''; dkRefazer(esc); return; }
  if (a === 'lixeira'){ dkS.lix[esc] = !dkS.lix[esc]; dkS.ren = dkS.cat = dkS.exc = dkS.ap = ''; delete dkS.msg[esc]; dkRefazer(esc); dkCarregar(esc, true); return; }
  if (a === 'cancelar'){ dkS.ren = dkS.cat = dkS.exc = dkS.ap = ''; dkRefazer(esc); return; }
  if (!d) return;
  if (a === 'abrir'){ window.open('/api/documentos/' + encodeURIComponent(d.id) + '/arquivo' + (dkVePrevia(d) ? '' : '?baixar=1'), '_blank', 'noopener'); return; }
  if (a === 'baixar'){ window.open('/api/documentos/' + encodeURIComponent(d.id) + '/arquivo?baixar=1', '_blank', 'noopener'); return; }
  if (a === 'ren'){ dkS.ren = d.id; dkS.cat = dkS.exc = dkS.ap = ''; dkRefazer(esc); return; }
  if (a === 'cat'){ dkS.cat = d.id; dkS.ren = dkS.exc = dkS.ap = ''; dkRefazer(esc); return; }
  if (a === 'exc'){ dkS.exc = d.id; dkS.ren = dkS.cat = dkS.ap = ''; dkRefazer(esc); return; }
  if (a === 'ap'){ dkS.ap = d.id; dkS.ren = dkS.cat = dkS.exc = ''; dkRefazer(esc); return; }
  if (a === 'ren-ok'){ var n = box.querySelector('#dkNovoNome'); if (!n || !n.value.trim()) return; dkApi('/' + encodeURIComponent(d.id), 'PUT', { nome: n.value.trim() }).then(function(){ recarregar(); }).catch(falhou); return; }
  if (a === 'cat-ok'){ var s = box.querySelector('#dkNovaCat'); if (!s) return; dkApi('/' + encodeURIComponent(d.id), 'PUT', { categoria: s.value }).then(function(){ recarregar(); }).catch(falhou); return; }
  if (a === 'assina'){ dkApi('/' + encodeURIComponent(d.id), 'PUT', { assinado: !d.assinado }).then(function(){ recarregar(); }).catch(falhou); return; }
  if (a === 'exc-ok'){ dkApi('/' + encodeURIComponent(d.id), 'DELETE').then(function(){ recarregar({ ok: 'Documento na lixeira (fica 30 dias).' }); }).catch(falhou); return; }
  if (a === 'restaurar'){ dkApi('/' + encodeURIComponent(d.id) + '/restaurar', 'POST', {}).then(function(){ recarregar({ ok: 'Documento restaurado.' }); }).catch(falhou); return; }
  if (a === 'ap-ok'){ dkApi('/' + encodeURIComponent(d.id) + '?definitivo=1', 'DELETE').then(function(){ recarregar({ ok: 'Documento apagado de vez.' }); }).catch(falhou); return; }
}
(function(){
  document.addEventListener('click', function(ev){ var b = ev.target.closest ? ev.target.closest('.dk-box [data-dk]') : null; if (b){ ev.preventDefault(); dkAcao(b); } });
  document.addEventListener('change', function(ev){ var t = ev.target; if (t && t.classList && t.classList.contains('dk-file')){ var box = t.closest('[data-dkbox]'); if (box){ dkEnviar(box.getAttribute('data-dkbox'), t.files); t.value = ''; } } });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Enter' && ev.target && ev.target.id === 'dkNovoNome'){ var ok = ev.target.closest('.dk-lin').querySelector('[data-dk="ren-ok"]'); if (ok){ ev.preventDefault(); dkAcao(ok); } } });
  function alvo(ev){ return ev.target.closest ? ev.target.closest('.dk-box') : null; }
  document.addEventListener('dragover', function(ev){ var bx = alvo(ev); if (bx && ev.dataTransfer && Array.prototype.indexOf.call(ev.dataTransfer.types || [], 'Files') >= 0){ ev.preventDefault(); bx.classList.add('dk-arrasta'); } });
  document.addEventListener('dragleave', function(ev){ var bx = alvo(ev); if (bx && !bx.contains(ev.relatedTarget)) bx.classList.remove('dk-arrasta'); });
  document.addEventListener('drop', function(ev){ var bx = alvo(ev); if (!bx) return; bx.classList.remove('dk-arrasta'); if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length){ ev.preventDefault(); dkEnviar(bx.getAttribute('data-dkbox'), ev.dataTransfer.files); } });
  var st = document.createElement('style');
  st.textContent = '.dk-box{border:1.5px dashed transparent;border-radius:14px;padding:2px}.dk-box.dk-arrasta{border-color:var(--accent);background:rgba(37,99,235,.06)}' +
    '.dk-bar{display:flex;align-items:center;gap:8px;margin:2px 0 10px}.dk-env{min-height:44px;flex:1 1 auto}' +
    '.dk-st{font-size:var(--t3);margin:0 0 8px;padding:8px 10px;border-radius:10px;background:var(--surface-2,#f3f4f6);overflow-wrap:anywhere}.dk-erro{background:#fdecec;color:#8a1c1c}.dk-okm{background:#e8f6ec;color:#17602e}' +
    '.dk-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;margin:0 -2px;-webkit-overflow-scrolling:touch}.dk-chips button{flex:0 0 auto;min-height:36px;padding:0 12px;border-radius:99px;border:1.5px solid var(--border);background:var(--surface);color:var(--ink);font:inherit;font-size:var(--t3);cursor:pointer;white-space:nowrap}.dk-chips button.on{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:700}' +
    '.dk-lista{display:flex;flex-direction:column}.dk-lin{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--border);min-width:0}.dk-lin:first-child{border-top:0}' +
    '.dk-ic{flex:0 0 auto;width:42px;height:42px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;letter-spacing:.04em;background:#eef2ff;color:#3730a3}.dk-t-FOTO{background:#ecfdf5;color:#065f46}.dk-t-DOC{background:#eff6ff;color:#1d4ed8}.dk-t-XLS{background:#f0fdf4;color:#166534}.dk-t-TXT{background:#f3f4f6;color:#374151}' +
    '.dk-nm{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:left}.dk-nm b{font-weight:700;overflow-wrap:anywhere;font-size:var(--t4)}.dk-nm small{color:var(--ink-soft);font-size:var(--t3);overflow-wrap:anywhere}.dk-ok{color:#17602e}' +
    '.dk-abre{border:0;background:transparent;font:inherit;color:inherit;padding:2px 0;min-height:44px;cursor:pointer;justify-content:center}' +
    '.dk-in{width:100%;box-sizing:border-box;min-height:44px;border:1.5px solid var(--border);border-radius:10px;padding:0 10px;font:inherit;background:var(--surface);color:var(--ink)}.dk-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.dk-acts .btn{min-height:44px;flex:1 1 auto}.dk-del{background:#b42318;color:#fff;border-color:#b42318}' +
    '.dk-mais{position:relative;flex:0 0 auto}.dk-mais summary{list-style:none;cursor:pointer;min-width:44px;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px;font-size:20px;font-weight:700}.dk-mais summary::-webkit-details-marker{display:none}' +
    '.dk-menu{position:absolute;right:0;top:calc(100% + 4px);z-index:30;background:var(--surface);border:1px solid var(--border);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:6px;min-width:200px;display:flex;flex-direction:column}.dk-menu button{min-height:44px;border:0;background:transparent;text-align:left;font:inherit;padding:0 12px;border-radius:10px;cursor:pointer;color:var(--ink)}.dk-menu button:hover{background:var(--surface-2,#f3f4f6)}.dk-perigo{color:#b42318!important}' +
    '.dk-vazio{color:var(--ink-soft);font-size:var(--t3);padding:10px 2px}.dk-rod{margin-top:8px}';
  document.head.appendChild(st);
})();

/* ============ D3: Minutas ↔ Documentos ============
   Depois de gerar uma procuração/contrato: "Guardar na ficha" (o PDF vira documento do cliente) e "Anexar assinada" (a cópia assinada, marcada ✓).
   Nas listas de minutas aparece a situação; na Central de atenção, procuração/contrato gerados há 7 dias ou mais e ainda sem cópia assinada. */
var dkT = { itens: null, em: 0, carregando: null };
var DK_CAT_MODELO = { procuracao: 'procuracao', vistas: 'procuracao', substabelecimento: 'procuracao', contrato: 'contrato', declaracao: 'pessoais', residencia: 'pessoais' };
var DK_ASSINA = { procuracao: 1, vistas: 1, declaracao: 1, contrato: 1, substabelecimento: 1, residencia: 1 };
function dkCatDoModelo(m){ return DK_CAT_MODELO[m] || 'outros'; }
function dkRefazMinutas(){
  try{ renderPainelAtencao(); }catch(e){}
  try{ if (typeof mnTabAtualizar === 'function') mnTabAtualizar(); if (typeof mnRefazerSecoes === 'function') mnRefazerSecoes(); }catch(e){}
}
function dkTodosCarregar(forcar){
  if (!dkPode()) return Promise.resolve();
  if (!forcar && dkT.itens && Date.now() - dkT.em < 120000) return Promise.resolve();
  if (dkT.carregando) return dkT.carregando;
  dkT.carregando = dkApi('').then(function(j){ dkT.itens = j.itens || []; dkT.em = Date.now(); if (j.categorias) dkS.cats = j.categorias; })
    .catch(function(){ if (!dkT.itens) dkT.itens = []; dkT.em = Date.now(); })
    .then(function(){ dkT.carregando = null; dkRefazMinutas(); });
  return dkT.carregando;
}
function dkAposMudar(){ dkT.em = 0; dkTodosCarregar(true); }
function dkDaMinuta(id){ return (dkT.itens || []).filter(function(x){ return x.minutaId === id; }); }
/* a minuta tem cópia assinada se há documento assinado ligado a ela, ou um assinado do mesmo cliente e da mesma categoria enviado depois de gerada */
function dkMinAssinada(d){
  var cat = dkCatDoModelo(d.modelo);
  return (dkT.itens || []).some(function(x){ return x.assinado && (x.minutaId === d.id || (x.clienteId && x.clienteId === d.cid && x.categoria === cat && cat !== 'outros' && String(x.em) >= String(d.geradoEm || ''))); });
}
function dkMinLinha(d){
  if (!d || !d.geradoEm || !DK_ASSINA[d.modelo] || !dkPode()) return '';
  dkTodosCarregar(); if (!dkT.itens) return '';
  var ass = dkMinAssinada(d), guardada = dkDaMinuta(d.id).length > 0;
  return '<div class="mnt-fin ' + (ass ? 'ok' : 'sem') + '">' + (ass ? '✓ Cópia assinada guardada' : (guardada ? '! PDF guardado; falta a cópia assinada' : '! PDF ainda não guardado na ficha')) +
    (ass ? '' : ' · <button type="button" class="btn-text" data-dkm="anexar" data-id="' + escapeHtml(d.id) + '">Anexar assinada</button>') + '</div>';
}
function dkEscolherArquivo(cb){
  var i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.heic'; i.style.display = 'none';
  i.addEventListener('change', function(){ var f = i.files && i.files[0]; i.remove(); if (f) cb(f); });
  document.body.appendChild(i); i.click();
}
function dkSubir(corpo, nome, m){
  var cab = { 'x-nome': encodeURIComponent(nome), 'x-categoria': m.categoria || 'outros', 'content-type': m.mime || corpo.type || 'application/octet-stream' };
  if (m.cliente) cab['x-cliente'] = m.cliente; if (m.processo) cab['x-processo'] = m.processo; if (m.minuta) cab['x-minuta'] = m.minuta; if (m.assinado) cab['x-assinado'] = '1';
  return dkApi('', 'POST', corpo, cab).then(function(r){ dkT.itens = (dkT.itens || []).concat([r]); dkS.carregado = {}; return r; });
}
function dkProcDigitos(v){ var n = String(v || '').replace(/\D/g, ''); return n.length >= 15 ? n : ''; }
function dkMsgMn(txt){ try{ toast(txt); }catch(e){} }
function dkGuardarResultado(){
  var r = mnS.resultado; if (!r || !mnS.cid) return;
  var pre = mnS.docId ? Promise.resolve() : mnSalvar(true);
  pre.then(function(){ return fetch(r.url).then(function(x){ return x.blob(); }); })
    .then(function(blob){ return dkSubir(blob, (r.nome || 'Minuta') + '.pdf', { cliente: mnS.cid, processo: dkProcDigitos(mnS.ctx && mnS.ctx.processo), categoria: dkCatDoModelo(mnS.modelo), minuta: mnS.docId, mime: 'application/pdf' }); })
    .then(function(){ dkMsgMn('PDF guardado na ficha do cliente.'); mnDesenhar(); dkRefazMinutas(); })
    .catch(function(e){ dkMsgMn('Não consegui guardar: ' + (e.message || 'erro')); });
}
function dkAnexarAssinada(minId){
  var d = (typeof mnT !== 'undefined' ? mnT.docs.filter(function(x){ return x.id === minId; })[0] : null) || (mnS && mnS.docId === minId ? { id: minId, cid: mnS.cid, modelo: mnS.modelo, processo: mnS.ctx && mnS.ctx.processo } : null);
  if (!d || !d.cid) return;
  dkEscolherArquivo(function(f){
    if (f.size > DK_MAX){ dkMsgMn('O arquivo passa de 25 MB.'); return; }
    dkSubir(f, f.name, { cliente: d.cid, processo: dkProcDigitos(d.processo), categoria: dkCatDoModelo(d.modelo), minuta: d.id, assinado: true, mime: f.type })
      .then(function(){ dkMsgMn('Cópia assinada guardada na ficha do cliente.'); try{ if (mnS && mnS.resultado) mnDesenhar(); }catch(e){} dkRefazMinutas(); })
      .catch(function(e){ dkMsgMn('Não consegui anexar: ' + (e.message || 'erro')); });
  });
}
/* botões no painel "Minuta pronta" */
function dkResultadoHtml(){
  if (!dkPode() || !mnS.cid || !mnS.resultado) return '';
  dkTodosCarregar();
  var l = mnS.docId ? dkDaMinuta(mnS.docId) : [], guardada = l.length > 0, ass = l.some(function(x){ return x.assinado; });
  return '<div class="pb-acts">' + (guardada ? '<span class="mnt-fin ok" style="align-self:center">✓ PDF guardado na ficha do cliente</span>' : '<button type="button" class="btn btn-ghost pb-b" data-dkm="guardar">Guardar na ficha</button>') +
    (ass ? '<span class="mnt-fin ok" style="align-self:center">✓ Cópia assinada guardada</span>' : '<button type="button" class="btn btn-ghost pb-b" data-dkm="anexar-res">Anexar assinada</button>') + '</div>';
}
/* Central de atenção: procuração/contrato gerados há 7 dias ou mais, sem cópia assinada */
function dkSemAssinada(){
  if (!dkPode() || typeof mnT === 'undefined' || !mnT.ok) return [];
  dkTodosCarregar(); if (!dkT.itens) return [];
  var corte = Date.now() - 7 * 86400000;
  return mnT.docs.filter(function(d){ return d.geradoEm && (d.modelo === 'procuracao' || d.modelo === 'contrato') && Date.parse(d.geradoEm) <= corte && !dkMinAssinada(d); });
}
function dkAtencao(){ var l = dkSemAssinada(); return l.length ? [{ n: l.length }] : []; }
function dkCentralChip(x){
  return '<div class="stall-chip dk-central" data-dkm="central">' + upData(todayISO(), '') + '<div class="up-top"><span>' + x.n + (x.n === 1 ? ' minuta sem cópia assinada' : ' minutas sem cópia assinada') + ' <span class="est est-breve">Documentos</span></span></div><div class="up-when">procuração ou contrato gerado há 7 dias ou mais · toque para ver</div></div>';
}
function dkSemAssinadaAbrir(){
  var ov = sgMontar('overlayDkAss', 'Minutas sem cópia assinada'), corpo = qs('overlayDkAssC');
  if (!ov.getAttribute('data-dk')){
    ov.setAttribute('data-dk', '1');
    ov.addEventListener('click', function(ev){
      var b = ev.target.closest ? ev.target.closest('[data-dkx]') : null; if (!b) return;
      var a = b.getAttribute('data-dkx'), id = b.getAttribute('data-id');
      if (a === 'anexar') dkAnexarAssinada(id); else if (a === 'abrir'){ ov.classList.remove('show'); mnAbrirDoc(id, false); }
    });
  }
  var e = escapeHtml, l = dkSemAssinada();
  if (corpo) corpo.innerHTML = '<div class="f-sec"><div class="saldo-data" style="margin-bottom:8px">Procuração ou contrato gerado pelo Horus há 7 dias ou mais, sem cópia assinada guardada. Anexe a cópia assinada ou abra a minuta.</div>' +
    (l.length ? l.map(function(d){ return '<div class="esq-card" style="flex-wrap:wrap"><div style="min-width:0"><b>' + e([d.clienteNome].concat(d.outrosNomes || []).filter(Boolean).join(' e ') || 'sem cliente') + '</b><small>' + e(d.titulo || 'Minuta') + ' · gerada em ' + e(fmtData(String(d.geradoEm).slice(0, 10))) + '</small></div><div style="display:flex;gap:6px;flex-wrap:wrap;flex-shrink:0"><button type="button" class="btn btn-primary pb-b" data-dkx="anexar" data-id="' + e(d.id) + '">Anexar assinada</button><button type="button" class="btn btn-ghost pb-b" data-dkx="abrir" data-id="' + e(d.id) + '">Abrir minuta</button></div></div>'; }).join('') : '<div class="mn-ok">Tudo certo aqui.</div>') +
    '</div><div class="f-rod-in"><button type="button" class="btn btn-primary" data-sg="fechar">Fechar</button></div>';
  ov.classList.add('show');
}
document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('[data-dkm]') : null; if (!b) return;
  var a = b.getAttribute('data-dkm'); ev.preventDefault();
  if (a === 'guardar') dkGuardarResultado();
  else if (a === 'anexar') dkAnexarAssinada(b.getAttribute('data-id'));
  else if (a === 'anexar-res') dkAnexarAssinada(mnS.docId || '');
  else if (a === 'central') dkSemAssinadaAbrir();
});
