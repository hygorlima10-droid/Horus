/* Ler dados de um documento (RG/CIN, CNH, CPF, comprovante de residência) e preencher a ficha do cliente.  Prefixo ld.
   O texto vem do próprio aparelho (PDF com texto, ou OCR Tesseract já usado no escaneador); a extração é cliente/extrator-pessoa.js (sem IA, nada sai do aparelho,
   exceto a consulta de CEP que o cadastro já faz). A pessoa SEMPRE confere numa folha ("Conferir dados lidos"): nada é gravado sem marcar, campo já preenchido
   só é trocado se for marcado, e se o nome do documento não for o do cliente nada vem marcado.
   Portas: (1) ao terminar de escanear na ficha do cliente (lpOferecer, chamada por scFinalizar); (2) menu ⋯ do documento "Ler dados do documento" (data-dk="ler");
   (3) "Ler de um documento" na folha da minuta (data-mna="ler"); (4) botão "Preencher lendo um documento" no cadastro do cliente (novo ou existente). */
var lpS = null;
function lpEl(id){ return document.getElementById(id); }
var LP_CAMPOS_FICHA = ['sexo', 'nacionalidade', 'cpf', 'rg', 'rgOrgao', 'cep', 'logradouro', 'numero', 'bairro', 'cidade', 'uf'];
function lpCss(){
  if (lpEl('lpCss')) return;
  var st = document.createElement('style'); st.id = 'lpCss';
  st.textContent =
    '.lp{position:fixed;inset:0;z-index:8700;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45)}' +
    '.lp-card{width:100%;max-width:640px;max-height:94vh;display:flex;flex-direction:column;background:var(--surface);color:var(--ink);border-radius:18px 18px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.25)}' +
    '@media(min-width:700px){.lp{align-items:center}.lp-card{border-radius:18px;max-height:88vh}}' +
    '.lp-top{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--border)}.lp-top b{flex:1;font-size:var(--t4);min-width:0}.lp-top small{display:block;color:var(--ink-soft);font-size:var(--t2);font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.lp-x{min-width:44px;min-height:44px;border:1px solid var(--border);background:var(--surface);color:var(--ink);border-radius:12px;font-size:22px;line-height:1;cursor:pointer}' +
    '.lp-corpo{flex:1 1 auto;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 14px;display:flex;flex-direction:column;gap:10px}' +
    '.lp-pe{display:flex;gap:8px;flex-wrap:wrap;padding:10px 14px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--border)}.lp-pe .btn{min-height:46px;flex:1 1 150px}' +
    '.lp-aviso{border:1px solid var(--border);border-left:4px solid #d97706;border-radius:10px;padding:8px 10px;font-size:var(--t3);line-height:1.45;background:var(--surface)}.lp-aviso.lp-ruim{border-left-color:#dc2626}.lp-aviso.lp-bom{border-left-color:#16a34a}' +
    '.lp-fl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)}' +
    '.lp-ck{display:flex;align-items:center;gap:8px;min-height:44px;min-width:44px;cursor:pointer}.lp-ck input{width:22px;height:22px}' +
    '.lp-rot{font-size:var(--t2);color:var(--ink-soft);display:flex;gap:6px;flex-wrap:wrap;align-items:center}.lp-rot b{color:var(--ink);font-size:var(--t3)}' +
    '.lp-in{width:100%;min-height:44px;box-sizing:border-box;border:1px solid var(--border);border-radius:10px;padding:6px 10px;background:var(--surface);color:var(--ink);font-size:var(--t4)}' +
    '.lp-at{grid-column:2;font-size:var(--t2);color:var(--ink-soft)}.lp-at.lp-dif{color:#b45309}' +
    '.lp-selo{font-size:var(--t2);border-radius:10px;padding:1px 8px;border:1px solid var(--border)}.lp-s-provado{color:#166534;background:#dcfce7;border-color:#86efac}.lp-s-lido{color:#1e3a8a;background:#dbeafe;border-color:#93c5fd}.lp-s-incerto{color:#92400e;background:#fef3c7;border-color:#fcd34d}' +
    '.lp-doc{display:flex;flex-direction:column;gap:6px}.lp-doc button{text-align:left;min-height:48px;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:var(--ink);padding:8px 12px;cursor:pointer;font-size:var(--t3)}.lp-doc small{display:block;color:var(--ink-soft)}' +
    '.lp-pb{height:6px;border-radius:3px;background:var(--border);overflow:hidden}.lp-pb i{display:block;height:100%;background:var(--accent,#0f766e);width:35%;animation:ldmove 1.2s ease-in-out infinite alternate}@keyframes ldmove{to{margin-left:65%}}' +
    '.cfq-ler{margin:0 0 10px}.cfq-ler .btn{width:100%;min-height:44px}';
  document.head.appendChild(st);
}
/* ---------- texto do arquivo (no aparelho) ---------- */
function lpPdfTexto(buf){
  return extCarregarPdfJs().then(function(pdfjs){
    return pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise.then(function(doc){
      var n = Math.min(doc.numPages, 4), out = [];
      function pag(i){
        if (i > n) return Promise.resolve(out.join('\n'));
        return doc.getPage(i).then(function(p){ return p.getTextContent(); }).then(function(tc){
          var linhas = [], atual = [], y0 = null;
          tc.items.forEach(function(it){
            var y = it.transform ? it.transform[5] : 0, alt = Math.max(4, (it.height || 10) * 0.6);
            if (y0 !== null && Math.abs(y - y0) > alt && atual.length){ linhas.push(atual.join(' ')); atual = []; }
            y0 = y; if (it.str) atual.push(it.str);
            if (it.hasEOL && atual.length){ linhas.push(atual.join(' ')); atual = []; y0 = null; }
          });
          if (atual.length) linhas.push(atual.join(' '));
          out.push(linhas.join('\n')); return pag(i + 1);
        });
      }
      return pag(1);
    });
  });
}
function lpOcr(blobs, prog){
  return dcmOcrCarregar().then(function(T){
    var cfg = Object.assign({ langPath: DCM_OCR_LANG }, window.__dcmOcrCfg || {});
    return T.createWorker('por', 1, cfg).then(function(w){
      var out = [];
      function uma(i){
        if (i >= blobs.length) return Promise.resolve();
        if (prog) prog(i, blobs.length);
        return w.recognize(blobs[i]).then(function(r){ out.push(String((r && r.data && r.data.text) || '')); return uma(i + 1); });
      }
      return uma(0).then(function(){ try{ w.terminate(); }catch(e){} return out.join('\n'); }, function(er){ try{ w.terminate(); }catch(e){} throw er; });
    });
  });
}
/* buf + tipo ('pdf', 'jpeg', 'png', …) → texto com linhas. PDF com texto (CNH-e, conta de luz, PDF escaneado pelo Horus) não precisa de OCR. */
function lpTextoDeBuffer(buf, tipo, prog){
  tipo = String(tipo || '').toLowerCase();
  if (tipo === 'pdf'){
    return lpPdfTexto(buf).then(function(t){
      if (String(t || '').replace(/\s+/g, '').length >= 60) return t;
      if (prog) prog(-1, 0);
      return dcmPdfPaginasPng(buf, '', 2).then(function(pgs){ return lpOcr(pgs.map(function(b){ return new Blob([b], { type: 'image/png' }); }), prog); });
    });
  }
  if (/^(jpeg|jpg|png|webp|gif)$/.test(tipo)) return lpOcr([new Blob([buf], { type: 'image/' + (tipo === 'jpg' ? 'jpeg' : tipo) })], prog);
  return Promise.reject(new Error('Este tipo de arquivo não dá para ler aqui. Use PDF ou foto (JPG/PNG).'));
}
function lpTextoDoDoc(d, prog){
  return fetch('/api/documentos/' + encodeURIComponent(d.id) + '/arquivo', { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('Não consegui abrir o arquivo.'); return r.arrayBuffer(); })
    .then(function(buf){ return lpTextoDeBuffer(buf, d.tipo, prog); });
}
/* ---------- comparar o nome do documento com o da ficha ---------- */
var LP_PART = { DE: 1, DA: 1, DO: 1, DAS: 1, DOS: 1, E: 1 };
function lpTokens(n){ return exNorm(n).replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(function(t){ return t && !LP_PART[t]; }); }
function lpParecido(a, b){
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  var i = 0, j = 0, dif = 0;
  while (i < a.length && j < b.length){ if (a[i] === b[j]){ i++; j++; continue; } if (++dif > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return dif + (a.length - i) + (b.length - j) <= 1;
}
function lpMesmaPessoa(a, b){
  var ta = lpTokens(a), tb = lpTokens(b); if (!ta.length || !tb.length) return true;
  var c = ta.length <= tb.length ? ta : tb, l = ta.length <= tb.length ? tb : ta; if (c.length < 2) return c[0] === l[0] && l.length === 1;
  return c.every(function(t){ return l.some(function(u){ return lpParecido(t, u); }); });
}
/* ---------- a folha ---------- */
function lpFicha(alvo){
  if (alvo.form){ var l = cfqLerCampos(); return { nome: (qs('cliNomeInput') || {}).value || '', qual: l, pj: false }; }
  var c = clienteById(alvo.id); if (!c) return null;
  return { nome: c.nome || '', qual: c.qual || {}, pj: qlEhPJ(c), cliente: c };
}
function lpIgual(k, a, b){
  var f = function(x){ x = String(x == null ? '' : x).trim(); return /^(cpf|cep)$/.test(k) ? qlDigitos(x) : exNorm(x).replace(/\s+/g, ' ').replace(/[.\/]/g, ''); };
  return f(a) === f(b) && f(a) !== '';
}
function lpMontarLinhas(res, ficha, form){
  var linhas = [], nm = lpNomeLido(res);
  if (form && nm && !String(ficha.nome || '').trim()) linhas.push({ k: 'nome', rot: 'Nome', v: nm, sel: 'lido', obs: 'confira a grafia', atual: '', igual: false, marcado: true, base: false });
  res.campos.forEach(function(c){
    if (c.k === 'nome') return;
    var atual = ficha.qual[c.k] == null ? '' : String(ficha.qual[c.k]);
    var igual = lpIgual(c.k, atual, c.v), vazio = !String(atual).trim();
    linhas.push({ k: c.k, rot: c.rot, v: c.v, sel: c.sel, obs: c.obs, atual: atual, igual: igual, marcado: !igual && vazio && c.sel !== 'incerto', base: false });
  });
  return linhas;
}
function lpNomeLido(res){ var n = res.campos.filter(function(c){ return c.k === 'nome'; })[0]; return n ? n.v : ''; }
function lpAbrir(opc){   /* opc: { alvo: { id } | { form: true }, origem: 'nome do arquivo', texto | promessa (Promise<texto>), semGuardar } */
  lpCss(); lpFechar();
  var ficha = lpFicha(opc.alvo); if (!ficha) return;
  lpS = { alvo: opc.alvo, origem: opc.origem || '', fase: 'lendo', msg: '', semGuardar: !!opc.semGuardar, tok: (lpS && lpS.tok || 0) + 1 };
  var ov = document.createElement('div'); ov.id = 'lpOv'; ov.className = 'lp'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Conferir dados lidos');
  ov.innerHTML = '<div class="lp-card"><div class="lp-top" id="lpTopo"></div><div class="lp-corpo" id="lpCorpo"></div><div class="lp-pe" id="lpPe"></div></div>';
  document.body.appendChild(ov);
  lpDesenhar();
  var tok = lpS.tok;
  var prog = function(i, n){ if (tok !== lpS.tok) return; lpS.passo = i < 0 ? 'Lendo as páginas como imagem…' : (n > 1 ? 'Lendo a página ' + (i + 1) + ' de ' + n + '…' : 'Lendo o documento…'); var p = lpEl('lpPasso'); if (p) p.textContent = lpS.passo; };
  Promise.resolve(opc.texto != null ? opc.texto : opc.promessa(prog)).then(function(texto){
    if (!lpEl('lpOv') || tok !== lpS.tok) return;
    lpS.res = exAnalisar(texto, { sexo: qlSexo(ficha.qual) });
    lpS.linhas = lpMontarLinhas(lpS.res, ficha, !!opc.alvo.form);
    lpS.nomeLido = lpNomeLido(lpS.res);
    var nomeFicha = ficha.nome;
    lpS.outraPessoa = !!(lpS.nomeLido && nomeFicha && !lpMesmaPessoa(lpS.nomeLido, nomeFicha));
    if (lpS.outraPessoa) lpS.linhas.forEach(function(l){ l.marcado = false; });
    lpS.nomeFicha = nomeFicha;
    lpS.fase = lpS.linhas.length || lpS.nomeLido ? 'conferir' : 'nada'; lpDesenhar();
    var cep = lpS.linhas.filter(function(l){ return l.k === 'cep'; })[0];
    if (cep && qlDigitos(cep.v).length === 8 && typeof cfqConsultarCep === 'function') lpConsultaCep(cep, tok);
  }).catch(function(er){ if (!lpEl('lpOv') || tok !== lpS.tok) return; lpS.fase = 'erro'; lpS.msg = (er && er.message) || 'Não consegui ler este documento.'; lpDesenhar(); });
}
/* o CEP existe na base dos Correios? Então rua, bairro, cidade e UF vêm de lá (o número da casa continua o do documento) */
function lpConsultaCep(cep, tok){
  cfqConsultarCep(qlDigitos(cep.v), 0, false, function(o){
    if (!lpS || tok !== lpS.tok || !lpEl('lpOv')) return;
    lpLerCampos();   /* guarda o que a pessoa já digitou antes de a base trocar valores */
    if (o){
      cep.sel = 'provado'; cep.obs = 'o CEP existe na base dos Correios';
      var mapa = { logradouro: o.log, bairro: o.bai, cidade: o.cid, uf: o.uf };
      Object.keys(mapa).forEach(function(k){
        var v = mapa[k]; if (!v) return;
        var l = lpS.linhas.filter(function(x){ return x.k === k; })[0];
        if (l){ if (exNorm(l.v) !== exNorm(v)) l.obs = 'da base dos Correios (no documento: ' + l.v + ')'; l.v = v; l.sel = 'provado'; l.igual = lpIgual(k, l.atual, v); if (l.igual) l.marcado = false; }
        else { var at = (lpFicha(lpS.alvo) || { qual: {} }).qual[k]; var vazio = !String(at || '').trim();
          lpS.linhas.push({ k: k, rot: ({ logradouro: 'Rua, avenida ou fazenda', bairro: 'Bairro ou setor', cidade: 'Cidade', uf: 'UF' })[k], v: v, sel: 'provado', obs: 'da base dos Correios', atual: at || '', igual: lpIgual(k, at, v), marcado: vazio && !lpS.outraPessoa, base: true }); }
      });
      var ordem = ['nome', 'sexo', 'nacionalidade', 'cpf', 'rg', 'rgOrgao', 'cep', 'logradouro', 'numero', 'bairro', 'cidade', 'uf'];
      lpS.linhas.sort(function(a, b){ return ordem.indexOf(a.k) - ordem.indexOf(b.k); });
    } else if (o === null){ cep.obs = 'não consegui conferir o CEP agora (sem internet ou CEP novo); confira com o documento'; }
    lpDesenhar();
  });
}
function lpRotuloSelo(s){ return s === 'provado' ? '✔ conferido' : (s === 'incerto' ? '? incerto' : '● lido'); }
function lpValorEntrada(l){
  var e = escapeHtml;
  if (l.k === 'sexo') return '<select class="lp-in" data-lpv="sexo" aria-label="Sexo"><option value="M"' + (l.v === 'M' ? ' selected' : '') + '>Masculino</option><option value="F"' + (l.v === 'F' ? ' selected' : '') + '>Feminino</option></select>';
  return '<input type="text" class="lp-in" data-lpv="' + e(l.k) + '" value="' + e(l.v) + '" aria-label="' + e(l.rot) + '" autocomplete="off"' + (/^(cpf|cep|rg|numero)$/.test(l.k) ? ' inputmode="' + (l.k === 'rg' ? 'text' : 'numeric') + '"' : '') + '>';
}
function lpValorLegivel(l, v){ return l.k === 'sexo' ? (v === 'F' ? 'Feminino' : (v === 'M' ? 'Masculino' : '')) : v; }
function lpDesenhar(){
  var topo = lpEl('lpTopo'), corpo = lpEl('lpCorpo'), pe = lpEl('lpPe'); if (!topo || !lpS) return;
  var e = escapeHtml, f = lpS.fase, sub = (lpS.res && lpS.res.tipoNome ? lpS.res.tipoNome + ' · ' : '') + (lpS.origem || '');
  topo.innerHTML = '<b>' + (f === 'escolher' ? 'Ler dados de um documento' : (f === 'origem' ? 'Preencher lendo um documento' : 'Conferir dados lidos')) + (sub && f !== 'escolher' && f !== 'origem' ? '<small>' + e(sub) + '</small>' : '') + '</b><button type="button" class="lp-x" data-lp="fechar" aria-label="Fechar">×</button>';
  if (f === 'lendo'){ corpo.innerHTML = '<div class="lp-aviso" role="status"><span id="lpPasso">' + e(lpS.passo || 'Lendo o documento…') + '</span><br><small>A leitura é feita neste aparelho. Na primeira vez o leitor de texto é baixado (cerca de 12 MB).</small></div><div class="lp-pb"><i></i></div>'; pe.innerHTML = '<button type="button" class="btn" data-lp="fechar">Cancelar</button>'; return; }
  if (f === 'erro'){ corpo.innerHTML = '<div class="lp-aviso lp-ruim" role="alert">' + e(lpS.msg) + '</div>'; pe.innerHTML = '<button type="button" class="btn btn-primary" data-lp="fechar">Fechar</button>'; return; }
  if (f === 'nada'){ corpo.innerHTML = '<div class="lp-aviso lp-ruim">Não achei dados de pessoa neste documento.<br><small>Dicas: foto reta, sem reflexo, com boa luz e a folha inteira; ou use "Escanear" para endireitar e limpar. Também dá para digitar na ficha.</small></div>'; pe.innerHTML = '<button type="button" class="btn btn-primary" data-lp="fechar">Fechar</button>'; return; }
  if (f === 'origem'){
    corpo.innerHTML = '<div class="saldo-data">Escolha como ler. O app procura nome, CPF, RG, órgão emissor e endereço e mostra tudo para você conferir antes de preencher. Nada é enviado para fora do aparelho.</div>' +
      '<div class="lp-doc"><button type="button" data-lp="escanear-form"><b>Escanear com a câmera</b><small>Endireita a folha e lê (RG, CNH, CPF ou comprovante de residência)</small></button><button type="button" data-lp="arquivo-form"><b>Escolher uma foto ou PDF</b><small>Do celular ou do computador</small></button></div>' +
      '<input type="file" id="lpArq" accept="application/pdf,image/*" hidden>' +
      (lpS.semGuardar ? '<div class="saldo-data">O documento lido aqui não é guardado. Para guardá-lo, envie na aba Documentos da ficha depois de salvar.</div>' : '');
    pe.innerHTML = '<button type="button" class="btn" data-lp="fechar">Cancelar</button>'; return;
  }
  if (f === 'escolher'){
    var docs = lpS.docs;
    corpo.innerHTML = '<div class="saldo-data">Escolha o documento do cliente que tem os dados (RG, CNH, CPF, comprovante de residência). Também dá para escanear agora.</div>' +
      (docs === null ? '<div class="lp-aviso" role="status">Carregando os documentos…</div>' : (docs.length ? '<div class="lp-doc">' + docs.map(function(d){ return '<button type="button" data-lp="doc" data-id="' + e(d.id) + '"><b>' + e(d.nome) + '</b><small>' + e(dkCatNome(d.categoria)) + ' · ' + e(String(d.em || '').slice(0, 10).split('-').reverse().join('/')) + '</small></button>'; }).join('') + '</div>' : '<div class="lp-aviso">Este cliente ainda não tem PDF ou foto guardados.</div>'));
    pe.innerHTML = '<button type="button" class="btn" data-lp="fechar">Cancelar</button><button type="button" class="btn btn-primary" data-lp="escanear">Escanear agora</button>'; return;
  }
  /* conferir */
  var fi = lpFicha(lpS.alvo), h = '';
  if (fi && fi.pj) h += '<div class="lp-aviso lp-ruim">Este cliente é pessoa jurídica. Os dados pessoais (RG, CPF, endereço de pessoa física) ainda não preenchem representantes; use o cadastro.</div>';
  if (lpS.outraPessoa) h += '<div class="lp-aviso lp-ruim" role="alert"><b>O nome do documento é outro.</b> Documento: ' + e(lpS.nomeLido) + ' · Cliente: ' + e(lpS.nomeFicha) + '.<br>Parece ser de outra pessoa (cônjuge, testemunha, representante). Nada veio marcado; marque só o que realmente é do cliente.</div>';
  else if (lpS.nomeLido) h += '<div class="lp-aviso lp-bom">Nome no documento: <b>' + e(lpS.nomeLido) + '</b>' + (lpS.nomeFicha ? (lpMesmaPessoa(lpS.nomeLido, lpS.nomeFicha) ? ' · confere com o cadastro.' : '') : '') + '</div>';
  else h += '<div class="lp-aviso">Não achei o nome no documento. Confira se ele é do cliente antes de preencher.</div>';
  var pode = !(fi && fi.pj);
  lpS.linhas.forEach(function(l, i){
    var vl = lpValorLegivel(l, l.v), at = l.atual ? lpValorLegivel(l, l.atual) : '';
    h += '<div class="lp-fl"><label class="lp-ck"><input type="checkbox" data-lpk="' + i + '"' + (l.marcado ? ' checked' : '') + (l.igual || !pode ? ' disabled' : '') + ' aria-label="Usar ' + e(l.rot) + '"></label>' +
      '<div><div class="lp-rot"><b>' + e(l.rot) + '</b><span class="lp-selo lp-s-' + e(l.sel) + '">' + lpRotuloSelo(l.sel) + '</span></div>' + lpValorEntrada(l) + '</div>' +
      '<div class="lp-at' + (at && !l.igual ? ' lp-dif' : '') + '">' + (l.igual ? 'já está assim na ficha' : (at ? 'na ficha: ' + e(at) + ' (marque para trocar)' : 'vazio na ficha')) + (l.obs ? ' · ' + e(l.obs) : '') + '</div></div>';
  });
  if (!lpS.linhas.length) h += '<div class="lp-aviso">Só achei o nome. Nenhum outro dado da ficha apareceu neste documento.</div>';
  if (lpS.erro) h += '<div class="lp-aviso lp-ruim" role="alert">' + e(lpS.erro) + '</div>';
  h += '<div class="saldo-data">Você pode corrigir qualquer valor aqui antes de preencher. O RG não tem conta de conferência: compare com o documento.</div>';
  corpo.innerHTML = h;
  pe.innerHTML = '<button type="button" class="btn" data-lp="fechar">Cancelar</button><button type="button" class="btn btn-primary" data-lp="aplicar" id="lpAplicar"' + (pode ? '' : ' disabled') + '>' + lpRotuloAplicar() + '</button>';
}
function lpRotuloAplicar(){ var n = (lpS.linhas || []).filter(function(l){ return l.marcado && !l.igual; }).length; var destino = lpS.alvo.form ? 'Preencher o cadastro' : 'Preencher a ficha'; return n ? destino + ' (' + n + ')' : destino; }
function lpLerCampos(){
  var ov = lpEl('lpOv'); if (!ov || !lpS || !lpS.linhas) return;
  Array.prototype.forEach.call(ov.querySelectorAll('[data-lpv]'), function(inp){ var l = lpS.linhas.filter(function(x){ return x.k === inp.getAttribute('data-lpv'); })[0]; if (l) l.v = inp.value; });
  Array.prototype.forEach.call(ov.querySelectorAll('[data-lpk]'), function(ck){ var l = lpS.linhas[+ck.getAttribute('data-lpk')]; if (l && !ck.disabled) l.marcado = ck.checked; });
}
function lpFechar(){ var ov = lpEl('lpOv'); if (!ov) return; ov.remove(); if (lpS) lpS.tok++; }   /* sem histórico do navegador: abrir logo depois de fechar o escaneador não pode ser desfeito pelo "voltar" dele */
/* valida o que foi marcado e devolve { k: valor } (ou { erro }) */
function lpColher(){
  lpLerCampos(); var out = {}, erro = '';
  lpS.linhas.forEach(function(l){
    if (!l.marcado || l.igual) return;
    var v = String(l.v == null ? '' : l.v).trim(); if (!v) return;
    if (l.k === 'cpf'){ if (!qlCpfValido(v)){ erro = erro || 'O CPF não confere. Corrija os números ou desmarque o CPF.'; return; } v = qlCpfMascara(v); }
    else if (l.k === 'cep'){ if (qlDigitos(v).length !== 8){ erro = erro || 'O CEP deve ter 8 números.'; return; } v = qlCepMascara(v); }
    else if (l.k === 'uf'){ v = v.toUpperCase().slice(0, 2); if (QL_UFS.indexOf(v) < 0){ erro = erro || 'UF inválida.'; return; } }
    else if (l.k === 'rgOrgao') v = v.toUpperCase().replace(/\s*\/\s*/, '/');
    else if (l.k === 'sexo' && v !== 'M' && v !== 'F') return;
    out[l.k] = v;
  });
  return erro ? { erro: erro } : { campos: out };
}
function lpAplicar(){
  var r = lpColher(); if (r.erro){ lpS.erro = r.erro; lpDesenhar(); return; } lpS.erro = '';
  var campos = r.campos; if (!Object.keys(campos).length){ lpS.erro = 'Marque ao menos um dado para preencher.'; lpDesenhar(); return; }
  var alvo = lpS.alvo, n = Object.keys(campos).length;
  if (alvo.form){
    var m = { cpf: 'cfq_cpf', rg: 'cfq_rg', rgOrgao: 'cfq_org', cep: 'cfq_cep', logradouro: 'cfq_log', numero: 'cfq_num', bairro: 'cfq_bai', cidade: 'cfq_cid', uf: 'cfq_uf', nacionalidade: 'cfq_nac' };
    Object.keys(campos).forEach(function(k){ if (m[k]) cfqSet(m[k], campos[k]); });
    if (campos.sexo){ cfqSexo = campos.sexo; cfqMarcaSexo(); }
    if (campos.nome){ var ni = qs('cliNomeInput'); if (ni && !String(ni.value).trim()) ni.value = campos.nome; }
    cfqAtualizarPrevia(); lpFechar(); try{ toast(n + (n === 1 ? ' dado preenchido' : ' dados preenchidos') + ' no cadastro. Confira e salve.'); }catch(x){}
    return;
  }
  var c = clienteById(alvo.id); if (!c){ lpFechar(); return; }
  var b = lpEl('lpAplicar'); if (b){ b.disabled = true; b.textContent = 'Preenchendo…'; }
  var obj = JSON.parse(JSON.stringify(c)); obj.qual = exAplicarQual(c.qual, campos);
  persistClienteSet(obj).then(function(){
    lpFechar(); try{ toast('Ficha de ' + (obj.nome || 'cliente') + ' atualizada com ' + n + (n === 1 ? ' dado' : ' dados') + ' do documento.'); }catch(x){}
    lpRefrescar();
  }).catch(function(er){ console.error('ler dados do documento', er); lpS.erro = 'Não consegui salvar na ficha agora. Tente de novo.'; lpDesenhar(); });
}
/* atualiza as telas que mostram a ficha: a folha da minuta aberta e o perfil do cliente */
function lpRefrescar(){
  try{ var mn = qs('overlayMn'); if (mn && mn.classList.contains('show') && typeof mnDesenhar === 'function') mnDesenhar(); }catch(e){}
}
/* ---------- as portas ---------- */
/* porta 1: acabou de escanear na ficha do cliente. Só abre se o texto parece RG/CNH/CPF/comprovante com algum dado útil. */
function lpOferecer(clienteId, textoBruto, nomeArq){
  if (!clienteId || !clienteById(clienteId)) return;
  var r = exAnalisar(textoBruto, {}), util = r.campos.some(function(c){ return /^(cpf|rg|cep|logradouro)$/.test(c.k); });
  if (!r.tipo || !util) return;
  lpAbrir({ alvo: { id: clienteId }, origem: nomeArq || '', texto: textoBruto });
}
/* porta 2: menu ⋯ do documento */
function lpLerDoc(clienteId, d){
  if (!d || !clienteById(clienteId)) return;
  lpAbrir({ alvo: { id: clienteId }, origem: d.nome, promessa: function(prog){ return lpTextoDoDoc(d, prog); } });
}
function lpPodeLer(d){ return !!d && /^(pdf|jpeg|png|webp|gif)$/.test(d.tipo); }
/* porta 3: folha da minuta */
function lpEscolher(clienteId){
  if (!clienteById(clienteId)) return;
  lpCss(); lpFechar();
  lpS = { alvo: { id: clienteId }, fase: 'escolher', docs: null, tok: (lpS && lpS.tok || 0) + 1 };
  var ov = document.createElement('div'); ov.id = 'lpOv'; ov.className = 'lp'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Ler dados de um documento');
  ov.innerHTML = '<div class="lp-card"><div class="lp-top" id="lpTopo"></div><div class="lp-corpo" id="lpCorpo"></div><div class="lp-pe" id="lpPe"></div></div>';
  document.body.appendChild(ov);
  lpDesenhar();
  var tok = lpS.tok;
  dkApi('?cliente=' + encodeURIComponent(clienteId)).then(function(j){ if (!lpS || tok !== lpS.tok) return; if (j.categorias) dkS.cats = j.categorias; lpS.docs = (j.itens || []).filter(lpPodeLer); lpDesenhar(); })
    .catch(function(){ if (!lpS || tok !== lpS.tok) return; lpS.docs = []; lpDesenhar(); });
}
/* porta 4: dentro do cadastro (cliente novo ou já existente): lê e preenche os campos do próprio formulário, que a pessoa ainda confere e salva */
function lpDoCadastro(){
  lpCss(); lpFechar();
  lpS = { alvo: { form: true }, fase: 'origem', semGuardar: true, tok: (lpS && lpS.tok || 0) + 1 };
  var ov = document.createElement('div'); ov.id = 'lpOv'; ov.className = 'lp'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Preencher lendo um documento');
  ov.innerHTML = '<div class="lp-card"><div class="lp-top" id="lpTopo"></div><div class="lp-corpo" id="lpCorpo"></div><div class="lp-pe" id="lpPe"></div></div>';
  document.body.appendChild(ov);
  lpDesenhar();
}
function lpTipoDoArquivo(f){ var t = String(f.type || '').toLowerCase(), n = String(f.name || '').toLowerCase(); if (t === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf'; var m = /^image\/(jpeg|png|webp|gif)/.exec(t) || /\.(jpe?g|png|webp|gif)$/.exec(n); return m ? (m[1] === 'jpg' ? 'jpeg' : m[1].replace('jpg', 'jpeg')) : ''; }
function lpLerArquivoForm(f){
  var tipo = lpTipoDoArquivo(f); if (!tipo){ lpS.fase = 'erro'; lpS.msg = 'Escolha uma foto (JPG ou PNG) ou um PDF.'; lpDesenhar(); return; }
  lpAbrir({ alvo: { form: true }, origem: f.name, semGuardar: true, promessa: function(prog){ return new Promise(function(res, rej){ var fr = new FileReader(); fr.onload = function(){ res(fr.result); }; fr.onerror = function(){ rej(new Error('Não consegui abrir o arquivo.')); }; fr.readAsArrayBuffer(f); }).then(function(buf){ return lpTextoDeBuffer(buf, tipo, prog); }); } });
}
(function(){
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('#lpOv [data-lp]') : null;
    if (b){
      var a = b.getAttribute('data-lp');
      if (a === 'fechar'){ lpFechar(); return; }
      if (a === 'aplicar'){ lpAplicar(); return; }
      if (a === 'doc'){ var d = (lpS.docs || []).filter(function(x){ return x.id === b.getAttribute('data-id'); })[0]; if (d){ var id = lpS.alvo.id; lpFechar(); lpLerDoc(id, d); } return; }
      if (a === 'escanear'){ var cid = lpS.alvo.id; lpFechar(); if (typeof scAbrir === 'function') scAbrir('c:' + cid); return; }
      if (a === 'escanear-form'){ lpFechar(); if (typeof scAbrir === 'function') scAbrir('', { soLer: true, aoLer: function(texto){ lpAbrir({ alvo: { form: true }, origem: 'Documento escaneado', texto: texto, semGuardar: true }); } }); return; }
      if (a === 'arquivo-form'){ var inp = lpEl('lpArq'); if (inp) inp.click(); return; }
    }
    var o = ev.target.closest ? ev.target.closest('[data-lp="cadastro"]') : null;
    if (o){ ev.preventDefault(); lpDoCadastro(); return; }
    if (ev.target.id === 'lpOv' && lpS && lpS.fase !== 'lendo') lpFechar();
  });
  document.addEventListener('change', function(ev){
    var t = ev.target; if (!t || !lpEl('lpOv')) return;
    if (t.id === 'lpArq'){ var f = t.files && t.files[0]; t.value = ''; if (f) lpLerArquivoForm(f); return; }
    if (t.matches && t.matches('[data-lpk],[data-lpv]')){ lpLerCampos(); var b = lpEl('lpAplicar'); if (b) b.textContent = lpRotuloAplicar(); }
  });
  document.addEventListener('input', function(ev){
    var t = ev.target; if (!t || !lpEl('lpOv') || !t.getAttribute) return;
    var k = t.getAttribute('data-lpv'); if (!k) return;
    if (k === 'cpf') t.value = qlCpfMascara(t.value); if (k === 'cep') t.value = qlCepMascara(t.value);
    var l = lpS.linhas.filter(function(x){ return x.k === k; })[0]; if (l){ l.v = t.value; var ck = lpEl('lpOv').querySelector('[data-lpk="' + lpS.linhas.indexOf(l) + '"]'); if (ck && !ck.disabled){ ck.checked = true; l.marcado = true; var b = lpEl('lpAplicar'); if (b) b.textContent = lpRotuloAplicar(); } }
  });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && lpEl('lpOv')){ ev.stopPropagation(); lpFechar(); } }, true);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { exAnalisar: exAnalisar, lpAbrir: lpAbrir, lpOferecer: lpOferecer, lpMesmaPessoa: lpMesmaPessoa, lpTextoDeBuffer: lpTextoDeBuffer });
})();
