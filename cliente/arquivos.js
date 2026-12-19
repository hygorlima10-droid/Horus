/* ============================================================
   ARQUIVOS DO CLIENTE E DO PROCESSO (prefixo dk): a aba "Documentos" das fichas (procuração, contrato, documentos pessoais, provas…).
   Servidor: src/documentos.js (rotas /api/documentos; arquivo no R2; lixeira de 30 dias). Quem usa: toda a equipe (o familiar não).
   Uma área só serve as duas fichas: o "escopo" é 'c:<idDoCliente>' ou 'p:<número do processo só com dígitos>'.
   Lista simples (tipo · nome · categoria · data · ⋯), "Enviar arquivo" (vários de uma vez; no computador também arrasta e solta), filtro por categoria.
   A categoria sai do nome do arquivo (procuração, contrato, RG…) ou do filtro escolhido; dá para trocar no ⋯. Nada é excluído de vez sem passar pela lixeira.
   ============================================================ */
var DK_MAX = 25 * 1024 * 1024, DK_MAX_DOC = 100 * 1024 * 1024, DK_MAX_GRANDE = 500 * 1024 * 1024;   /* até 25 MB vai de uma vez; acima disso vai em partes de 8 MB: documentos até 100 MB, vídeo e áudio de prova até 500 MB */
function dkLimite(nome){ return dkEhMidia(nome) ? DK_MAX_GRANDE : DK_MAX_DOC; }
function dkEhMidia(nome){ return /\.(mp4|m4v|mov|3gp|webm|mp3|m4a|wav|ogg|oga|opus)$/i.test(String(nome || '')); }
var dkS = { q: {}, qt: {}, fotos: {}, zip: {}, cats: [], lista: {}, t: {}, carregado: {}, carregando: {}, filtro: {}, lix: {}, enviando: {}, msg: {}, ren: '', cat: '', exc: '', ap: '' };

