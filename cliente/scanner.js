/* ============================================================
   ESCANEADOR (prefixo sc) — "Scanner › Escanear documento": a câmera do celular vira um scanner.
   Fluxo: fotografa (ou escolhe da galeria) → o app acha as 4 pontas da folha (palpite automático; a pessoa arrasta os cantos se precisar)
   → endireita a folha (correção de perspectiva) → filtro: Colorido / Cinza / Documento (fundo branco, letra preta, sem sombra)
   → junta várias páginas → guarda UM PDF na ficha (dkEnviar). Tudo roda no aparelho; nenhuma imagem sai daqui antes de guardar.
   Uso: scAbrir(esc)  — esc = "c:<cliente>" ou "p:<processo>", o mesmo código da área de documentos (arquivos.js).
   ============================================================ */
var SC_LADO = 2200, SC_SAIDA = 2000, SC_Q = 0.78;
var scS = { esc: '', pags: [], i: -1, fase: 'lista', filtro: 'doc', cat: '', busy: '', hist: false, temp: null };
function scEl(id){ return document.getElementById(id); }
function scCss(){
  if (scEl('scCss')) return;
  var st = document.createElement('style'); st.id = 'scCss';
  st.textContent =
    '.sc{position:fixed;inset:0;z-index:8600;display:flex;flex-direction:column;background:var(--bg,#f3f4f6);color:var(--ink)}' +
    '.sc-top{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;background:var(--surface);border-bottom:1px solid var(--border)}' +
    '.sc-top b{flex:1;font-size:var(--t4)}.sc-top small{display:block;color:var(--ink-soft);font-size:var(--t2);font-weight:400}' +
    '.sc-x{min-width:44px;min-height:44px;border:1px solid var(--border);background:var(--surface);color:var(--ink);border-radius:12px;font-size:22px;line-height:1;cursor:pointer}' +
    '.sc-corpo{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px;display:flex;flex-direction:column;align-items:center;gap:12px}' +
    '.sc-pe{flex:0 0 auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:var(--surface);border-top:1px solid var(--border)}.sc-pe .btn{min-height:46px;flex:1 1 140px}' +
    '.sc-vazio{max-width:380px;text-align:center;color:var(--ink-soft);font-size:var(--t4);line-height:1.5;margin:24px 0 4px}' +
    '.sc-grade{width:100%;max-width:760px;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}' +
    '.sc-mini{position:relative;border:1.5px solid var(--border);border-radius:10px;background:#fff;overflow:hidden;aspect-ratio:3/4;cursor:pointer;padding:0}.sc-mini img{width:100%;height:100%;object-fit:contain;display:block}' +
    '.sc-mini b{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.65);color:#fff;border-radius:10px;font-size:var(--t2);padding:1px 8px}' +
    '.sc-mini button{position:absolute;right:4px;top:4px;min-width:36px;min-height:36px;border-radius:18px;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:18px;line-height:1;cursor:pointer}' +
    '.sc-op{width:100%;max-width:760px;display:flex;flex-direction:column;gap:10px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px;font-size:var(--t3)}' +
    '.sc-op label{display:flex;align-items:center;gap:10px;min-height:44px}.sc-op select{flex:1;min-height:44px;border:1.5px solid var(--border);border-radius:10px;background:var(--surface);color:var(--ink);font:inherit;padding:0 8px}.sc-op input[type=checkbox]{width:22px;height:22px}' +
    '.sc-aj{position:relative;display:inline-block;line-height:0;touch-action:none;user-select:none;-webkit-user-select:none}.sc-aj img{display:block;max-width:100%;max-height:calc(100dvh - 210px);border-radius:4px}' +
    '.sc-aj svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.sc-aj polygon{fill:rgba(37,99,235,.16);stroke:#2563eb;stroke-width:2.5;vector-effect:non-scaling-stroke}' +
    '.sc-al{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #2563eb;background:rgba(255,255,255,.55);box-shadow:0 1px 4px rgba(0,0,0,.4);touch-action:none;cursor:grab}' +
    '.sc-res canvas,.sc-res img{display:block;max-width:100%;max-height:calc(100dvh - 250px);border-radius:4px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.2)}' +
    '.sc-chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.sc-chips button{min-height:44px;padding:0 16px;border-radius:22px;border:1.5px solid var(--border);background:var(--surface);color:var(--ink);font:inherit;font-size:var(--t3);cursor:pointer}.sc-chips button.on{border-color:var(--accent,#2563eb);background:var(--accent,#2563eb);color:#fff;font-weight:700}' +
    '.sc-st{width:100%;max-width:760px;text-align:center;font-size:var(--t3);color:var(--ink-soft)}.sc-erro{color:#b42318;font-weight:600}' +
    '.sc-bar{width:100%;max-width:420px;height:10px;border-radius:5px;background:var(--border);overflow:hidden}.sc-bar i{display:block;height:100%;background:var(--accent,#2563eb);width:0}' +
    '.sc-oc{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}.sc-oc>div{background:var(--surface);border-radius:16px;padding:18px;max-width:380px;width:100%;display:flex;flex-direction:column;gap:12px;align-items:center;text-align:center;font-size:var(--t4)}' ;
  document.head.appendChild(st);
}

