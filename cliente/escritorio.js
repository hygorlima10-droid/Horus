/* Configurações › Advogados e escritório (só o proprietário muda): a qualificação de cada advogado para as procurações e contratos (sexo, nacionalidade,
   estado civil, OAB, endereço profissional, sociedade, WhatsApp e a imagem da assinatura, já tratada) e os dados do escritório (endereço, telefone, e-mail, site, cidade da assinatura).
   Guardado na coleção `escritorio`: documento "firma" e um "adv-<número>-<UF>" por advogado (os que já têm OAB cadastrada nas Publicações aparecem sozinhos; "Outro advogado" cria à mão).
   O proprietário e os advogados leem (para gerar minutas); o estagiário não vê nada daqui. A parte pura (formatos, o que falta, formato do motor de minutas) está em cliente/qualificacao.js. */
var esqS = { firma: null, advs: {}, oabs: [], ok: false, form: null, assin: '' };

function esqDados(r){ var m = {}; (r.docs || []).forEach(function(d){ m[d.id] = d.data || {}; }); return m; }
function esqCarregar(){
  qs('overlayEsqC').innerHTML = esqS.ok ? qs('overlayEsqC').innerHTML : '<div class="saldo-data">Carregando…</div>';
  return Promise.all([pbApi('/api/db/escritorio'), pbApi('/api/djen/estado').catch(function(){ return { oabs: [] }; }), pbApi('/api/minutas/ativos').catch(function(){ return null; })]).then(function(r){
    esqS.ativos = r[2];
    var m = esqDados(r[0]); esqS.firma = m.firma || null; esqS.advs = {};
    Object.keys(m).forEach(function(k){ if (/^adv-/.test(k)) esqS.advs[k] = m[k]; });
    esqS.oabs = (r[1].oabs || []).filter(function(o){ return o.numero && o.uf; }); esqS.ok = true; esqDesenhar();
  }).catch(function(e){ qs('overlayEsqC').innerHTML = '<div class="pb-aviso">Não consegui abrir: ' + escapeHtml(e.message) + '</div>'; });
}
/* a lista: os advogados com OAB cadastrada + os criados à mão */
function esqLista(){
  var l = [], vistos = {};
  esqS.oabs.forEach(function(o){ var id = qlAdvDocId(o.numero, o.uf); if (vistos[id]) return; vistos[id] = 1; var a = esqS.advs[id]; l.push({ id: id, adv: a || { nome: o.nome || '', oab: { numero: qlOabNum(o.numero), uf: o.uf } }, existe: !!a, daOab: true }); });
  Object.keys(esqS.advs).forEach(function(id){ if (!vistos[id]) l.push({ id: id, adv: esqS.advs[id], existe: true, daOab: false }); });
  return l;
}
function esqDesenhar(){
  var f = esqS.firma, fe = f ? qlEnderecoLinha(f.end || {}) : '';
  var h = '<div class="pb-painel"><div class="pb-sec-t">Escritório</div>' + (f && (f.nome || fe) ? '<div class="esq-card"><div><b>' + escapeHtml(f.nome || 'Escritório') + '</b><small>' + escapeHtml(fe || 'sem endereço') + '</small><small>' + escapeHtml([f.telefone, f.email, f.site].filter(Boolean).join(' · ')) + '</small><small>Rodapé das minutas: ' + escapeHtml(qlRodapeTexto(f) || 'imagem original') + '</small></div></div>' : '<div class="saldo-data">Ainda sem dados do escritório (endereço do rodapé, telefone, e-mail, site e a cidade usada na assinatura).</div>') +
    '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-esq="firma">' + (f ? 'Editar o escritório' : 'Cadastrar o escritório') + '</button></div></div>' +
    '<div class="pb-painel"><div class="pb-sec-t">Advogados</div>' + esqLista().map(function(x){
      var fal = qlAdvFaltando(x.adv, esqS.firma), a = x.adv, oab = a.oab && a.oab.numero ? 'OAB/' + a.oab.uf + ' ' + qlOabPontos(a.oab.numero) : '';
      return '<div class="esq-card"><div>' + (a.assinatura ? '<img class="esq-ass" alt="assinatura" src="' + a.assinatura + '">' : '') + '<b>' + escapeHtml(a.nome || 'Sem nome') + '</b><small>' + escapeHtml(oab) + (a.whatsapp ? ' · ' + escapeHtml(a.whatsapp) : '') + '</small>' +
        (x.existe ? (fal.length ? '<small class="esq-falta">falta: ' + escapeHtml(fal.join(', ')) + '</small>' : '<small class="esq-ok">dados completos</small>') : '<small class="esq-falta">ainda não cadastrado</small>') + '</div>' +
        '<button type="button" class="btn btn-ghost pb-b" data-esq="adv" data-id="' + escapeHtml(x.id) + '">' + (x.existe ? 'Editar' : 'Cadastrar') + '</button></div>';
    }).join('') + '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-esq="outro">＋ Outro advogado</button></div></div>' +
    '<div class="pb-painel"><div class="pb-sec-t">Gerador de minutas (PDF)</div>' + esqAtivosHtml() + '</div>' +
    '<div class="pb-aviso" style="margin:10px 4px" data-ii>Estes dados preenchem as procurações e os contratos. Só você muda; os advogados leem para gerar as minutas e o estagiário não vê (a assinatura não circula).</div>';
  qs('overlayEsqC').innerHTML = h;
}
/* ---------- gerador de minutas: fontes (Segoe UI, no R2) e o renderizador (Browser Run) ---------- */
var ESQ_NOMES_FONTE = { 'segoeui.ttf': 'segoeui.ttf', 'segoeuib.ttf': 'segoeuib.ttf', 'segoeuii.ttf': 'segoeuii.ttf', 'segoeuiz.ttf': 'segoeuibi.ttf', 'segoeuibi.ttf': 'segoeuibi.ttf', 'seguisbi.ttf': 'seguisbi.ttf' };
var ESQ_ROTULO_FONTE = { 'segoeui.ttf': 'Segoe UI (normal)', 'segoeuib.ttf': 'Segoe UI (negrito)', 'segoeuii.ttf': 'Segoe UI (itálico)', 'segoeuibi.ttf': 'Segoe UI (negrito itálico)', 'seguisbi.ttf': 'Segoe UI Semibold (itálico)' };
function esqAtivosHtml(){
  var a = esqS.ativos; if (!a) return '<div class="saldo-data">Não consegui consultar o gerador agora.</div>';
  var fontes = a.ativos.filter(function(x){ return x.tipo === 'fonte'; }), faltam = fontes.filter(function(x){ return !x.ok; });
  var rend = a.renderizador === 'nenhum' ? '<div class="esq-falta">O gerador de PDF ainda não está ligado (Browser Run).</div><div class="saldo-data">No painel da Cloudflare, em Workers e Pages › controle-juridico › Configurações › Variáveis e segredos, crie os segredos <b>CF_ACCOUNT_ID</b> (o ID da conta) e <b>CF_API_TOKEN</b> (um token com a permissão Browser Run – Editar). Depois, publique de novo.</div>'
    : '<div class="esq-ok">Gerador de PDF ligado (' + (a.renderizador === 'binding' ? 'ligação direta do Worker' : (a.renderizador === 'rest' ? 'API do Browser Run' : 'modo de teste')) + ').</div>';
  return rend + '<div class="saldo-data" style="margin-top:6px">Fontes das minutas (' + (fontes.length - faltam.length) + ' de ' + fontes.length + '):</div>' +
    fontes.map(function(x){ return '<div class="cli-linha"><span class="l">' + escapeHtml(ESQ_ROTULO_FONTE[x.nome] || x.nome) + '</span><span class="' + (x.ok ? 'esq-ok' : 'esq-falta') + '">' + (x.ok ? 'enviada' : 'falta') + '</span></div>'; }).join('') +
    (faltam.length ? '<div class="saldo-data">Escolha os arquivos na pasta <b>C:\\Windows\\Fonts</b> do seu computador: <b>segoeui.ttf</b>, <b>segoeuib.ttf</b>, <b>segoeuii.ttf</b>, <b>segoeuiz.ttf</b> e <b>seguisbi.ttf</b>. Pode escolher os cinco de uma vez. As fontes são da Microsoft e ficam só no armazenamento privado do app.</div>' : '') +
    '<div class="pb-acts"><label class="btn btn-ghost pb-b" for="esq_fontes" style="cursor:pointer">' + (faltam.length ? 'Enviar as fontes' : 'Enviar de novo') + '</label><input type="file" id="esq_fontes" accept=".ttf" multiple hidden></div><div class="saldo-data" id="esq_fontes_msg">' + escapeHtml(esqS.msgFontes || '') + '</div>';
}
function esqEnviarFontes(files){
  var msg = qs('esq_fontes_msg'), lista = Array.prototype.slice.call(files || []), ok = 0, falhas = [];
  var seguinte = function(i){
    if (i >= lista.length){ esqS.msgFontes = ok + ' fonte(s) enviada(s)' + (falhas.length ? '; não aceitei: ' + falhas.join('; ') : '') + '.'; if (msg) msg.textContent = esqS.msgFontes; return esqCarregar(); }
    var f = lista[i], nome = ESQ_NOMES_FONTE[String(f.name || '').toLowerCase()];
    if (!nome){ falhas.push(f.name + ' (nome não reconhecido)'); return seguinte(i + 1); }
    if (msg) msg.textContent = 'Enviando ' + f.name + '…';
    return fetch('/api/minutas/ativos/' + nome, { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/octet-stream' }, body: f }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (r.ok) ok++; else falhas.push(f.name + ' (' + ((j.error && j.error.message) || r.status) + ')'); }); }).catch(function(e){ falhas.push(f.name + ' (' + e.message + ')'); }).then(function(){ return seguinte(i + 1); });
  };
  return seguinte(0);
}
/* ---------- formulários ---------- */
function esqCampo(id, rot, html){ return '<div class="field"><label class="field-label" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
function esqEndHtml(pre, e){
  e = e || {}; var v = function(k){ return escapeHtml(e[k] || ''); };
  return esqCampo(pre + '_cep', 'CEP', '<input type="text" id="' + pre + '_cep" inputmode="numeric" maxlength="10" placeholder="00.000-000" autocomplete="off" value="' + v('cep') + '"><div class="saldo-data" id="' + pre + '_cep_msg"></div>') +
    esqCampo(pre + '_log', 'Rua ou avenida', '<input type="text" id="' + pre + '_log" maxlength="120" autocomplete="off" value="' + v('logradouro') + '">') +
    '<div class="pb-dois">' + esqCampo(pre + '_num', 'Número', '<input type="text" id="' + pre + '_num" maxlength="12" placeholder="100 ou s/n" autocomplete="off" value="' + v('numero') + '">') + esqCampo(pre + '_comp', 'Complemento', '<input type="text" id="' + pre + '_comp" maxlength="60" placeholder="Qd. 1, Lt. 2, sala 3" autocomplete="off" value="' + v('complemento') + '">') + '</div>' +
    esqCampo(pre + '_bai', 'Bairro ou setor', '<input type="text" id="' + pre + '_bai" maxlength="60" autocomplete="off" value="' + v('bairro') + '">') +
    '<div class="pb-dois">' + esqCampo(pre + '_cid', 'Cidade', '<input type="text" id="' + pre + '_cid" maxlength="60" autocomplete="off" value="' + v('cidade') + '">') + esqCampo(pre + '_uf', 'UF', '<select id="' + pre + '_uf" class="filter-select" style="width:100%"><option value=""></option>' + QL_UFS.map(function(u){ return '<option' + (e.uf === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select>') + '</div>';
}
function esqLerEnd(pre){ var g = function(k){ var e = qs(pre + '_' + k); return e ? e.value : ''; }; return { cep: g('cep'), logradouro: g('log'), numero: g('num'), complemento: g('comp'), bairro: g('bai'), cidade: g('cid'), uf: g('uf') }; }
function esqSheet(titulo){ var ov = sgMontar('overlayEsqF', titulo); ov.querySelector('h2').textContent = titulo; return ov; }
function esqAbrirFirma(){
  var f = esqS.firma || {}; esqS.form = { tipo: 'firma' };
  var ov = esqSheet('Dados do escritório');
  qs('overlayEsqFC').innerHTML = esqCampo('esqf_nome', 'Nome do escritório', '<input type="text" id="esqf_nome" maxlength="80" autocomplete="off" value="' + escapeHtml(f.nome || '') + '" placeholder="Ex.: Falone Advogados">') +
    '<div class="f-sec-t" style="margin-top:8px">Endereço (rodapé das minutas)</div>' + esqEndHtml('esqfe', f.end) +
    '<div class="pb-dois">' + esqCampo('esqf_tel', 'Telefone', '<input type="text" id="esqf_tel" maxlength="30" autocomplete="off" value="' + escapeHtml(f.telefone || '') + '">') + esqCampo('esqf_zapg', 'WhatsApp geral', '<input type="text" id="esqf_zapg" maxlength="30" autocomplete="off" value="' + escapeHtml(f.whatsapp || '') + '" placeholder="(64) 99999-9999">') + '</div>' +
    '<div class="pb-dois">' + esqCampo('esqf_mail', 'E-mail', '<input type="email" id="esqf_mail" maxlength="80" autocapitalize="off" autocomplete="off" value="' + escapeHtml(f.email || '') + '">') + '</div>' +
    esqCampo('esqf_site', 'Site', '<input type="text" id="esqf_site" maxlength="80" autocapitalize="off" autocomplete="off" value="' + escapeHtml(f.site || '') + '">') +
    esqCampo('esqf_local', 'Cidade da assinatura', '<input type="text" id="esqf_local" maxlength="60" autocomplete="off" value="' + escapeHtml(f.local || '') + '" placeholder="Ex.: Morrinhos"><div class="saldo-data" data-ii>Aparece antes da data nas procurações e declarações (“Morrinhos, 1 de dezembro de 2026”).</div>') +
    esqCampo('esqf_rodape', 'Texto do rodapé (opcional)', '<textarea id="esqf_rodape" rows="2" maxlength="300" placeholder="Deixe em branco para montar com o endereço, telefone, e-mail e site acima">' + escapeHtml(f.rodape || '') + '</textarea><div class="saldo-data">Como fica no rodapé das minutas:</div><div class="esq-rodape" id="esqf_rodape_prev"></div>') +
    '<div class="form-error" id="esqf_erro"></div><div class="f-rod-in"><button type="button" class="btn btn-ghost" data-esq="cancelar">Cancelar</button><button type="button" class="btn btn-primary" data-esq="salvar">Salvar</button></div>';
  ov.classList.add('show'); esqPreviaRodape();
}
/* prévia do rodapé com o que está digitado agora */
function esqPreviaRodape(){
  var el = qs('esqf_rodape_prev'); if (!el || !esqS.form || esqS.form.tipo !== 'firma') return;
  var V = function(i){ var e = qs(i); return e ? e.value : ''; };
  var t = qlRodapeTexto({ rodape: V('esqf_rodape'), telefone: V('esqf_tel'), email: V('esqf_mail'), site: V('esqf_site'), end: esqLerEnd('esqfe') });
  el.textContent = t || 'Sem dados: as minutas usam a imagem original do rodapé.';
}
function esqAbrirAdv(id, novo){
  var l = esqLista().filter(function(x){ return x.id === id; })[0], a = (l && l.adv) || { oab: {} }; if (novo) a = { oab: {} };
  esqS.form = { tipo: 'adv', id: id, daOab: !!(l && l.daOab), novo: !!novo }; esqS.assin = a.assinatura || ''; esqS.sexo = qlSexo(a);
  var ov = esqSheet(novo ? 'Novo advogado' : 'Advogado'), soc = a.sociedade || {}, usa = a.usaEnderecoDoEscritorio !== false;
  qs('overlayEsqFC').innerHTML = esqCampo('esqf_nome', 'Nome completo', '<input type="text" id="esqf_nome" maxlength="80" autocomplete="off" value="' + escapeHtml(a.nome || '') + '">') +
    '<div class="pb-dois">' + esqCampo('esqf_oabn', 'OAB (número)', '<input type="text" id="esqf_oabn" inputmode="numeric" maxlength="10" autocomplete="off" value="' + escapeHtml(a.oab && a.oab.numero ? qlOabPontos(a.oab.numero) : '') + '"' + (esqS.form.daOab ? ' readonly' : '') + '>') +
      esqCampo('esqf_oabuf', 'UF', '<select id="esqf_oabuf" class="filter-select" style="width:100%"' + (esqS.form.daOab ? ' disabled' : '') + '><option value=""></option>' + QL_UFS.map(function(u){ return '<option' + ((a.oab && a.oab.uf) === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select>') + '</div>' +
    '<div class="field"><label class="field-label">Sexo (para o texto das minutas)</label><div class="segmented" id="esqf_sexo"><button type="button" class="seg-btn' + (esqS.sexo === 'M' ? ' active' : '') + '" data-esq="sexo" data-value="M">Masculino</button><button type="button" class="seg-btn' + (esqS.sexo === 'F' ? ' active' : '') + '" data-esq="sexo" data-value="F">Feminino</button></div></div>' +
    '<div class="pb-dois">' + esqCampo('esqf_nac', 'Nacionalidade', '<input type="text" id="esqf_nac" maxlength="40" autocomplete="off" value="' + escapeHtml(a.nacionalidade || '') + '" placeholder="brasileiro(a)">') +
      esqCampo('esqf_ec', 'Estado civil', '<select id="esqf_ec" class="filter-select" style="width:100%"><option value="">Não informado</option>' + QL_ESTADOS.map(function(e){ return '<option value="' + e[0] + '"' + (a.estadoCivil === e[0] ? ' selected' : '') + '>' + e[1].charAt(0).toUpperCase() + e[1].slice(1) + '</option>'; }).join('') + '</select>') + '</div>' +
    '<div class="pb-dois">' + esqCampo('esqf_zap', 'WhatsApp', '<input type="tel" id="esqf_zap" inputmode="tel" maxlength="20" autocomplete="off" value="' + escapeHtml(a.whatsapp || '') + '" placeholder="(64) 99999-9999">') + esqCampo('esqf_mail', 'E-mail', '<input type="email" id="esqf_mail" maxlength="80" autocapitalize="off" autocomplete="off" value="' + escapeHtml(a.email || '') + '">') + '</div>' +
    '<div class="f-sec-t" style="margin-top:10px">Endereço profissional</div>' +
    '<label class="chip-toggle"><input type="checkbox" id="esqf_usaesc"' + (usa ? ' checked' : '') + '> Usar o endereço do escritório</label><div id="esqf_endbox"' + (usa ? ' hidden' : '') + '>' + esqEndHtml('esqfa', a.end) + '</div>' +
    '<div class="f-sec-t" style="margin-top:10px">Sociedade de advogados (se houver)</div>' + esqCampo('esqf_socn', 'Nome da sociedade', '<input type="text" id="esqf_socn" maxlength="120" autocomplete="off" value="' + escapeHtml(soc.nome || '') + '" placeholder="Ex.: Fulano Sociedade Individual de Advocacia">') +
    esqCampo('esqf_socc', 'CNPJ', '<input type="text" id="esqf_socc" inputmode="numeric" maxlength="18" autocomplete="off" value="' + escapeHtml(soc.cnpj || '') + '" placeholder="00.000.000/0001-00">') +
    '<div class="saldo-data">A sede usa o endereço profissional acima; se for outra, preencha:</div>' + esqEndHtml('esqfs', soc.end) +
    '<div class="f-sec-t" style="margin-top:10px">Assinatura</div><div id="esqf_assin">' + esqAssinHtml() + '</div>' +
    '<div class="form-error" id="esqf_erro"></div><div class="f-rod-in"><button type="button" class="btn btn-ghost" data-esq="cancelar">Cancelar</button><button type="button" class="btn btn-primary" data-esq="salvar">Salvar</button></div>';
  ov.classList.add('show');
}
function esqAssinHtml(){
  return (esqS.assin ? '<div class="esq-prev"><img alt="assinatura tratada" src="' + esqS.assin + '"></div><div class="saldo-data">Fundo removido, em PNG transparente (aparece assim nas minutas).</div>' : '<div class="saldo-data">Nenhuma assinatura. Envie uma foto ou um arquivo da assinatura em papel branco: o app tira o fundo e recorta sozinho.</div>') +
    '<div class="pb-acts"><label class="btn btn-ghost pb-b" for="esqf_arq" style="cursor:pointer">' + (esqS.assin ? 'Trocar a imagem' : 'Enviar a imagem') + '</label><input type="file" id="esqf_arq" accept="image/*" hidden>' + (esqS.assin ? '<button type="button" class="btn-text pb-b" style="color:var(--urgente)" data-esq="semassin">Remover</button>' : '') + '</div><div class="saldo-data" id="esqf_assin_msg"></div>';
}
/* ---------- tratamento da imagem da assinatura: tira o fundo claro (fica só o traço), recorta e reduz ---------- */
function esqTratarImagem(img, larguraMax){
  var W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height; if (!W0 || !H0) throw new Error('imagem vazia');
  var esc = Math.min(1, (larguraMax || 900) / W0), w = Math.max(1, Math.round(W0 * esc)), h = Math.max(1, Math.round(H0 * esc));
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
  var id = cx.getImageData(0, 0, w, h), d = id.data, n = w * h, hist = new Array(256).fill(0), i, lum;
  for (i = 0; i < n; i++){ var a0 = d[i * 4 + 3] / 255; lum = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) * a0 + 255 * (1 - a0); d[i * 4 + 3] = 255; hist[Math.min(255, Math.round(lum))]++; }
  var acc = 0, bg = 255; for (i = 0; i < 256; i++){ acc += hist[i]; if (acc >= n * 0.8){ bg = i; break; } }   /* o fundo: onde está a maior parte dos pontos claros */
  if (bg < 90) bg = 255;
  var minX = w, minY = h, maxX = -1, maxY = -1, x, y, t, al;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++){
    i = y * w + x; lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    t = Math.max(0, Math.min(1, (bg - lum) / (bg * 0.55))); al = t <= 0.12 ? 0 : (t >= 0.7 ? 1 : (t - 0.12) / 0.58); al = al * al * (3 - 2 * al);   /* suaviza a borda do traço */
    d[i * 4] = 17; d[i * 4 + 1] = 24; d[i * 4 + 2] = 39; d[i * 4 + 3] = Math.round(al * 255);
    if (al > 0.08){ if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (maxX < 0) throw new Error('Não achei o traço da assinatura nesta imagem. Use uma foto com a assinatura em papel claro.');
  cx.putImageData(id, 0, 0);
  var pad = Math.max(4, Math.round(Math.min(w, h) * 0.03)), sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad), sw = Math.min(w, maxX + pad + 1) - sx, sh = Math.min(h, maxY + pad + 1) - sy;
  var o = document.createElement('canvas'); o.width = sw; o.height = sh; o.getContext('2d').drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
  var url = o.toDataURL('image/png');
  if (url.length > 240000 && (larguraMax || 900) > 400) return esqTratarImagem(img, Math.round((larguraMax || 900) * 0.65));
  return { url: url, w: sw, h: sh };
}
function esqLerArquivo(f){
  var msg = qs('esqf_assin_msg'); if (!f) return;
  if (!/^image\//.test(f.type)) { if (msg) msg.textContent = 'Escolha um arquivo de imagem (foto ou PNG).'; return; }
  if (msg) msg.textContent = 'Tratando a imagem…';
  var url = URL.createObjectURL(f), img = new Image();
  img.onload = function(){
    try{ var r = esqTratarImagem(img); esqS.assin = r.url; qs('esqf_assin').innerHTML = esqAssinHtml(); }catch(e){ if (msg) msg.textContent = e.message; }
    URL.revokeObjectURL(url);
  };
  img.onerror = function(){ if (msg) msg.textContent = 'Não consegui abrir esta imagem.'; URL.revokeObjectURL(url); };
  img.src = url;
}
/* ---------- salvar ---------- */
function esqSalvar(){
  var err = qs('esqf_erro'), f = esqS.form, V = function(i){ var e = qs(i); return e ? e.value : ''; }, doc, id;
  if (f.tipo === 'firma'){
    if (qlDigitos(V('esqfe_cep')).length && qlDigitos(V('esqfe_cep')).length !== 8){ err.textContent = 'O CEP deve ter 8 números.'; return; }
    doc = qlFirmaLimpar({ nome: V('esqf_nome'), telefone: V('esqf_tel'), whatsapp: V('esqf_zapg'), email: V('esqf_mail'), site: V('esqf_site'), local: V('esqf_local'), rodape: V('esqf_rodape'), end: esqLerEnd('esqfe') }); id = 'firma';
  } else {
    var nome = V('esqf_nome').trim(), num = qlOabNum(V('esqf_oabn')), uf = V('esqf_oabuf') || ((esqS.form.id.match(/-([A-Z]{2})$/) || [])[1] || '');
    if (!nome){ err.textContent = 'Informe o nome do advogado.'; return; }
    if (!num || !uf){ err.textContent = 'Informe o número e a UF da OAB.'; return; }
    var cnpj = V('esqf_socc'); if (qlDigitos(cnpj).length && !qlCnpjValido(cnpj)){ err.textContent = 'O CNPJ da sociedade não confere.'; return; }
    doc = qlAdvLimpar({ nome: nome, sexo: esqS.sexo, nacionalidade: V('esqf_nac'), estadoCivil: V('esqf_ec'), oab: { numero: num, uf: uf }, whatsapp: V('esqf_zap'), email: V('esqf_mail'), usaEnderecoDoEscritorio: qs('esqf_usaesc').checked, end: esqLerEnd('esqfa'), sociedade: { nome: V('esqf_socn'), cnpj: cnpj, end: esqLerEnd('esqfs') }, assinatura: esqS.assin });
    id = qlAdvDocId(num, uf);
  }
  var bt = document.querySelector('#overlayEsqF [data-esq="salvar"]'); if (bt) bt.disabled = true;
  pbApi('/api/db/escritorio/' + encodeURIComponent(id), 'PUT', doc).then(function(){
    if (id === 'firma') esqS.firma = doc; else esqS.advs[id] = doc;
    qs('overlayEsqF').classList.remove('show'); esqDesenhar(); toast('Salvo.');
  }).catch(function(e){ if (bt) bt.disabled = false; err.textContent = 'Não consegui salvar: ' + e.message; });
}
function esqAbrir(){
  var ov = sgMontar('overlayEsq', 'Advogados e escritório');
  if (!ov.getAttribute('data-esq')){
    ov.setAttribute('data-esq', '1');
    ov.addEventListener('click', esqClique);
    ov.addEventListener('change', function(e){ var t = e.target; if (t && t.id === 'esq_fontes' && t.files && t.files.length) esqEnviarFontes(t.files); });
    var f = sgMontar('overlayEsqF', 'Advogado'); f.addEventListener('click', esqClique);
    f.addEventListener('change', function(e){
      var t = e.target; if (!t) return;
      if (t.id === 'esqf_arq' && t.files && t.files[0]) esqLerArquivo(t.files[0]);
      if (t.id === 'esqf_usaesc'){ var b = qs('esqf_endbox'); if (b) b.hidden = t.checked; }
    });
    f.addEventListener('input', function(e){
      var t = e.target; if (!t || !t.id) return;
      var er = qs('esqf_erro'); if (er) er.textContent = '';
      if (/^esqf/.test(t.id)) esqPreviaRodape();
      if (/_cep$/.test(t.id)){ t.value = qlCepMascara(t.value); if (qlDigitos(t.value).length === 8 && typeof cfqBuscarCep === 'function') cfqBuscarCep(t.value, t.id.replace(/_cep$/, '')); }
      if (t.id === 'esqf_socc') t.value = qlCnpjMascara(t.value);
      if (t.id === 'esqf_oabn') t.value = qlOabPontos(t.value);
    });
  }
  ov.classList.add('show'); esqCarregar();
}
function esqClique(ev){
  var b = ev.target.closest ? ev.target.closest('[data-esq]') : null; if (!b) return;
  var a = b.getAttribute('data-esq');
  if (a === 'firma') esqAbrirFirma();
  else if (a === 'adv') esqAbrirAdv(b.getAttribute('data-id'), false);
  else if (a === 'outro') esqAbrirAdv('novo', true);
  else if (a === 'cancelar') qs('overlayEsqF').classList.remove('show');
  else if (a === 'salvar') esqSalvar();
  else if (a === 'semassin'){ esqS.assin = ''; qs('esqf_assin').innerHTML = esqAssinHtml(); }
  else if (a === 'sexo'){
    var v = b.getAttribute('data-value'); esqS.sexo = esqS.sexo === v ? '' : v;
    Array.prototype.forEach.call(document.querySelectorAll('#esqf_sexo .seg-btn'), function(x){ x.classList.toggle('active', x.getAttribute('data-value') === esqS.sexo); });
    var nac = qs('esqf_nac'); if (nac && (!nac.value.trim() || ['brasileiro', 'brasileira'].indexOf(nac.value.trim()) >= 0)) nac.value = qlNacionalidadePadrao(esqS.sexo);
  }
}
(function(){
  var st = document.createElement('style');
  st.textContent = '.esq-card{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid var(--border);border-radius:12px;background:var(--surface);padding:10px 12px;margin:6px 0}.esq-card>div{display:flex;flex-direction:column;gap:2px;min-width:0}.esq-card small{font-size:var(--t2);color:var(--ink-soft)}' +
    '.esq-rodape{background:#F2F2F1;color:#5E5C5C;border-radius:12px 0 0 12px;padding:8px 12px;font-size:var(--t1);line-height:1.4;word-break:break-word}.esq-falta{color:#8a5a00!important}.esq-ok{color:#1F8A4C!important}.esq-ass{height:34px;width:auto;max-width:140px;object-fit:contain;align-self:flex-start;margin-bottom:2px}.esq-prev{background:#fff;border:1px dashed var(--border);border-radius:12px;padding:10px;text-align:center}.esq-prev img{max-width:100%;max-height:90px}';
  document.head.appendChild(st);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { esqAbrir: esqAbrir, esqTratarImagem: esqTratarImagem, esqLista: esqLista, qlAdvParaMinuta: qlAdvParaMinuta, qlAdvFaltando: qlAdvFaltando });
})();