function dkPode(){ try{ var p = ppPapel(); return !!window.__SERVIDOR && (p === 'proprietario' || p === 'advogado' || p === 'estagiario' || p === 'secretaria'); }catch(e){ return false; } }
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
var DK_ROTULO = { pdf: 'PDF', jpeg: 'FOTO', png: 'FOTO', gif: 'FOTO', webp: 'FOTO', heic: 'FOTO', docx: 'DOC', doc: 'DOC', rtf: 'DOC', xlsx: 'XLS', xls: 'XLS', txt: 'TXT', csv: 'TXT', mp4: 'VÍDEO', mov: 'VÍDEO', '3gp': 'VÍDEO', webm: 'VÍDEO', mp3: 'ÁUDIO', m4a: 'ÁUDIO', wav: 'ÁUDIO', ogg: 'ÁUDIO' };
function dkVePrevia(d){ return typeof vzPodeVer === 'function' ? vzPodeVer(d) : false; }   /* o que abre na janela "Conferir" (cliente/visualizador.js) */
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
  var sub = e(dkCatNome(d.categoria)) + ' · ' + e(typeof fmtData === 'function' ? fmtData(String(d.dataDoDocumento || d.em).slice(0, 10)) : String(d.em).slice(0, 10)) + ' · ' + dkTam(d.tam) + ref + (d.assinado ? ' · <b class="dk-ok">Assinada ✓</b>' : '') + (d.temTexto ? ' · texto pesquisável' : '') + (lix && d.excluidoEm ? ' · na lixeira desde ' + e(String(d.excluidoEm).slice(0, 10).split('-').reverse().join('/')) : '');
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
        '<button type="button" data-dk="ren" data-id="' + e(d.id) + '">Renomear</button><button type="button" data-dk="cat" data-id="' + e(d.id) + '">Mudar categoria</button>' + (/^c:/.test(esc) && typeof lpPodeLer === 'function' && lpPodeLer(d) ? '<button type="button" data-dk="ler" data-id="' + e(d.id) + '">Ler dados do documento</button>' : '') + '<button type="button" data-dk="assina" data-id="' + e(d.id) + '">' + (d.assinado ? 'Tirar a marca de assinada' : 'Marcar como assinada') + '</button>' + (d.podeExcluir ? '<button type="button" class="dk-perigo" data-dk="exc" data-id="' + e(d.id) + '">Excluir</button>' : '');
    corpo = (lix ? '<div class="dk-nm"><b>' + e(d.nome) + '</b><small>' + sub + '</small></div>' : '<button type="button" class="dk-nm dk-abre" data-dk="abrir" data-id="' + e(d.id) + '"><b>' + e(d.nome) + '</b><small>' + sub + '</small></button>') +
      '<details class="dk-mais"><summary aria-label="Mais ações" title="Mais ações">⋯</summary><div class="dk-menu">' + itens + '</div></details>';
  }
  return '<div class="dk-lin" data-id="' + e(d.id) + '"><span class="dk-ic dk-t-' + e(DK_ROTULO[d.tipo] || 'TXT') + '" aria-hidden="true">' + (DK_ROTULO[d.tipo] || 'ARQ') + '</span>' + corpo + '</div>';
}
function dkNorm(t){ return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function dkInner(esc){
  var e = escapeHtml, lix = !!dkS.lix[esc], L = dkDoEscopo(esc), f = dkS.filtro[esc] || '', env = dkS.enviando[esc], m = dkS.msg[esc];
  var info = (typeof infoHtml === 'function') ? infoHtml('Aceita PDF, fotos, Word, Excel e texto, até 100 MB cada. Vídeo e áudio de prova (MP4, MOV, MP3, WhatsApp…) podem ter até 500 MB. Arquivo grande é enviado em partes e mostra o andamento. No computador também dá para arrastar os arquivos para esta área. O que você exclui fica 30 dias na lixeira.', 'Sobre os documentos') : '';
  var h = '<div class="dk-bar"><button type="button" class="btn btn-primary dk-env" data-dk="enviar"' + (env ? ' disabled' : '') + '>Enviar arquivo</button><details class="dk-mais dk-scn"><summary' + (env ? ' aria-disabled="true"' : '') + '>Scanner</summary><div class="dk-menu"><button type="button" data-dk="escanear"' + (env ? ' disabled' : '') + '>Escanear documento</button><button type="button" data-dk="foto"' + (env ? ' disabled' : '') + '>Foto simples</button></div></details>' + info + '<input type="file" class="dk-cam" accept="image/*" capture="environment" multiple hidden><input type="file" class="dk-file" multiple accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.heic,.docx,.doc,.xlsx,.xls,.txt,.rtf,.csv" hidden></div>';
  h += dkBandejaHtml(esc);
  if (env) h += '<div class="dk-st" role="status">Enviando ' + e(env.fez + 1 > env.total ? env.total : env.fez + 1) + ' de ' + e(env.total) + '… ' + e(env.nome || '') + '</div>';
  var zp = dkS.zip[esc]; if (zp) h += '<div class="dk-st" role="status">Preparando o .zip: ' + zp.fez + ' de ' + zp.total + '…</div>';
  if (m && m.erro) h += '<div class="dk-st dk-erro" role="alert">' + e(m.erro) + '</div>';
  if (m && m.ok) h += '<div class="dk-st dk-okm" role="status">' + e(m.ok) + '</div>';
  var chips = '';
  if (!lix && L.length > 1){
    var cont = {}; L.forEach(function(d){ cont[d.categoria] = (cont[d.categoria] || 0) + 1; });
    chips = '<div class="dk-chips" role="group" aria-label="Filtrar por categoria"><button type="button" class="' + (!f ? 'on' : '') + '" data-dk="filtro" data-v="">Todos</button>' + dkS.cats.filter(function(c){ return cont[c.id]; }).map(function(c){ return '<button type="button" class="' + (f === c.id ? 'on' : '') + '" data-dk="filtro" data-v="' + e(c.id) + '">' + e(c.nome) + ' ' + cont[c.id] + '</button>'; }).join('') + '</div>';
  }
  h += chips;
  var vis = (!lix && f) ? L.filter(function(d){ return d.categoria === f; }) : L, q = dkS.q[esc] || '';
  dkS.vis = dkS.vis || {};
  if (!lix && L.length >= 8) h += '<input type="search" class="dk-q" data-dkq="' + e(esc) + '" placeholder="Buscar pelo nome ou pelo texto do documento" aria-label="Buscar documento pelo nome ou pelo texto" autocomplete="off" value="' + e(q) + '">';
  if (!lix && q){ var tq = dkNorm(q), qt = dkS.qt[esc], pt = (qt && qt.q === q) ? qt.ids : {}; vis = vis.filter(function(d){ return pt[d.id] || dkNorm(d.nome + ' ' + (d.descricao || '') + ' ' + dkCatNome(d.categoria)).indexOf(tq) >= 0; }); }
  if (!dkS.carregado[dkChave(esc)]) h += '<div class="dk-vazio">Carregando…</div>';
  else if (!vis.length) h += '<div class="dk-vazio">' + (lix ? 'A lixeira está vazia.' : (q ? 'Nenhum documento com esse nome ou texto.' : 'Nenhum documento ainda.')) + '</div>';
  else h += '<div class="dk-lista">' + (dkS.vis[esc] = vis).map(function(d){ return dkLinha(d, esc, lix); }).join('') + '</div>';
  var rod = (!lix && L.length ? '<button type="button" class="btn-text" data-dk="zip"' + (zp ? ' disabled' : '') + '>Baixar tudo (.zip)</button>' : '') + (dkPodeLixeira() ? '<button type="button" class="btn-text" data-dk="lixeira">' + (lix ? '← Voltar aos documentos' : 'Ver lixeira') + '</button>' : '');
  if (rod) h += '<div class="dk-rod">' + rod + '</div>';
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

/* busca pelo CONTEÚDO (texto lido pelo escaneador): depois de uma pausa na digitação o servidor diz quais documentos desta ficha têm todas as palavras */
var dkBtT = {};
function dkBuscaTexto(esc){
  clearTimeout(dkBtT[esc]); var q = (dkS.q[esc] || '').trim();
  if (q.length < 3){ delete dkS.qt[esc]; return; }
  dkBtT[esc] = setTimeout(function(){
    dkApi(dkQuery(esc, false) + '&q=' + encodeURIComponent(q)).then(function(j){
      if ((dkS.q[esc] || '').trim() !== q) return;
      var ids = {}; (j.itens || []).forEach(function(d){ ids[d.id] = true; }); dkS.qt[esc] = { q: dkS.q[esc], ids: ids };
      var el = document.querySelector('[data-dkq="' + esc + '"]'), pos = el ? el.selectionStart : 0, tinha = el && document.activeElement === el;
      dkRefazer(esc); if (tinha){ var n = document.querySelector('[data-dkq="' + esc + '"]'); if (n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(x){} } }
    }).catch(function(){});
  }, 350);
}
/* ---------- envio ---------- */
/* vídeo/áudio grande: o servidor abre o envio, recebe partes de 8 MB (cada uma tenta até 3 vezes) e junta tudo ao concluir; se falhar, cancela e não deixa resto guardado */
function dkEnviarGrande(esc, f, cat, prog, extra){
  var tipo = esc.charAt(0), v = esc.slice(2), corpo = { nome: f.name, tam: f.size, categoria: cat || 'provas' }; corpo[tipo === 'c' ? 'cliente' : 'processo'] = v;
  if (extra) for (var k in extra) if (extra[k]) corpo[k] = extra[k];
  if (dkS.refNovo && dkS.refNovo[esc]) corpo.ref = dkS.refNovo[esc];
  return dkApi('/grande', 'POST', corpo).then(function(r){
    var id = r.id, P = r.parte, N = r.partes;
    function uma(n, t){ return dkApi('/grande/' + id + '/' + n, 'PUT', f.slice((n - 1) * P, Math.min(f.size, n * P))).catch(function(er){ if (t < 3 && !er.status) return uma(n, t + 1); throw er; }); }
    function parte(n){ if (n > N) return Promise.resolve(); return uma(n, 1).then(function(){ prog(Math.round(n * 100 / N)); return parte(n + 1); }); }
    return parte(1).then(function(){ return dkApi('/grande/' + id + '/concluir', 'POST', {}); }).catch(function(er){ dkApi('/grande/' + id, 'DELETE').catch(function(){}); throw er; });
  });
}
function dkEnviar(esc, arquivos, opc){
  arquivos = Array.prototype.slice.call(arquivos || []); if (!arquivos.length || dkS.enviando[esc]) return;
  var tipo = esc.charAt(0), v = esc.slice(2), filtro = (opc && opc.categoria) || dkS.filtro[esc] || '', ok = 0, falhas = [];
  dkS.enviando[esc] = { fez: 0, total: arquivos.length, nome: '' }; delete dkS.msg[esc]; if (dkS.lix[esc]) dkS.lix[esc] = false; dkRefazer(esc);
  function proximo(i){
    if (i >= arquivos.length) return Promise.resolve();
    var f = arquivos[i]; dkS.enviando[esc].fez = i; dkS.enviando[esc].nome = f.name; dkRefazer(esc);
    if (f.size > DK_MAX){
      if (f.size > dkLimite(f.name)){ falhas.push(f.name + ': passa de ' + (dkEhMidia(f.name) ? '500' : '100') + ' MB'); return proximo(i + 1); }
      return dkEnviarGrande(esc, f, filtro || (dkEhMidia(f.name) ? 'provas' : (dkAdivinha(f.name) || 'outros')), function(pc){ if (dkS.enviando[esc]){ dkS.enviando[esc].nome = f.name + ' (' + pc + '%)'; dkRefazer(esc); } }).then(function(){ ok++; }).catch(function(er){ falhas.push(f.name + ': ' + (er.message || 'não enviou')); }).then(function(){ return proximo(i + 1); });
    }
    var cab = { 'x-nome': encodeURIComponent(f.name), 'x-categoria': filtro || dkAdivinha(f.name) || 'outros', 'content-type': f.type || 'application/octet-stream' };
    cab[tipo === 'c' ? 'x-cliente' : 'x-processo'] = v;
    return dkApi('', 'POST', f, cab).then(function(r){ ok++; if (opc && opc.texto && r && r.id) return dkApi('/' + encodeURIComponent(r.id), 'PUT', { texto: opc.texto }).catch(function(){}); }).catch(function(er){ falhas.push(f.name + ': ' + (er.message || 'não enviou')); }).then(function(){ return proximo(i + 1); });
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
  if (a === 'escanear'){ if (typeof scAbrir === 'function') scAbrir(esc); return; }
  if (a === 'foto'){ var cam = box.querySelector('.dk-cam'); if (cam) cam.click(); return; }
  if (a === 'foto-x'){ var fl = dkS.fotos[esc] || [], ix = +b.getAttribute('data-i'); if (fl[ix]){ try{ URL.revokeObjectURL(fl[ix].url); }catch(x){} fl.splice(ix, 1); } dkRefazer(esc); return; }
  if (a === 'foto-limpar'){ dkFotosLimpar(esc); dkRefazer(esc); return; }
  if (a === 'foto-pdf'){ dkFotosEnviar(esc); return; }
  if (a === 'filtro'){ dkS.filtro[esc] = b.getAttribute('data-v') || ''; dkRefazer(esc); return; }
  if (a === 'lixeira'){ dkS.lix[esc] = !dkS.lix[esc]; dkS.ren = dkS.cat = dkS.exc = dkS.ap = ''; delete dkS.msg[esc]; dkRefazer(esc); dkCarregar(esc, true); return; }
  if (a === 'zip'){ dkZipBaixar(esc); return; }
  if (a === 'cancelar'){ dkS.ren = dkS.cat = dkS.exc = dkS.ap = ''; dkRefazer(esc); return; }
  if (!d) return;
  if (a === 'abrir'){
    if (dkVePrevia(d)){ var vl = (dkS.vis && dkS.vis[esc]) || dkDoEscopo(esc); vzAbrir(vl.filter(dkVePrevia), d.id); return; }
    window.open('/api/documentos/' + encodeURIComponent(d.id) + '/arquivo?baixar=1', '_blank', 'noopener'); return;
  }
  if (a === 'baixar'){ window.open('/api/documentos/' + encodeURIComponent(d.id) + '/arquivo?baixar=1', '_blank', 'noopener'); return; }
  if (a === 'ler'){ if (typeof lpLerDoc === 'function') lpLerDoc(esc.slice(2), d); return; }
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
  document.addEventListener('input', function(ev){ var t = ev.target; if (t && t.classList && t.classList.contains('dk-q')){ var esc = t.getAttribute('data-dkq'), pos = t.selectionStart; dkS.q[esc] = t.value; dkBuscaTexto(esc); dkRefazer(esc); var n = document.querySelector('[data-dkq="' + esc + '"]'); if (n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(x){} } } });
  document.addEventListener('change', function(ev){ var t = ev.target; if (t && t.classList && t.classList.contains('dk-cam')){ var bx = t.closest('[data-dkbox]'); if (bx){ dkFotosAdd(bx.getAttribute('data-dkbox'), t.files); t.value = ''; } return; } if (t && t.classList && t.classList.contains('dk-file')){ var box = t.closest('[data-dkbox]'); if (box){ dkEnviar(box.getAttribute('data-dkbox'), t.files); t.value = ''; } } });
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
    '.dk-scn summary{font-size:var(--t3);font-weight:600;padding:0 16px;border:1.5px solid var(--border);background:var(--surface);color:var(--ink);border-radius:12px;min-height:44px}' +
    '.dk-menu{position:absolute;right:0;top:calc(100% + 4px);z-index:30;background:var(--surface);border:1px solid var(--border);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:6px;min-width:200px;display:flex;flex-direction:column}.dk-menu button{min-height:44px;border:0;background:transparent;text-align:left;font:inherit;padding:0 12px;border-radius:10px;cursor:pointer;color:var(--ink)}.dk-menu button:hover{background:var(--surface-2,#f3f4f6)}.dk-perigo{color:#b42318!important}' +
    '.dk-q{width:100%;box-sizing:border-box;min-height:44px;border:1.5px solid var(--border);border-radius:10px;padding:0 12px;font:inherit;font-size:var(--t3);background:var(--surface);color:inherit;margin:0 0 8px}.dk-vazio{color:var(--ink-soft);font-size:var(--t3);padding:10px 2px}.dk-rod{margin-top:8px}' +
    '.dk-cam-bt{min-height:44px;flex:0 0 auto}.dk-foto{border:1.5px solid var(--border);border-radius:14px;padding:10px;margin:0 0 10px;background:var(--surface-2,#f3f4f6)}.dk-foto-t{font-size:var(--t3);font-weight:700;margin:0 0 8px}.dk-fotos{display:flex;gap:8px;overflow-x:auto;padding:2px 0 8px;-webkit-overflow-scrolling:touch}.dk-fo{position:relative;flex:0 0 auto;width:84px;height:112px;border-radius:8px;overflow:hidden;border:1px solid var(--border);background:#fff}.dk-fo img{width:100%;height:100%;object-fit:cover;display:block}.dk-fo b{position:absolute;left:3px;bottom:3px;background:rgba(0,0,0,.65);color:#fff;border-radius:6px;font-size:11px;padding:1px 5px}.dk-fo button{position:absolute;right:0;top:0;width:40px;height:40px;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:18px;line-height:1;border-radius:0 0 0 10px;cursor:pointer}.dk-foto-ac{display:flex;gap:8px;flex-wrap:wrap}.dk-foto-ac .btn{min-height:44px;flex:1 1 auto}' +
    '.dk-rc-lista{display:flex;flex-direction:column;gap:2px;margin:6px 0 10px;font-size:var(--t3)}.dk-rc-lista span{overflow-wrap:anywhere}.dk-rc-res{display:flex;flex-direction:column;margin:6px 0}.dk-rc-res button{min-height:44px;text-align:left;border:0;border-top:1px solid var(--border);background:transparent;font:inherit;color:inherit;padding:6px 2px;cursor:pointer;overflow-wrap:anywhere}.dk-rc-sel{border:1.5px solid var(--accent);border-radius:10px;padding:8px 10px;margin:6px 0;display:flex;align-items:center;gap:8px;justify-content:space-between}.dk-rc-ac{display:flex;flex-direction:column;gap:8px;margin-top:12px}.dk-rc-ac .btn{min-height:44px}';
  document.head.appendChild(st);
})();

/* ============ D3: Minutas ↔ Documentos ============
   Depois de gerar uma procuração/contrato: "Guardar na ficha" (o PDF vira documento do cliente) e "Anexar assinada" (a cópia assinada, marcada ✓).
   Nas listas de minutas aparece a situação; na Central de atenção, procuração/contrato gerados há 7 dias ou mais e ainda sem cópia assinada. */
var dkT = { itens: null, em: 0, carregando: null };
var DK_CAT_MODELO = { procuracao: 'procuracao', vistas: 'procuracao', substabelecimento: 'procuracao', contrato: 'contrato', declaracao: 'pessoais', residencia: 'pessoais' };
var DK_ASSINA = { procuracao: 1, vistas: 1, declaracao: 1, contrato: 1, substabelecimento: 1, residencia: 1, acordo: 1 };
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
function dkAposMudar(){ dkT.em = 0; dkT.qp = ''; dkT.qt = null; return dkTodosCarregar(true); }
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
    if (f.size > dkLimite(f.name)){ dkMsgMn('O arquivo passa de ' + (dkEhMidia(f.name) ? '500' : '100') + ' MB.'); return; }
    var envio = f.size > DK_MAX ? dkEnviarGrande('c:' + d.cid, f, dkCatDoModelo(d.modelo), function(pc){ dkMsgMn('Enviando… ' + pc + '%'); }, { processo: dkProcDigitos(d.processo), minuta: d.id, assinado: true }).then(function(r){ dkT.itens = (dkT.itens || []).concat([r]); dkS.carregado = {}; return r; }) : null;
    (envio || dkSubir(f, f.name, { cliente: d.cid, processo: dkProcDigitos(d.processo), categoria: dkCatDoModelo(d.modelo), minuta: d.id, assinado: true, mime: f.type }))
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
  return mnT.docs.filter(function(d){ return !d.arquivadaEm && d.geradoEm && (d.modelo === 'procuracao' || d.modelo === 'contrato') && Date.parse(d.geradoEm) <= corte && !dkMinAssinada(d); });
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

/* ============ D5: baixar tudo em .zip e estado da cópia ============
   O .zip é montado no aparelho (sem compressão: rápido e sem peso para o servidor). Cada arquivo lido entra no registro de ações, como qualquer abertura. */
var DK_CRC = null;
function dkCrc(u8){
  if (!DK_CRC){ DK_CRC = []; for (var n = 0; n < 256; n++){ var c0 = n; for (var k = 0; k < 8; k++) c0 = (c0 & 1) ? (0xEDB88320 ^ (c0 >>> 1)) : (c0 >>> 1); DK_CRC[n] = c0 >>> 0; } }
  var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = DK_CRC[(c ^ u8[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function dkU16(v){ return [v & 255, (v >>> 8) & 255]; }
function dkU32(v){ return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
function dkZipMontar(arqs){   /* arqs: [{ nome, dados: Uint8Array }] */
  var enc = new TextEncoder(), partes = [], central = [], desloc = 0, ag = new Date();
  var dt = (ag.getHours() << 11) | (ag.getMinutes() << 5) | (ag.getSeconds() >> 1), dd = ((ag.getFullYear() - 1980) << 9) | ((ag.getMonth() + 1) << 5) | ag.getDate();
  arqs.forEach(function(a){
    var nome = enc.encode(a.nome), crc = dkCrc(a.dados), n = a.dados.length;
    var loc = [0x50, 0x4b, 3, 4].concat(dkU16(20), dkU16(0x0800), dkU16(0), dkU16(dt), dkU16(dd), dkU32(crc), dkU32(n), dkU32(n), dkU16(nome.length), dkU16(0));
    partes.push(new Uint8Array(loc), nome, a.dados);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2].concat(dkU16(20), dkU16(20), dkU16(0x0800), dkU16(0), dkU16(dt), dkU16(dd), dkU32(crc), dkU32(n), dkU32(n), dkU16(nome.length), dkU16(0), dkU16(0), dkU16(0), dkU16(0), dkU32(0), dkU32(desloc))), nome);
    desloc += loc.length + nome.length + n;
  });
  var tamC = 0; central.forEach(function(x){ tamC += x.length; });
  var fim = new Uint8Array([0x50, 0x4b, 5, 6].concat(dkU16(0), dkU16(0), dkU16(arqs.length), dkU16(arqs.length), dkU32(tamC), dkU32(desloc), dkU16(0)));
  return new Blob(partes.concat(central, [fim]), { type: 'application/zip' });
}
function dkNomeSeguro(n){ return String(n || 'arquivo').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'arquivo'; }
function dkZipBaixar(esc){
  var L = dkDoEscopo(esc).filter(function(d){ return d.status !== 'lixeira'; }); if (!L.length || dkS.zip[esc]) return;
  var total = L.reduce(function(s, d){ return s + (d.tam || 0); }, 0);
  if (total > 300 * 1048576){ dkS.msg[esc] = { erro: 'Os arquivos somam ' + dkTam(total) + ', mais do que cabe num .zip só. Filtre por categoria e baixe por partes.' }; dkRefazer(esc); return; }
  dkS.zip[esc] = { fez: 0, total: L.length }; delete dkS.msg[esc]; dkRefazer(esc);
  var usados = {}, arqs = [];
  function proximo(i){
    if (i >= L.length) return Promise.resolve();
    var d = L[i]; dkS.zip[esc].fez = i + 1; dkRefazer(esc);
    return fetch('/api/documentos/' + encodeURIComponent(d.id) + '/arquivo?baixar=1', { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('Não consegui ler "' + d.nome + '".'); return r.arrayBuffer(); }).then(function(buf){
      var pasta = dkSeguro(dkCatNome(d.categoria)), nome = dkNomeSeguro(d.nome), cam = pasta + '/' + nome, k = 1;
      while (usados[cam.toLowerCase()]){ k++; cam = pasta + '/' + nome.replace(/(\.[A-Za-z0-9]{1,5})?$/, ' (' + k + ')$1'); }
      usados[cam.toLowerCase()] = 1; arqs.push({ nome: cam, dados: new Uint8Array(buf) });
    }).then(function(){ return proximo(i + 1); });
  }
  function dkSeguro(x){ return dkNomeSeguro(x); }
  var rot = esc.charAt(0) === 'c' ? (function(){ try{ var c = clienteById(esc.slice(2)); return c ? c.nome : 'cliente'; }catch(e){ return 'cliente'; } })() : (function(){ try{ return auFmtCnj(esc.slice(2)); }catch(e){ return esc.slice(2); } })();
  proximo(0).then(function(){
    var blob = dkZipMontar(arqs), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = dkNomeSeguro('Documentos - ' + rot) + '.zip'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    delete dkS.zip[esc]; dkS.msg[esc] = { ok: 'O .zip com ' + arqs.length + (arqs.length === 1 ? ' arquivo' : ' arquivos') + ' foi baixado.' }; dkRefazer(esc);
  }).catch(function(e){ delete dkS.zip[esc]; dkS.msg[esc] = { erro: e.message || 'Não consegui montar o .zip.' }; dkRefazer(esc); });
}
/* Configurações › Armazenamento de arquivos: estado da cópia em outro bucket (só o proprietário) */
function dkCopiaMontar(el){
  if (!el || !ppDono()) return;
  var box = document.createElement('div'); box.className = 'pt-linha dk-copia'; box.style.marginTop = '12px'; el.appendChild(box);
  function ver(){
    dkApi('/copia').then(function(c){
      var info = (typeof infoHtml === 'function') ? infoHtml('Cada arquivo enviado é copiado, uma vez, para um segundo bucket do R2 (horus-documentos-copia). Se o bucket principal tiver problema, os arquivos estão lá. A cópia gasta da mesma cota gratuita de 10 GB da conta (por isso o limite prático dos documentos cai pela metade).', 'Sobre a cópia dos documentos') : '';
      box.innerHTML = '<b>Cópia dos documentos em outro bucket</b> ' + info + '<br>' + (c.ligada ? (c.total ? c.copiados + ' de ' + c.total + ' arquivos copiados' + (c.faltam ? ' (faltam ' + c.faltam + ': copia sozinha todo dia)' : ' — tudo copiado') + '.' : 'Ainda não há documentos.') + (c.faltam ? ' <button type="button" class="btn btn-ghost pb-b" data-dkm="copia-agora">Copiar agora</button>' : '') : 'Ainda não ligada. Sem ela, os arquivos têm uma só cópia (a lixeira de 30 dias protege contra exclusão por engano).');
    }).catch(function(){ box.remove(); });
  }
  box.addEventListener('click', function(ev){ var b = ev.target.closest('[data-dkm="copia-agora"]'); if (!b) return; b.disabled = true; b.textContent = 'Copiando…'; dkApi('/copia/agora', 'POST', {}).then(ver).catch(function(e){ b.disabled = false; b.textContent = 'Copiar agora'; try{ toast(e.message); }catch(x){} }); });
  ver();
}

/* ============ D6: envio pelo celular ============
   (a) "Fotografar": cada foto vira uma página; "Enviar como PDF" monta UM PDF no aparelho (fotos reduzidas a ~1600 px, JPEG) e guarda como documento.
   (b) Compartilhar do Android: os arquivos chegam na caixa de recebidos da pessoa (servidor) e esta folha pergunta para onde vão
       (documento de um cliente/processo, ou Extratos). O iPhone não tem "Compartilhar para o app": o botão Enviar arquivo já oferece Fotos, Câmera e Arquivos. */
function dkFotosAdd(esc, files){
  var l = dkS.fotos[esc] = dkS.fotos[esc] || [];
  Array.prototype.forEach.call(files || [], function(f){ if (f && /^image\//.test(f.type || 'image/jpeg')) l.push({ f: f, url: URL.createObjectURL(f) }); });
  delete dkS.msg[esc]; dkRefazer(esc);
}
function dkFotosLimpar(esc){ (dkS.fotos[esc] || []).forEach(function(x){ try{ URL.revokeObjectURL(x.url); }catch(e){} }); dkS.fotos[esc] = []; }
function dkBandejaHtml(esc){
  var l = dkS.fotos[esc] || []; if (!l.length) return '';
  var e = escapeHtml, busy = !!dkS.enviando[esc];
  return '<div class="dk-foto"><div class="dk-foto-t">' + l.length + (l.length === 1 ? ' página fotografada' : ' páginas fotografadas') + '</div><div class="dk-fotos">' +
    l.map(function(x, i){ return '<span class="dk-fo"><img src="' + e(x.url) + '" alt="Página ' + (i + 1) + '"><b>' + (i + 1) + '</b><button type="button" data-dk="foto-x" data-i="' + i + '" aria-label="Remover a página ' + (i + 1) + '">×</button></span>'; }).join('') +
    '</div><div class="dk-foto-ac"><button type="button" class="btn" data-dk="foto"' + (busy ? ' disabled' : '') + '>Outra foto</button><button type="button" class="btn btn-primary" data-dk="foto-pdf"' + (busy ? ' disabled' : '') + '>Enviar como PDF</button><button type="button" class="btn-text" data-dk="foto-limpar"' + (busy ? ' disabled' : '') + '>Descartar</button></div></div>';
}
/* uma foto -> JPEG reduzido (lado maior até 1600 px, qualidade 0,8; fundo branco) */
function dkFotoJpeg(file){
  return new Promise(function(res, rej){
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function(){
      var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, 1600 / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)), c = document.createElement('canvas');
      c.width = cw; c.height = ch; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.drawImage(im, 0, 0, cw, ch);
      c.toBlob(function(b){ URL.revokeObjectURL(u); if (!b) return rej(new Error('Não consegui preparar a foto.')); b.arrayBuffer().then(function(ab){ res({ w: cw, h: ch, dados: new Uint8Array(ab) }); }, rej); }, 'image/jpeg', 0.8);
    };
    im.onerror = function(){ URL.revokeObjectURL(u); rej(new Error('Não consegui abrir a foto "' + (file.name || 'sem nome') + '".')); };
    im.src = u;
  });
}
/* PDF simples: uma imagem JPEG por página (A4, retrato ou paisagem conforme a foto, imagem centralizada e inteira).
   Cada imagem pode trazer `palavras` ([{ t, x0, y0, x1, y1 }] em pixels da imagem, lidas pelo OCR do escaneador): viram texto INVISÍVEL por cima da foto
   (fonte Helvetica, modo de desenho 3), então o PDF fica pesquisável e dá para copiar o texto, sem mudar a aparência da página. */
function dkPdfTexto(im, sc, ox, oy){
  if (!im.palavras || !im.palavras.length) return '';
  function f2(v){ return (Math.round(v * 100) / 100).toString(); }
  var s = '\nBT 3 Tr\n';
  im.palavras.forEach(function(p){
    var t = String(p.t || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?').replace(/([\\()])/g, '\\$1');
    if (!t.trim()) return;
    var h = Math.max(1, (p.y1 - p.y0) * sc), w = Math.max(1, (p.x1 - p.x0) * sc), size = Math.max(4, h * 0.85), nat = t.length * size * 0.5, tz = Math.max(10, Math.min(400, w / nat * 100));
    s += '/F1 ' + f2(size) + ' Tf ' + f2(tz) + ' Tz 1 0 0 1 ' + f2(ox + p.x0 * sc) + ' ' + f2(oy + (im.h - p.y1) * sc + h * 0.2) + ' Tm (' + t + ' ) Tj\n';
  });
  return s + 'ET';
}
function dkPdfMontar(imgs){
  var partes = [], offs = [], pos = 0, n = imgs.length, temTxt = imgs.some(function(x){ return x.palavras && x.palavras.length; }), tot = 2 + 3 * n + (temTxt ? 1 : 0), fnt = 3 + 3 * n;
  function lat1(t){ var u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i) & 255; return u; }   /* tudo ASCII, menos o texto lido (Latin-1/WinAnsi: acentos em 1 byte) */
  function add(x){ var u = typeof x === 'string' ? lat1(x) : x; partes.push(u); pos += u.length; }
  function obj(num, corpo){ offs[num] = pos; add(num + ' 0 obj\n' + corpo + '\nendobj\n'); }
  function f2(v){ return (Math.round(v * 100) / 100).toString(); }
  add('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + imgs.map(function(x, i){ return (3 + 3 * i) + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>');
  imgs.forEach(function(im, i){
    var pg = 3 + 3 * i, ct = 4 + 3 * i, ig = 5 + 3 * i, pw = im.h >= im.w ? 595 : 842, ph = im.h >= im.w ? 842 : 595, sc = Math.min(pw / im.w, ph / im.h), dw = im.w * sc, dh = im.h * sc, ox = (pw - dw) / 2, oy = (ph - dh) / 2;
    var cont = 'q ' + f2(dw) + ' 0 0 ' + f2(dh) + ' ' + f2(ox) + ' ' + f2(oy) + ' cm /Im0 Do Q' + dkPdfTexto(im, sc, ox, oy);
    obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + ig + ' 0 R >>' + (temTxt ? ' /Font << /F1 ' + fnt + ' 0 R >>' : '') + ' >> /Contents ' + ct + ' 0 R >>');
    obj(ct, '<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream');
    offs[ig] = pos; add(ig + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.dados.length + ' >>\nstream\n'); add(im.dados); add('\nendstream\nendobj\n');
  });
  if (temTxt) obj(fnt, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  var xr = pos; add('xref\n0 ' + (tot + 1) + '\n0000000000 65535 f \n');
  for (var k = 1; k <= tot; k++) add(('0000000000' + offs[k]).slice(-10) + ' 00000 n \n');
  add('trailer\n<< /Size ' + (tot + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF');
  return new Blob(partes, { type: 'application/pdf' });
}
function dkFotosEnviar(esc){
  var l = (dkS.fotos[esc] || []).slice(); if (!l.length || dkS.enviando[esc]) return;
  dkS.enviando[esc] = { fez: 0, total: 1, nome: 'montando o PDF com ' + l.length + (l.length === 1 ? ' página' : ' páginas') }; delete dkS.msg[esc]; dkRefazer(esc);
  var imgs = [];
  l.reduce(function(p, x){ return p.then(function(){ return dkFotoJpeg(x.f).then(function(j){ imgs.push(j); }); }); }, Promise.resolve()).then(function(){
    var d = new Date(), p2 = function(v){ return ('0' + v).slice(-2); }, nome = 'Documento escaneado ' + p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear() + '.pdf';
    var arq = new File([dkPdfMontar(imgs)], nome, { type: 'application/pdf' });
    dkFotosLimpar(esc); delete dkS.enviando[esc];
    dkEnviar(esc, [arq]);
  }).catch(function(er){ delete dkS.enviando[esc]; dkS.msg[esc] = { erro: er.message || 'Não consegui montar o PDF.' }; dkRefazer(esc); });
}

/* ----- Compartilhar do Android: para onde vão os arquivos que chegaram ----- */
var dkR = { itens: [], esc: '', cat: 'outros', q: '', msg: '', env: false };
function dkRPodeExtratos(){ try{ var p = ppPapel(); return p === 'proprietario' || p === 'advogado' || (p === 'familiar'); }catch(e){ return false; } }
function dkRNomeEsc(esc){
  try{ if (esc.charAt(0) === 'c'){ var c = clienteById(esc.slice(2)); return c ? c.nome : 'cliente'; } var v = prVinculo(esc.slice(2)); return auFmtCnj(esc.slice(2)) + (v && v.cliente ? ' · ' + v.cliente : ''); }catch(e){ return esc; }
}
function dkRResultados(q){
  var t = (typeof normNome === 'function' ? normNome(q) : String(q || '').toLowerCase()), dig = String(q || '').replace(/\D/g, ''), out = [];
  if (!t && !dig) return out;
  try{ (clientes || []).forEach(function(c){ if (out.length < 12 && t && normNome(c.nome).indexOf(t) >= 0) out.push({ esc: dkEscCli(c.id), nome: c.nome, sub: 'Cliente' }); }); }catch(e){}
  try{ var m = prMapa(); m.ordem.forEach(function(n){ if (out.length >= 12 || !dkProcDigitos(n)) return; var v = prVinculo(n), nm = v ? v.cliente : ''; if ((dig.length >= 4 && n.indexOf(dig) >= 0) || (t && nm && normNome(nm).indexOf(t) >= 0)) out.push({ esc: dkEscProc(n), nome: auFmtCnj(n), sub: nm || 'Processo' }); }); }catch(e){}
  return out;
}
function dkRDesenhar(){
  var corpo = qs('overlayDkRecC'); if (!corpo) return;
  var e = escapeHtml, n = dkR.itens.length, h = '<div class="f-sec"><div class="saldo-data">' + (n === 1 ? 'Chegou 1 arquivo pelo Compartilhar:' : 'Chegaram ' + n + ' arquivos pelo Compartilhar:') + '</div><div class="dk-rc-lista">' + dkR.itens.map(function(x){ return '<span>• ' + e(x.nome) + ' <small>' + e(dkTam(x.tam || 0)) + '</small></span>'; }).join('') + '</div>';
  if (dkR.msg) h += '<div class="dk-st ' + (dkR.msg.erro ? 'dk-erro' : 'dk-okm') + '" role="' + (dkR.msg.erro ? 'alert' : 'status') + '">' + e(dkR.msg.erro || dkR.msg.ok) + '</div>';
  if (dkR.esc){
    h += '<div class="dk-rc-sel"><span>Guardar em: <b>' + e(dkRNomeEsc(dkR.esc)) + '</b></span><button type="button" class="btn-text" data-dkr="trocar">Trocar</button></div>';
    h += '<label class="dk-rc-cat" style="display:block;font-size:var(--t3)">Categoria<select id="dkRCat" class="dk-in" style="margin-top:4px">' + dkS.cats.map(function(c){ return '<option value="' + e(c.id) + '"' + (c.id === dkR.cat ? ' selected' : '') + '>' + e(c.nome) + '</option>'; }).join('') + '</select></label>';
  } else {
    var res = dkRResultados(dkR.q);
    h += '<label style="display:block;font-size:var(--t3)">Guardar nos documentos de (nome do cliente ou nº do processo)<input id="dkRBusca" class="dk-in" style="margin-top:4px" type="search" autocomplete="off" value="' + e(dkR.q) + '" placeholder="Digite para procurar"></label>';
    h += '<div class="dk-rc-res">' + res.map(function(r){ return '<button type="button" data-dkr="esc" data-esc="' + e(r.esc) + '"><b>' + e(r.nome) + '</b><br><small>' + e(r.sub) + '</small></button>'; }).join('') + (dkR.q && !res.length ? '<div class="dk-vazio">Nada encontrado.</div>' : '') + '</div>';
  }
  h += '<div class="dk-rc-ac">' + (dkR.esc ? '<button type="button" class="btn btn-primary" data-dkr="guardar"' + (dkR.env ? ' disabled' : '') + '>' + (dkR.env ? 'Guardando…' : 'Guardar ' + (n === 1 ? 'o arquivo' : 'os ' + n + ' arquivos')) + '</button>' : '') +
    (dkRPodeExtratos() ? '<button type="button" class="btn" data-dkr="extratos">São extratos: levar para Extratos</button>' : '') + '<button type="button" class="btn-text" data-dkr="depois">Decidir depois</button></div></div>';
  corpo.innerHTML = h;
}
function dkRGuardar(){
  if (!dkR.esc || dkR.env) return; var tipo = dkR.esc.charAt(0), v = dkR.esc.slice(2), cat = (qs('dkRCat') && qs('dkRCat').value) || dkR.cat || 'outros', ok = 0, falhas = [], itens = dkR.itens.slice();
  dkR.env = true; dkR.msg = ''; dkRDesenhar();
  function um(i){
    if (i >= itens.length) return Promise.resolve();
    var it = itens[i];
    return fetch('/api/recebidos/' + encodeURIComponent(it.id) + '?bin=1', { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('não consegui ler'); return r.blob(); }).then(function(b){
      if (b.size > DK_MAX) throw new Error('passa de 25 MB');
      var cab = { 'x-nome': encodeURIComponent(it.nome), 'x-categoria': cat, 'content-type': dkMimeDe(it.nome) }; cab[tipo === 'c' ? 'x-cliente' : 'x-processo'] = v;
      return dkApi('', 'POST', b, cab);
    }).then(function(){ ok++; return fetch('/api/recebidos/' + encodeURIComponent(it.id), { method: 'DELETE', credentials: 'same-origin' }).catch(function(){}); })
      .catch(function(er){ falhas.push(it.nome + ': ' + (er.message || 'não guardou')); }).then(function(){ return um(i + 1); });
  }
  um(0).then(function(){
    dkR.env = false; dkS.carregado = {}; dkT.em = 0; dkR.itens = dkR.itens.filter(function(x){ return falhas.some(function(f){ return f.indexOf(x.nome + ':') === 0; }); });
    if (!falhas.length){ var ov = qs('overlayDkRec'); if (ov) ov.classList.remove('show'); try{ toast(ok === 1 ? 'Arquivo guardado em ' + dkRNomeEsc(dkR.esc) + '.' : ok + ' arquivos guardados em ' + dkRNomeEsc(dkR.esc) + '.'); }catch(x){} dkAposMudar(); return; }
    dkR.msg = { erro: (ok ? ok + ' guardado(s). ' : '') + 'Não guardei: ' + falhas.join(' · ') }; dkRDesenhar(); dkAposMudar();
  });
}
function dkMimeDe(nome){ var x = (String(nome).match(/\.([A-Za-z0-9]+)$/) || [])[1]; x = (x || '').toLowerCase(); return ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', txt: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })[x] || 'application/octet-stream'; }
function dkChegou(n){
  var ov = sgMontar('overlayDkRec', 'Arquivos recebidos');
  if (!ov.getAttribute('data-dkr')){
    ov.setAttribute('data-dkr', '1');
    ov.addEventListener('click', function(ev){
      var b = ev.target.closest ? ev.target.closest('[data-dkr]') : null; if (!b || b === ov) return; var a = b.getAttribute('data-dkr');
      if (a === 'esc'){ dkR.esc = b.getAttribute('data-esc'); dkR.cat = dkAdivinha((dkR.itens[0] || {}).nome || '') || 'outros'; dkRDesenhar(); }
      else if (a === 'trocar'){ dkR.esc = ''; dkRDesenhar(); var i = qs('dkRBusca'); if (i) i.focus(); }
      else if (a === 'guardar') dkRGuardar();
      else if (a === 'depois'){ ov.classList.remove('show'); try{ toast('Os arquivos ficam esperando em Extratos.'); }catch(x){} }
      else if (a === 'extratos'){ ov.classList.remove('show'); try{ setActiveTab('extratos'); }catch(x){} }
    });
    ov.addEventListener('input', function(ev){ if (ev.target && ev.target.id === 'dkRBusca'){ dkR.q = ev.target.value; var pos = ev.target.selectionStart; dkRDesenhar(); var i = qs('dkRBusca'); if (i){ i.focus(); try{ i.setSelectionRange(pos, pos); }catch(x){} } } });
    ov.addEventListener('change', function(ev){ if (ev.target && ev.target.id === 'dkRCat') dkR.cat = ev.target.value; });
  }
  dkR.esc = ''; dkR.q = ''; dkR.msg = ''; dkR.env = false;
  return Promise.all([pbApi('/api/recebidos'), dkS.cats.length ? Promise.resolve() : dkApi('').then(function(j){ if (j.categorias) dkS.cats = j.categorias; })]).then(function(r){
    var l = (r[0].itens || []).slice(-Math.max(1, n)); dkR.itens = l;
    if (!l.length) return false;
    dkRDesenhar(); ov.classList.add('show'); return true;
  }).catch(function(){ return false; });
}
window.dkChegou = dkChegou;
window.__horusTeste = Object.assign(window.__horusTeste || {}, { dkChegou: dkChegou, dkPdfMontar: dkPdfMontar, dkBuscarExtra: dkBuscarExtra });

/* ============ D7: anexar documento a uma publicação ou a um passo; busca por nome ============
   O documento continua sendo do processo (aparece na aba Documentos dele); `ref` ("pub:<id>" ou "passo:<id>") só marca de qual publicação/passo ele veio. */
function dkAnexoInner(ref, dig){
  var e = escapeHtml, l = (dkT.itens || []).filter(function(x){ return x.ref === ref && x.status !== 'lixeira'; });
  var h = l.length ? '<div class="dk-anx-t">Documentos anexados</div>' + l.map(function(d){ return '<button type="button" class="dk-anx-a" data-dkx2="abrir" data-id="' + e(d.id) + '">' + e(d.nome) + ' <small>' + e(dkTam(d.tam)) + '</small></button>'; }).join('') : '';
  if (dig) h += '<button type="button" class="btn-text dk-anx-n" data-dkx2="anexar">Anexar documento</button><input type="file" class="dk-anx-f" hidden>';
  return h;
}
function dkAnexoRefazer(ref){ Array.prototype.forEach.call(document.querySelectorAll('[data-dkanx="' + ref + '"]'), function(b){ b.innerHTML = dkAnexoInner(ref, b.getAttribute('data-proc') || ''); }); }
function dkAnexoHtml(ref, proc){
  if (!dkPode() || !ref) return '';
  var dig = dkProcDigitos(proc);
  dkTodosCarregar().then(function(){ dkAnexoRefazer(ref); });
  return '<div class="dk-anx" data-dkanx="' + escapeHtml(ref) + '" data-proc="' + escapeHtml(dig) + '">' + dkAnexoInner(ref, dig) + '</div>';
}
document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('[data-dkx2]') : null; if (!b) return;
  var a = b.getAttribute('data-dkx2'), box = b.closest('.dk-anx'); ev.preventDefault(); ev.stopPropagation();
  if (a === 'abrir'){ var did = b.getAttribute('data-id'), dd = (dkT.itens || []).filter(function(x){ return x.id === did; })[0]; if (dd && dkVePrevia(dd)) vzAbrir([dd], 0); else window.open('/api/documentos/' + encodeURIComponent(did) + '/arquivo' + (dd && !dkVePrevia(dd) ? '?baixar=1' : ''), '_blank', 'noopener'); }
  else if (a === 'anexar' && box){ var i = box.querySelector('.dk-anx-f'); if (i) i.click(); }
}, true);
document.addEventListener('change', function(ev){
  var t = ev.target; if (!t || !t.classList || !t.classList.contains('dk-anx-f')) return;
  var box = t.closest('.dk-anx'), f = t.files && t.files[0]; t.value = ''; if (!box || !f) return;
  var ref = box.getAttribute('data-dkanx'), dig = box.getAttribute('data-proc'), esc = 'p:' + dig;
  var btn = box.querySelector('.dk-anx-n'); if (btn){ btn.disabled = true; btn.textContent = 'Enviando…'; }
  var go;
  if (f.size > DK_MAX){
    if (f.size > dkLimite(f.name)){ try{ toast('Esse arquivo é grande demais: o limite é 100 MB (vídeo e áudio até 500 MB).'); }catch(x){} dkAnexoRefazer(ref); return; }
    dkS.refNovo = dkS.refNovo || {}; dkS.refNovo[esc] = ref;
    go = dkEnviarGrande(esc, f, dkEhMidia(f.name) ? 'provas' : (dkAdivinha(f.name) || 'outros'), function(pc){ if (btn) btn.textContent = 'Enviando… ' + pc + '%'; }).then(function(){ delete dkS.refNovo[esc]; }, function(er){ delete dkS.refNovo[esc]; throw er; });
  } else go = dkApi('', 'POST', f, { 'x-nome': encodeURIComponent(f.name), 'x-categoria': dkAdivinha(f.name) || 'outros', 'x-processo': dig, 'x-ref': ref, 'content-type': f.type || 'application/octet-stream' });
  go.then(function(){ dkS.carregado = {}; try{ toast('Documento anexado.'); }catch(x){} return dkAposMudar(); }).catch(function(er){ try{ toast('Não anexei: ' + (er.message || 'erro')); }catch(x){} }).then(function(){ dkAnexoRefazer(ref); });
});
/* busca global (Início): documentos pelo nome */
function dkBuscarExtra(q){
  if (!dkPode()) return [];
  var jaTinha = !!dkT.itens && Date.now() - dkT.em < 120000;   /* só refaz a busca quando a lista acabou de chegar (senão a busca chamaria a si mesma sem parar) */
  dkTodosCarregar().then(function(){ if (jaTinha) return; var i = qs('buscaGlobalInput'); if (i && i.value && document.activeElement === i) i.dispatchEvent(new Event('input')); });
  var nq = dkNorm(q); if (!dkT.itens || nq.length < 2) return [];
  /* conteúdo lido (escaneador): depois de uma pausa, o servidor diz quais documentos têm o texto; a busca é refeita sozinha quando a resposta chega */
  var porTexto = (dkT.qt && dkT.qt.q === nq) ? dkT.qt.ids : {};
  if (nq.length >= 3 && dkT.qp !== nq){
    dkT.qp = nq; clearTimeout(dkT.qT);
    dkT.qT = setTimeout(function(){
      dkApi('?q=' + encodeURIComponent(q)).then(function(j){
        var ids = {}; (j.itens || []).forEach(function(d){ ids[d.id] = true; }); dkT.qt = { q: nq, ids: ids };
        var i = qs('buscaGlobalInput'); if (i && dkNorm(i.value) === nq && document.activeElement === i) i.dispatchEvent(new Event('input'));
      }).catch(function(){});
    }, 400);
  }
  var out = [];
  dkT.itens.forEach(function(d){
    if (out.length >= 5 || d.status === 'lixeira') return;
    var noTexto = !!porTexto[d.id];
    if (!noTexto && dkNorm(d.nome + ' ' + (d.descricao || '')).indexOf(nq) < 0) return;
    var onde = d.clienteId ? (function(){ try{ var c = clienteById(d.clienteId); return c ? c.nome : ''; }catch(x){ return ''; } })() : (d.processo ? auFmtCnj(d.processo) : '');
    out.push({ tipo: 'documento', id: d.id, titulo: d.nome, sub: dkCatNome(d.categoria) + (onde ? ' · ' + onde : '') + (noTexto ? ' · achado no texto' : '') });
  });
  return out;
}
function dkIrParaDoc(id){
  var d = (dkT.itens || []).filter(function(x){ return x.id === id; })[0]; if (!d) return;
  if (d.clienteId){
    abrirPerfilCliente(d.clienteId);
    setTimeout(function(){ var b = document.querySelector('#perfilBody [data-pf="aba"][data-v="doc"]'); if (b) b.click(); }, 500);
  } else if (d.processo){
    prAbrir(d.processo);
    setTimeout(function(){ var b = document.querySelector('#prAbas [data-v="docs"]'); if (b) b.click(); }, 500);
  }
}
window.dkBuscarExtra = dkBuscarExtra; window.dkIrParaDoc = dkIrParaDoc; window.dkAnexoHtml = dkAnexoHtml;
(function(){
  var st = document.createElement('style');
  st.textContent = '.dk-anx{display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin-top:6px}.dk-anx-t{font-size:var(--t2);font-weight:700;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.04em;margin-top:4px}.dk-anx-a{min-height:44px;border:0;background:transparent;font:inherit;font-size:var(--t3);color:var(--accent);text-align:left;cursor:pointer;padding:2px 0;overflow-wrap:anywhere;max-width:100%}.dk-anx-a small{color:var(--ink-soft)}.dk-anx-n{min-height:44px}';
  document.head.appendChild(st);
})();
window.__horusTeste = Object.assign(window.__horusTeste || {}, { dkAnexoHtml: dkAnexoHtml, dkBuscarExtra: dkBuscarExtra });