/* ---------- imagem: carregar, reduzir, girar ---------- */
function scCarregar(file){
  return new Promise(function(res, rej){
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function(){
      var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, SC_LADO / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c);
    };
    im.onerror = function(){ URL.revokeObjectURL(u); rej(new Error('Não consegui abrir a foto "' + (file.name || 'sem nome') + '".')); };
    im.src = u;
  });
}
function scGirar(c){
  var n = document.createElement('canvas'); n.width = c.height; n.height = c.width; var x = n.getContext('2d'); x.translate(n.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return n;
}
function scUrlDe(c){ return new Promise(function(res){ c.toBlob(function(b){ res(b ? URL.createObjectURL(b) : ''); }, 'image/jpeg', 0.85); }); }

/* ---------- achar a folha: limiar de Otsu em imagem pequena → maior mancha clara → 4 pontas ---------- */
function scMargem(w, h){ var m = 0.05; return [[w * m, h * m], [w * (1 - m), h * m], [w * (1 - m), h * (1 - m)], [w * m, h * (1 - m)]]; }
function scAreaQuad(q){ var a = 0; for (var i = 0; i < 4; i++){ var p = q[i], n = q[(i + 1) % 4]; a += p[0] * n[1] - n[0] * p[1]; } return Math.abs(a) / 2; }
function scAuto(cv){
  try{
    var w = cv.width, h = cv.height, k = Math.min(1, 240 / Math.max(w, h)), sw = Math.max(8, Math.round(w * k)), sh = Math.max(8, Math.round(h * k));
    var c = document.createElement('canvas'); c.width = sw; c.height = sh; var x = c.getContext('2d'); x.drawImage(cv, 0, 0, sw, sh);
    var d = x.getImageData(0, 0, sw, sh).data, n = sw * sh, g = new Uint8Array(n), hist = new Array(256).fill(0), i;
    for (i = 0; i < n; i++){ var v = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]); g[i] = v; hist[v]++; }
    var tot = n, sum = 0; for (i = 0; i < 256; i++) sum += i * hist[i];
    var sB = 0, wB = 0, mx = -1, thr = 128;
    for (i = 0; i < 256; i++){ wB += hist[i]; if (!wB) continue; var wF = tot - wB; if (!wF) break; sB += i * hist[i]; var mB = sB / wB, mF = (sum - sB) / wF, bt = wB * wF * (mB - mF) * (mB - mF); if (bt > mx){ mx = bt; thr = i; } }
    var lab = new Int32Array(n), melhor = 0, melhorId = 0, id = 0, pilha = new Int32Array(n);
    for (i = 0; i < n; i++){
      if (g[i] <= thr || lab[i]) continue;
      id++; var topo = 0, cont = 0; pilha[topo++] = i; lab[i] = id;
      while (topo){
        var p = pilha[--topo]; cont++; var px = p % sw, py = (p - px) / sw;
        if (px > 0 && !lab[p - 1] && g[p - 1] > thr){ lab[p - 1] = id; pilha[topo++] = p - 1; }
        if (px < sw - 1 && !lab[p + 1] && g[p + 1] > thr){ lab[p + 1] = id; pilha[topo++] = p + 1; }
        if (py > 0 && !lab[p - sw] && g[p - sw] > thr){ lab[p - sw] = id; pilha[topo++] = p - sw; }
        if (py < sh - 1 && !lab[p + sw] && g[p + sw] > thr){ lab[p + sw] = id; pilha[topo++] = p + sw; }
      }
      if (cont > melhor){ melhor = cont; melhorId = id; }
    }
    if (melhor < n * 0.12 || melhor > n * 0.97) return scMargem(w, h);
    var tl = null, tr = null, br = null, bl = null, a1 = 1e9, a2 = -1e9, b1 = -1e9, b2 = 1e9;
    for (i = 0; i < n; i++){
      if (lab[i] !== melhorId) continue; var X = i % sw, Y = (i - X) / sw, s = X + Y, df = X - Y;
      if (s < a1){ a1 = s; tl = [X, Y]; } if (s > a2){ a2 = s; br = [X, Y]; } if (df > b1){ b1 = df; tr = [X, Y]; } if (df < b2){ b2 = df; bl = [X, Y]; }
    }
    var q = [tl, tr, br, bl].map(function(p){ return [(p[0] + 0.5) / sw * w, (p[1] + 0.5) / sh * h]; });
    if (scAreaQuad(q) < w * h * 0.12) return scMargem(w, h);
    return q;
  }catch(e){ return scMargem(cv.width, cv.height); }
}

/* ---------- endireitar: homografia (4 pontas → retângulo) ---------- */
function scHomog(dst, src){
  var A = [], i, j, k;
  for (i = 0; i < 4; i++){
    var u = dst[i][0], v = dst[i][1], x = src[i][0], y = src[i][1];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]); A.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
  }
  for (i = 0; i < 8; i++){
    var m = i; for (j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
    var t = A[i]; A[i] = A[m]; A[m] = t; if (Math.abs(A[i][i]) < 1e-12) return null;
    for (j = i + 1; j < 8; j++){ var f = A[j][i] / A[i][i]; for (k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
  }
  var h = new Array(8);
  for (i = 7; i >= 0; i--){ var s = A[i][8]; for (j = i + 1; j < 8; j++) s -= A[i][j] * h[j]; h[i] = s / A[i][i]; }
  return h;
}
function scDist(a, b){ return Math.hypot(a[0] - b[0], a[1] - b[1]); }
function scEndireitar(cv, q){
  var W = Math.round(Math.max(scDist(q[0], q[1]), scDist(q[3], q[2]))), H = Math.round(Math.max(scDist(q[0], q[3]), scDist(q[1], q[2])));
  var k = Math.min(1, SC_SAIDA / Math.max(W, H, 1)); W = Math.max(8, Math.round(W * k)); H = Math.max(8, Math.round(H * k));
  var h = scHomog([[0, 0], [W, 0], [W, H], [0, H]], q); if (!h) return cv;
  var sw = cv.width, sh = cv.height, S = cv.getContext('2d').getImageData(0, 0, sw, sh).data;
  var out = document.createElement('canvas'); out.width = W; out.height = H; var ox = out.getContext('2d'), O = ox.createImageData(W, H), D = O.data;
  for (var y = 0; y < H; y++){
    for (var x = 0; x < W; x++){
      var uu = x + 0.5, vv = y + 0.5, den = h[6] * uu + h[7] * vv + 1, sx = (h[0] * uu + h[1] * vv + h[2]) / den - 0.5, sy = (h[3] * uu + h[4] * vv + h[5]) / den - 0.5, o = (y * W + x) * 4;
      if (sx < 0 || sy < 0 || sx > sw - 1 || sy > sh - 1){ D[o] = D[o + 1] = D[o + 2] = 255; D[o + 3] = 255; continue; }
      var x0 = sx | 0, y0 = sy | 0, x1 = x0 + 1 < sw ? x0 + 1 : x0, y1 = y0 + 1 < sh ? y0 + 1 : y0, fx = sx - x0, fy = sy - y0;
      var i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4, w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      D[o] = S[i00] * w00 + S[i10] * w10 + S[i01] * w01 + S[i11] * w11; D[o + 1] = S[i00 + 1] * w00 + S[i10 + 1] * w10 + S[i01 + 1] * w01 + S[i11 + 1] * w11; D[o + 2] = S[i00 + 2] * w00 + S[i10 + 2] * w10 + S[i01 + 2] * w01 + S[i11 + 2] * w11; D[o + 3] = 255;
    }
  }
  ox.putImageData(O, 0, 0); return out;
}

/* ---------- filtros ---------- */
function scCinzaNiveis(D){
  var n = D.length / 4, hist = new Array(256).fill(0), i, g;
  for (i = 0; i < n; i++){ g = Math.round(0.299 * D[i * 4] + 0.587 * D[i * 4 + 1] + 0.114 * D[i * 4 + 2]); D[i * 4] = g; hist[g]++; }
  var lo = 0, hi = 255, acc = 0; for (i = 0; i < 256; i++){ acc += hist[i]; if (acc >= n * 0.01){ lo = i; break; } }
  acc = 0; for (i = 255; i >= 0; i--){ acc += hist[i]; if (acc >= n * 0.01){ hi = i; break; } }
  if (hi - lo < 20){ lo = 0; hi = 255; }
  for (i = 0; i < n; i++){ var v = (D[i * 4] - lo) * 255 / (hi - lo); v = v < 0 ? 0 : v > 255 ? 255 : v; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v; }
}
/* "Documento": estima o fundo (papel + sombra) pela média local e divide: papel vira branco, letra fica preta, a sombra some */
function scDocumento(cv, D){
  var w = cv.width, h = cv.height, n = w * h, i, g = new Uint8ClampedArray(n);
  for (i = 0; i < n; i++) g[i] = 0.299 * D[i * 4] + 0.587 * D[i * 4 + 1] + 0.114 * D[i * 4 + 2];
  var k = Math.max(1, Math.round(Math.max(w, h) / 360)), sw = Math.max(2, Math.round(w / k)), sh = Math.max(2, Math.round(h / k));
  var pq = document.createElement('canvas'); pq.width = sw; pq.height = sh; var px = pq.getContext('2d'); px.drawImage(cv, 0, 0, sw, sh);
  var P = px.getImageData(0, 0, sw, sh).data, I = new Float64Array((sw + 1) * (sh + 1)), x, y;
  for (y = 0; y < sh; y++){ var lin = 0; for (x = 0; x < sw; x++){ lin += 0.299 * P[(y * sw + x) * 4] + 0.587 * P[(y * sw + x) * 4 + 1] + 0.114 * P[(y * sw + x) * 4 + 2]; I[(y + 1) * (sw + 1) + x + 1] = I[y * (sw + 1) + x + 1] + lin; } }
  var r = Math.max(3, Math.round(Math.max(sw, sh) * 0.06)), M = px.createImageData(sw, sh), Q = M.data;
  for (y = 0; y < sh; y++) for (x = 0; x < sw; x++){
    var x0 = Math.max(0, x - r), x1 = Math.min(sw, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(sh, y + r + 1), s = I[y1 * (sw + 1) + x1] - I[y0 * (sw + 1) + x1] - I[y1 * (sw + 1) + x0] + I[y0 * (sw + 1) + x0], m = s / ((x1 - x0) * (y1 - y0)), o = (y * sw + x) * 4;
    Q[o] = Q[o + 1] = Q[o + 2] = m; Q[o + 3] = 255;
  }
  px.putImageData(M, 0, 0);
  var bg = document.createElement('canvas'); bg.width = w; bg.height = h; var bx = bg.getContext('2d'); bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high'; bx.drawImage(pq, 0, 0, w, h);
  var B = bx.getImageData(0, 0, w, h).data;
  for (i = 0; i < n; i++){ var rt = g[i] / Math.max(24, B[i * 4]), v = (rt - 0.55) / 0.37; v = v < 0 ? 0 : v > 1 ? 1 : v; v = Math.round(v * 255); D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v; }
}
function scFiltrar(cv, modo){
  if (modo === 'cor') return cv;
  var o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; var x = o.getContext('2d'); x.drawImage(cv, 0, 0);
  var im = x.getImageData(0, 0, o.width, o.height);
  if (modo === 'cinza') scCinzaNiveis(im.data); else scDocumento(o, im.data);
  x.putImageData(im, 0, 0); return o;
}

/* ---------- tela ---------- */
function scAtual(){ return scS.i >= 0 ? scS.pags[scS.i] : null; }
function scTopo(titulo, sub){ return '<div class="sc-top"><b>' + escapeHtml(titulo) + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '') + '</b><button type="button" class="sc-x" data-sc="fechar" aria-label="Fechar o escaneador">×</button></div>'; }
function scAbrir(esc, opc){   /* opc.soLer: não guarda nada; só lê os dados do documento e entrega o texto a opc.aoLer (cadastro de cliente novo) */
  if (scEl('scOv')) return;
  scCss(); scS = { esc: esc, opc: opc || null, pags: [], i: -1, fase: 'lista', filtro: 'doc', cat: '', busy: '', hist: false, temp: null, ocr: true };
  var ov = document.createElement('div'); ov.id = 'scOv'; ov.className = 'sc'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Escanear documento');
  ov.innerHTML = '<div id="scTopo"></div><div class="sc-corpo" id="scCorpo"></div><div class="sc-pe" id="scPe"></div>' +
    '<input type="file" id="scCam" accept="image/*" capture="environment" hidden><input type="file" id="scGal" accept="image/*" multiple hidden>';
  document.body.appendChild(ov);
  try{ history.pushState({ sc: 1 }, ''); scS.hist = true; }catch(e){}
  scDesenhar();
}
function scFechar(voltou){
  var ov = scEl('scOv'); if (!ov) return;
  scS.pags.forEach(function(p){ if (p.url) try{ URL.revokeObjectURL(p.url); }catch(e){} if (p.thumb && p.thumb.indexOf('blob:') === 0) try{ URL.revokeObjectURL(p.thumb); }catch(e){} });
  ov.remove(); var h = scS.hist; scS.hist = false; scS.tok = (scS.tok || 0) + 1;
  if (h && !voltou){ try{ history.back(); }catch(e){} }
}
function scDesenhar(){
  var topo = scEl('scTopo'), corpo = scEl('scCorpo'), pe = scEl('scPe'); if (!topo) return;
  var e = escapeHtml, n = scS.pags.length, p = scAtual(), f = scS.fase;
  if (f === 'ajuste' && p){
    topo.innerHTML = scTopo('Ajuste os cantos', 'Arraste as 4 bolinhas até as pontas da folha');
    corpo.innerHTML = '<div class="sc-aj" id="scAj"><img id="scAjImg" alt="Foto da página" src="' + e(p.url) + '"><svg id="scAjSvg" viewBox="0 0 ' + p.orig.width + ' ' + p.orig.height + '" preserveAspectRatio="none"><polygon id="scPoly"></polygon></svg>' +
      [0, 1, 2, 3].map(function(i){ return '<span class="sc-al" data-i="' + i + '" role="slider" aria-label="Canto ' + (i + 1) + ' de 4"></span>'; }).join('') + '</div>';
    pe.innerHTML = '<button type="button" class="btn" data-sc="girar">Girar</button><button type="button" class="btn" data-sc="inteira">Foto inteira</button><button type="button" class="btn" data-sc="auto">Achar a folha</button><button type="button" class="btn btn-primary" data-sc="recortar">Recortar</button>';
    scPosCantos(); return;
  }
  if (f === 'resultado' && p){
    topo.innerHTML = scTopo('Como ficou', 'Escolha o filtro');
    corpo.innerHTML = '<div class="sc-chips" id="scChips">' + [['doc', 'Documento'], ['cinza', 'Cinza'], ['cor', 'Colorido']].map(function(c){ return '<button type="button" data-sc="filtro" data-v="' + c[0] + '"' + (scS.filtro === c[0] ? ' class="on"' : '') + '>' + c[1] + '</button>'; }).join('') + '</div><div class="sc-res" id="scRes"></div>';
    var rs = scEl('scRes'); if (p.out) rs.appendChild(p.out);
    pe.innerHTML = '<button type="button" class="btn" data-sc="refazer">Refazer o recorte</button><button type="button" class="btn btn-primary" data-sc="usar">Usar esta página</button>'; return;
  }
  topo.innerHTML = scTopo(scS.opc && scS.opc.soLer ? 'Ler dados do documento' : 'Escanear documento', n ? n + (n === 1 ? ' página' : ' páginas') : '');
  var h = '';
  if (!n) h += '<div class="sc-vazio">Fotografe a folha sobre uma mesa, com boa luz. O app acha as pontas, endireita e deixa o fundo branco. Pode juntar várias páginas num só PDF.</div>';
  else h += '<div class="sc-grade" id="scGrade">' + scS.pags.map(function(q, i){ return '<div class="sc-mini" data-sc="abrir" data-i="' + i + '" role="button" tabindex="0" aria-label="Ajustar a página ' + (i + 1) + '"><img src="' + e(q.thumb) + '" alt="Página ' + (i + 1) + '"><b>' + (i + 1) + '</b><button type="button" data-sc="remover" data-i="' + i + '" aria-label="Remover a página ' + (i + 1) + '">×</button></div>'; }).join('') + '</div>';
  if (scS.msg) h += '<div class="sc-st sc-erro" role="alert">' + e(scS.msg) + '</div>';
  if (scS.busy) h += '<div class="sc-st" role="status">' + e(scS.busy) + '</div>';
  if (n && !(scS.opc && scS.opc.soLer)) h += '<div class="sc-op"><label>Tipo do documento <select id="scCat">' + scCatOpcoes() + '</select></label><label><input type="checkbox" id="scOcr"' + (scS.ocr ? ' checked' : '') + '> Ler o texto das páginas (o PDF fica pesquisável; leva alguns segundos por página)</label></div>';
  corpo.innerHTML = h;
  pe.innerHTML = '<button type="button" class="btn' + (n ? '' : ' btn-primary') + '" data-sc="camera"' + (scS.busy ? ' disabled' : '') + '>' + (n ? '+ Fotografar outra página' : 'Fotografar a página') + '</button><button type="button" class="btn" data-sc="galeria"' + (scS.busy ? ' disabled' : '') + '>Escolher da galeria</button>' +
    (n ? '<button type="button" class="btn btn-primary" data-sc="guardar"' + (scS.busy ? ' disabled' : '') + '>' + (scS.opc && scS.opc.soLer ? 'Ler os dados' : 'Guardar como PDF') + '</button>' : '');
}
function scCatOpcoes(){
  var cats = (typeof dkS !== 'undefined' && dkS.cats && dkS.cats.length) ? dkS.cats : [{ id: 'outros', nome: 'Outros' }], sel = scS.cat || 'outros';
  return cats.map(function(c){ return '<option value="' + escapeHtml(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + escapeHtml(c.nome) + '</option>'; }).join('');
}

/* ---------- cantos arrastáveis ---------- */
function scPosCantos(){
  var p = scAtual(), aj = scEl('scAj'); if (!p || !aj) return;
  var w = p.orig.width, h = p.orig.height;
  Array.prototype.forEach.call(aj.querySelectorAll('.sc-al'), function(a){ var q = p.cantos[+a.getAttribute('data-i')]; a.style.left = (q[0] / w * 100) + '%'; a.style.top = (q[1] / h * 100) + '%'; });
  var pl = scEl('scPoly'); if (pl) pl.setAttribute('points', p.cantos.map(function(q){ return q[0] + ',' + q[1]; }).join(' '));
}
function scArrastar(ev){
  var a = ev.target.closest ? ev.target.closest('.sc-al') : null, p = scAtual(); if (!a || !p) return;
  ev.preventDefault(); var i = +a.getAttribute('data-i'), aj = scEl('scAj');
  try{ a.setPointerCapture(ev.pointerId); }catch(e){}
  function mover(m){
    var r = aj.getBoundingClientRect(), x = (m.clientX - r.left) / r.width * p.orig.width, y = (m.clientY - r.top) / r.height * p.orig.height;
    p.cantos[i] = [Math.max(0, Math.min(p.orig.width, x)), Math.max(0, Math.min(p.orig.height, y))]; scPosCantos();
  }
  function soltar(){ a.removeEventListener('pointermove', mover); a.removeEventListener('pointerup', soltar); a.removeEventListener('pointercancel', soltar); }
  a.addEventListener('pointermove', mover); a.addEventListener('pointerup', soltar); a.addEventListener('pointercancel', soltar);
}

/* ---------- entrada de fotos ---------- */
function scNovaPagina(file){
  return scCarregar(file).then(function(c){
    return scUrlDe(c).then(function(u){ return { orig: c, url: u, cantos: scAuto(c), out: null, thumb: '', bytes: null, w: 0, h: 0, filtro: scS.filtro }; });
  });
}
function scEntrada(files){
  files = Array.prototype.filter.call(files || [], function(f){ return f && /^image\//.test(f.type || 'image/jpeg'); }); if (!files.length) return;
  scS.msg = ''; scS.busy = 'Preparando a foto…'; scDesenhar();
  var tok = scS.tok = (scS.tok || 0) + 1;
  files.reduce(function(pr, f){ return pr.then(function(){ return scNovaPagina(f).then(function(p){ if (tok !== scS.tok || !scEl('scOv')) return; scS.temp = scS.temp || []; scS.temp.push(p); }); }); }, Promise.resolve()).then(function(){
    scS.busy = ''; var fila = scS.temp || []; scS.temp = null; if (!scEl('scOv') || !fila.length) return;
    if (fila.length === 1){ scS.pags.push(fila[0]); scS.i = scS.pags.length - 1; scS.fase = 'ajuste'; scDesenhar(); return; }
    /* várias da galeria: já entram recortadas pelo palpite automático, com o filtro atual */
    scS.busy = 'Endireitando as páginas…'; scDesenhar();
    fila.reduce(function(pr, p){ return pr.then(function(){ return scFecharPagina(p); }); }, Promise.resolve()).then(function(){ fila.forEach(function(p){ scS.pags.push(p); }); scS.busy = ''; scS.fase = 'lista'; scS.i = -1; scDesenhar(); });
  }).catch(function(er){ scS.busy = ''; scS.msg = er.message || 'Não consegui abrir a foto.'; scDesenhar(); });
}
/* aplica o recorte e o filtro; guarda o JPEG final e a miniatura (a imagem grande não fica na memória) */
function scFecharPagina(p){
  var base = scEndireitar(p.orig, p.cantos), out = scFiltrar(base, scS.filtro); p.base = base; p.out = out; p.filtro = scS.filtro; p.w = out.width; p.h = out.height;
  return scJpeg(out).then(function(b){ p.bytes = b; var t = document.createElement('canvas'), k = 220 / Math.max(out.width, out.height); t.width = Math.max(1, Math.round(out.width * k)); t.height = Math.max(1, Math.round(out.height * k)); t.getContext('2d').drawImage(out, 0, 0, t.width, t.height); p.thumb = t.toDataURL('image/jpeg', 0.8); });
}
function scJpeg(c){ return new Promise(function(res, rej){ c.toBlob(function(b){ if (!b) return rej(new Error('Não consegui preparar a página.')); b.arrayBuffer().then(function(ab){ res(new Uint8Array(ab)); }, rej); }, 'image/jpeg', SC_Q); }); }

/* ---------- ações ---------- */
function scAcao(b){
  var a = b.getAttribute('data-sc'), p = scAtual(), i = +b.getAttribute('data-i');
  if (a === 'fechar'){
    if (scS.fase !== 'lista'){ if (p && !p.bytes) scS.pags.splice(scS.i, 1); scS.fase = 'lista'; scS.i = -1; scDesenhar(); return; }
    if (scS.pags.length && !window.confirm('Descartar as ' + scS.pags.length + ' página(s) escaneada(s)?')) return;
    scFechar(); return;
  }
  if (a === 'camera'){ var c = scEl('scCam'); if (c) c.click(); return; }
  if (a === 'galeria'){ var g = scEl('scGal'); if (g) g.click(); return; }
  if (a === 'abrir'){ var q = scS.pags[i]; if (!q) return; scS.i = i; scS.fase = 'ajuste'; scDesenhar(); return; }
  if (a === 'remover'){ var r = scS.pags[i]; if (r){ try{ URL.revokeObjectURL(r.url); }catch(e){} scS.pags.splice(i, 1); } scDesenhar(); return; }
  if (a === 'girar' && p){ p.orig = scGirar(p.orig); try{ URL.revokeObjectURL(p.url); }catch(e){} p.cantos = scAuto(p.orig); scUrlDe(p.orig).then(function(u){ p.url = u; scDesenhar(); }); return; }
  if (a === 'inteira' && p){ p.cantos = [[0, 0], [p.orig.width, 0], [p.orig.width, p.orig.height], [0, p.orig.height]]; scPosCantos(); return; }
  if (a === 'auto' && p){ p.cantos = scAuto(p.orig); scPosCantos(); return; }
  if (a === 'recortar' && p){ scS.busy = ''; b.disabled = true; b.textContent = 'Recortando…'; setTimeout(function(){ p.base = scEndireitar(p.orig, p.cantos); p.out = scFiltrar(p.base, scS.filtro); scS.fase = 'resultado'; scDesenhar(); }, 30); return; }
  if (a === 'filtro' && p){ scS.filtro = b.getAttribute('data-v'); p.out = scFiltrar(p.base, scS.filtro); scDesenhar(); return; }
  if (a === 'refazer' && p){ scS.fase = 'ajuste'; scDesenhar(); return; }
  if (a === 'usar' && p){ b.disabled = true; b.textContent = 'Guardando a página…'; scFecharPagina(p).then(function(){ p.base = null; scS.fase = 'lista'; scS.i = -1; scDesenhar(); }).catch(function(er){ scS.msg = er.message; scS.fase = 'lista'; scDesenhar(); }); return; }
  if (a === 'guardar'){ scGuardar(); return; }
  if (a === 'semler'){ scSemLer(); return; }
}
function scGuardar(){
  var pg = scS.pags.filter(function(p){ return p.bytes; }); if (!pg.length || scS.lendo) return;
  if (scS.opc && scS.opc.soLer) scS.ocr = true;
  if (!scS.ocr || typeof dcmOcrCarregar !== 'function') return scFinalizar(pg);
  var tok = scS.ocrTok = (scS.ocrTok || 0) + 1, ov = scEl('scOv'), box = document.createElement('div'); box.className = 'sc-oc'; box.id = 'scOc';
  box.innerHTML = '<div><b id="scOcT">Preparando a leitura do texto…</b><div class="sc-bar"><i id="scOcB"></i></div><small style="color:var(--ink-soft)">Na primeira vez o app baixa o leitor de texto (cerca de 12 MB). Tudo é lido aqui no seu aparelho.</small><button type="button" class="btn" data-sc="semler">Guardar sem ler</button></div>';
  ov.appendChild(box); scS.lendo = true;
  function prog(i){ var t = scEl('scOcT'), bb = scEl('scOcB'); if (t) t.textContent = 'Lendo a página ' + (i + 1) + ' de ' + pg.length + '…'; if (bb) bb.style.width = Math.round(i * 100 / pg.length) + '%'; }
  scLer(pg, tok, prog).then(function(){
    if (tok !== scS.ocrTok) return; scS.lendo = false; var o = scEl('scOc'); if (o) o.remove(); scFinalizar(pg);
  }).catch(function(er){
    if (tok !== scS.ocrTok) return; scS.lendo = false; var o = scEl('scOc'); if (o) o.remove();
    scS.ocr = false; scS.msg = 'Não consegui ler o texto agora (' + ((er && er.message) || 'sem conexão com o leitor') + '). A opção de ler o texto foi desligada: toque em "Guardar como PDF" para guardar as páginas assim mesmo.'; scDesenhar();
  });
}
/* lê o texto de cada página (um único leitor para todas); preenche p.palavras (com posição) e p.texto */
function scLer(pg, tok, prog){
  return dcmOcrCarregar().then(function(T){
    var cfg = Object.assign({ langPath: DCM_OCR_LANG }, window.__dcmOcrCfg || {});
    return T.createWorker('por', 1, cfg).then(function(w){
      scS.worker = w;
      function uma(i){
        if (i >= pg.length || tok !== scS.ocrTok) return Promise.resolve();
        prog(i);
        return w.recognize(new Blob([pg[i].bytes], { type: 'image/jpeg' })).then(function(r){
          var d = (r && r.data) || {}, ws = d.words || [];
          pg[i].palavras = ws.filter(function(x){ return x && x.bbox && String(x.text || '').trim() && (x.confidence == null || x.confidence >= 30); }).map(function(x){ return { t: x.text, x0: x.bbox.x0, y0: x.bbox.y0, x1: x.bbox.x1, y1: x.bbox.y1 }; });
          pg[i].texto = String(d.text || '').replace(/\s+/g, ' ').trim();
          pg[i].bruto = String(d.text || '');   /* com as quebras de linha: é o que o leitor de dados pessoais usa (cliente/ler-documento.js) */
          return uma(i + 1);
        });
      }
      function fim(){ scS.worker = null; try{ return w.terminate(); }catch(e){} }
      return uma(0).then(function(){ return fim(); }, function(er){ fim(); throw er; });
    });
  });
}
function scSemLer(){
  scS.ocrTok = (scS.ocrTok || 0) + 1; scS.lendo = false; var o = scEl('scOc'); if (o) o.remove();
  try{ if (scS.worker) scS.worker.terminate(); }catch(e){} scS.worker = null;
  var pg = scS.pags.filter(function(p){ return p.bytes; }); pg.forEach(function(p){ if (!p.texto) p.palavras = []; });
  scFinalizar(pg);
}
function scFinalizar(pg){
  var esc = scS.esc, cat = scS.cat || 'outros', d = new Date(), p2 = function(v){ return ('0' + v).slice(-2); }, nome = 'Documento escaneado ' + p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear() + '.pdf';
  var texto = pg.map(function(p){ return p.texto || ''; }).join('\n').trim(), bruto = pg.map(function(p){ return p.bruto || p.texto || ''; }).join('\n').trim();
  if (scS.opc && scS.opc.soLer){ var ao = scS.opc.aoLer; scFechar(); if (ao) ao(bruto, 'Documento escaneado'); return; }
  var arq = new File([dkPdfMontar(pg.map(function(p){ return { w: p.w, h: p.h, dados: p.bytes, palavras: p.palavras || [] }; }))], nome, { type: 'application/pdf' });
  scFechar();
  dkEnviar(esc, [arq], { categoria: cat, texto: texto });
  try{ if (/^c:/.test(String(esc || '')) && typeof lpOferecer === 'function') lpOferecer(esc.slice(2), bruto, nome); }catch(x){ console.error('ler dados do documento', x); }   /* achou RG/CPF/endereço: abre a conferência */
}
(function(){
  document.addEventListener('click', function(ev){ var b = ev.target.closest ? ev.target.closest('#scOv [data-sc]') : null; if (!b) return; if (b.getAttribute('data-sc') === 'remover'){ ev.stopPropagation(); } scAcao(b); });
  document.addEventListener('pointerdown', function(ev){ if (ev.target.closest && ev.target.closest('#scOv .sc-al')) scArrastar(ev); });
  document.addEventListener('change', function(ev){
    var t = ev.target; if (!t || !scEl('scOv')) return;
    if (t.id === 'scCam' || t.id === 'scGal'){ var fs = Array.prototype.slice.call(t.files || []); t.value = ''; scEntrada(fs); return; }
    if (t.id === 'scCat') scS.cat = t.value;
    if (t.id === 'scOcr') scS.ocr = !!t.checked;
  });
  window.addEventListener('popstate', function(){ if (scEl('scOv')){ scS.hist = false; scFechar(true); } });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && scEl('scOv')){ var x = scEl('scOv').querySelector('[data-sc="fechar"]'); if (x) scAcao(x); } });
})();
window.scAbrir = scAbrir;
window.__horusTeste = Object.assign(window.__horusTeste || {}, { scAbrir: scAbrir, scAuto: scAuto, scEndireitar: scEndireitar, scFiltrar: scFiltrar });
