/* ============================================================
   ESCANEADOR (prefixo sc) — "Scanner › Escanear documento": a câmera do celular vira um scanner.
   Fluxo: fotografa (ou escolhe da galeria) → o app acha as 4 pontas da folha (palpite automático; a pessoa arrasta os cantos se precisar)
   → endireita a folha (correção de perspectiva) → filtro: Colorido / Cinza / Documento (fundo branco, letra preta, sem sombra)
   → junta várias páginas → guarda UM PDF na ficha (dkEnviar). Tudo roda no aparelho; nenhuma imagem sai daqui antes de guardar.
   Uso: scAbrir(esc)  — esc = "c:<cliente>" ou "p:<processo>", o mesmo código da área de documentos (arquivos.js).
   ============================================================ */
var SC_LADO = 2200, SC_SAIDA = 2000, SC_Q = 0.78;
var scS = { esc: '', pags: [], i: -1, fase: 'lista', filtro: 'doc', cat: '', busy: '', hist: false, temp: null, fila: null, nFila: 0 };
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
    '.sc-oc{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}.sc-oc>div{background:var(--surface);border-radius:16px;padding:18px;max-width:380px;width:100%;display:flex;flex-direction:column;gap:12px;align-items:center;text-align:center;font-size:var(--t4)}' +
    '.sc-cam{position:relative;flex:1 1 auto;width:100%;max-width:760px;min-height:240px;background:#000;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center}.sc-cam video{width:100%;height:100%;object-fit:contain;display:block;background:#000}' +
    '.sc-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s}.sc-flash.on{opacity:.8;transition:none}' +
    '.sc-dica{position:absolute;left:8px;right:8px;top:8px;text-align:center;color:#fff;background:rgba(0,0,0,.55);border-radius:10px;padding:6px 10px;font-size:var(--t3);pointer-events:none}' +
    '.sc-lpe{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;width:100%;max-width:560px}.sc-lpe .btn{min-height:46px;justify-self:end}' +
    '.sc-obt{flex:0 0 auto;width:74px;height:74px;border-radius:50%;border:5px solid var(--accent,#2563eb);background:#fff;box-shadow:inset 0 0 0 3px var(--surface);cursor:pointer;padding:0}.sc-obt:disabled{opacity:.45}' +
    '.sc-lmini{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--t3);color:var(--ink-soft);line-height:1.25}.sc-lmini span{min-width:0}.sc-lmini img{width:40px;height:52px;object-fit:cover;border-radius:6px;border:1px solid var(--border);background:#fff}' +
    '.sc-todas{width:100%;max-width:760px;display:flex;flex-direction:column;gap:6px;align-items:center;font-size:var(--t3);color:var(--ink-soft)}' +
    '.sc-mini i{position:absolute;left:6px;top:6px;background:#b45309;color:#fff;border-radius:10px;font-size:var(--t2);font-style:normal;padding:1px 8px}' +
    '.sc-aviso{width:100%;max-width:760px;text-align:center;font-size:var(--t3);color:#92400e}' ;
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
function scBlobDe(c){ return new Promise(function(res, rej){ c.toBlob(function(b){ b ? res(b) : rej(new Error('Não consegui guardar a foto.')); }, 'image/jpeg', 0.9); }); }
/* a foto grande não fica na memória depois que a página está pronta: guarda o JPEG (p.blob) e solta o canvas (p.orig); scGarantirOrig traz de volta quando precisar ajustar */
function scSoltar(p){ p.orig = null; p.base = null; }
function scGarantirOrig(p){ if (p.orig) return Promise.resolve(p); return scCarregar(p.blob).then(function(c){ p.orig = c; return p; }); }

/* ---------- achar a folha (v2): várias "máscaras" candidatas (claro/escuro, cor, grupos de cor), cada mancha vira um quadrilátero e a melhor
   pontuação leva: forma de folha + a borda do quadrilátero separa de fato duas cores diferentes + preenchimento. Funciona com folha colorida,
   fundo claro, fundo estampado e folha escura; se nada convence, cai na margem de 5%. ---------- */
function scMargem(w, h){ var m = 0.05; return [[w * m, h * m], [w * (1 - m), h * m], [w * (1 - m), h * (1 - m)], [w * m, h * (1 - m)]]; }
function scAreaQuad(q){ var a = 0; for (var i = 0; i < 4; i++){ var p = q[i], n = q[(i + 1) % 4]; a += p[0] * n[1] - n[0] * p[1]; } return Math.abs(a) / 2; }
function scOtsu8(v, n){
  var hist = new Array(256).fill(0), i, sum = 0; for (i = 0; i < n; i++){ hist[v[i]]++; sum += v[i]; }
  var sB = 0, wB = 0, mx = -1, thr = 128;
  for (i = 0; i < 256; i++){ wB += hist[i]; if (!wB) continue; var wF = n - wB; if (!wF) break; sB += i * hist[i]; var mB = sB / wB, mF = (sum - sB) / wF, bt = wB * wF * (mB - mF) * (mB - mF); if (bt > mx){ mx = bt; thr = i; } }
  return thr;
}
/* k grupos de cor (k-means pequeno, sementes nos percentis do brilho: sempre o mesmo resultado para a mesma foto) */
function scGrupos(R, G, B, L, n, k){
  var idx = [], i, j, passo = Math.max(1, Math.floor(n / 4000)); for (i = 0; i < n; i += passo) idx.push(i);
  idx.sort(function(a, b){ return L[a] - L[b]; });
  var C = []; for (j = 0; j < k; j++){ var q = idx[Math.min(idx.length - 1, Math.floor((j + 0.5) / k * idx.length))]; C.push([R[q], G[q], B[q]]); }
  var lab = new Uint8Array(n);
  function atribui(todos){
    var mudou = 0, S = []; for (j = 0; j < k; j++) S.push([0, 0, 0, 0]);
    var lista = todos ? null : idx, m = todos ? n : lista.length;
    for (var t = 0; t < m; t++){
      var p = todos ? t : lista[t], best = 0, bd = 1e12;
      for (j = 0; j < k; j++){ var dr = R[p] - C[j][0], dg = G[p] - C[j][1], db = B[p] - C[j][2], d = dr * dr + dg * dg + db * db; if (d < bd){ bd = d; best = j; } }
      if (lab[p] !== best){ lab[p] = best; mudou++; }
      S[best][0] += R[p]; S[best][1] += G[p]; S[best][2] += B[p]; S[best][3]++;
    }
    for (j = 0; j < k; j++) if (S[j][3]) C[j] = [S[j][0] / S[j][3], S[j][1] / S[j][3], S[j][2] / S[j][3]];
    return mudou;
  }
  for (i = 0; i < 8; i++) if (!atribui(false) && i) break;
  atribui(true); return lab;
}
function scErode(M, sw, sh, r){   /* mínimo numa janela (2r+1)² */
  var n = sw * sh, T = new Uint8Array(n), O = new Uint8Array(n), x, y, d;
  for (y = 0; y < sh; y++) for (x = 0; x < sw; x++){ var v = 1; for (d = -r; d <= r; d++){ var xx = x + d; if (xx < 0 || xx >= sw || !M[y * sw + xx]){ v = 0; break; } } T[y * sw + x] = v; }
  for (y = 0; y < sh; y++) for (x = 0; x < sw; x++){ var u = 1; for (d = -r; d <= r; d++){ var yy = y + d; if (yy < 0 || yy >= sh || !T[yy * sw + x]){ u = 0; break; } } O[y * sw + x] = u; }
  return O;
}
function scDilate(M, sw, sh, r){
  var n = sw * sh, T = new Uint8Array(n), O = new Uint8Array(n), x, y, d;
  for (y = 0; y < sh; y++) for (x = 0; x < sw; x++){ var v = 0; for (d = -r; d <= r; d++){ var xx = x + d; if (xx >= 0 && xx < sw && M[y * sw + xx]){ v = 1; break; } } T[y * sw + x] = v; }
  for (y = 0; y < sh; y++) for (x = 0; x < sw; x++){ var u = 0; for (d = -r; d <= r; d++){ var yy = y + d; if (yy >= 0 && yy < sh && T[yy * sw + x]){ u = 1; break; } } O[y * sw + x] = u; }
  return O;
}
/* as maiores manchas (≥ minFr da imagem): [{ id, cont, lab }] */
function scManchas(M, sw, sh, minFr, maxN){
  var n = sw * sh, lab = new Int32Array(n), id = 0, pilha = new Int32Array(n), out = [], i;
  for (i = 0; i < n; i++){
    if (!M[i] || lab[i]) continue;
    id++; var topo = 0, cont = 0; pilha[topo++] = i; lab[i] = id;
    while (topo){
      var p = pilha[--topo]; cont++; var px = p % sw, py = (p - px) / sw;
      if (px > 0 && M[p - 1] && !lab[p - 1]){ lab[p - 1] = id; pilha[topo++] = p - 1; }
      if (px < sw - 1 && M[p + 1] && !lab[p + 1]){ lab[p + 1] = id; pilha[topo++] = p + 1; }
      if (py > 0 && M[p - sw] && !lab[p - sw]){ lab[p - sw] = id; pilha[topo++] = p - sw; }
      if (py < sh - 1 && M[p + sw] && !lab[p + sw]){ lab[p + sw] = id; pilha[topo++] = p + sw; }
    }
    if (cont >= n * minFr && cont <= n * 0.985) out.push({ id: id, cont: cont });
  }
  out.sort(function(a, b){ return b.cont - a.cont; });
  return out.slice(0, maxN).map(function(o){ o.lab = lab; return o; });
}
function scCasco(pts){   /* envoltória convexa (monotone chain), sentido horário na tela */
  pts.sort(function(a, b){ return a[0] - b[0] || a[1] - b[1]; });
  var cr = function(o, a, b){ return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [], i;
  for (i = 0; i < pts.length; i++){ while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
  for (i = pts.length - 1; i >= 0; i--){ while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
  lo.pop(); up.pop(); return lo.concat(up);
}
/* casco → 4 vértices (tira sempre o de menor triângulo) → cada lado é empurrado para fora até cobrir o casco → cantos = cruzamento dos lados */
function scQuadDoCasco(H, sw, sh){
  if (H.length < 4) return null;
  var V = H.map(function(p, i){ return i; });
  while (V.length > 4){
    var mi = 0, ma = 1e18;
    for (var i = 0; i < V.length; i++){ var a = H[V[(i + V.length - 1) % V.length]], b = H[V[i]], c = H[V[(i + 1) % V.length]], ar = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])); if (ar < ma){ ma = ar; mi = i; } }
    V.splice(mi, 1);
  }
  var L = [], s, k, orient = 0;
  for (s = 0; s < 4; s++){ var A = H[V[s]], Bv = H[V[(s + 1) % 4]]; orient += A[0] * Bv[1] - Bv[0] * A[1]; }
  for (s = 0; s < 4; s++){
    var P = H[V[s]], Q = H[V[(s + 1) % 4]], dx = Q[0] - P[0], dy = Q[1] - P[1], ln = Math.hypot(dx, dy) || 1, nx = dy / ln, ny = -dx / ln;
    if (orient < 0){ nx = -nx; ny = -ny; }
    var ia = V[s], ib = V[(s + 1) % 4], mx = 0, cnt = (ib - ia + H.length) % H.length;
    for (k = 0; k <= cnt; k++){ var Z = H[(ia + k) % H.length], dd = (Z[0] - P[0]) * nx + (Z[1] - P[1]) * ny; if (dd > mx) mx = dd; }
    L.push([P[0] + nx * mx, P[1] + ny * mx, dx / ln, dy / ln]);
  }
  var Q4 = [];
  for (s = 0; s < 4; s++){
    var l1 = L[(s + 3) % 4], l2 = L[s], det = l1[2] * l2[3] - l1[3] * l2[2];
    if (Math.abs(det) < 1e-6) return null;
    var t = ((l2[0] - l1[0]) * l2[3] - (l2[1] - l1[1]) * l2[2]) / det;
    Q4.push([Math.max(0, Math.min(sw - 1, l1[0] + t * l1[2])), Math.max(0, Math.min(sh - 1, l1[1] + t * l1[3]))]);
  }
  return Q4;
}
function scOrdena(q){   /* TL, TR, BR, BL */
  var cx = 0, cy = 0, i; q.forEach(function(p){ cx += p[0] / 4; cy += p[1] / 4; });
  var o = q.slice().sort(function(a, b){ return Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx); });
  var tl = 0, m = 1e18; for (i = 0; i < 4; i++){ var s = o[i][0] + o[i][1]; if (s < m){ m = s; tl = i; } }
  return [o[tl], o[(tl + 1) % 4], o[(tl + 2) % 4], o[(tl + 3) % 4]];
}
/* nota de forma (0..1): ângulos perto de 90°, lados opostos parecidos, proporção de folha */
function scForma(q){
  var f = 1, i;
  for (i = 0; i < 4; i++){
    var a = q[(i + 3) % 4], b = q[i], c = q[(i + 1) % 4], ux = a[0] - b[0], uy = a[1] - b[1], vx = c[0] - b[0], vy = c[1] - b[1], cs = Math.abs((ux * vx + uy * vy) / ((Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1));
    f *= 1 - Math.max(0, Math.min(1, (cs - 0.30) / 0.45));
  }
  var w1 = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), w2 = Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]), h1 = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]), h2 = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]);
  var rw = Math.min(w1, w2) / (Math.max(w1, w2) || 1), rh = Math.min(h1, h2) / (Math.max(h1, h2) || 1);
  f *= Math.min(1, Math.max(0, (Math.min(rw, rh) - 0.35) / 0.35));
  var asp = Math.max((w1 + w2), (h1 + h2)) / (Math.min(w1 + w2, h1 + h2) || 1);
  f *= asp <= 2.2 ? 1 : Math.max(0, 1 - (asp - 2.2) / 1.2);
  return f;
}
/* a borda do quadrilátero separa mesmo duas cores? (fração dos pontos de cada lado com diferença dentro×fora; devolve { lados:[4], media }) */
function scCorPagina(q, R, G, B, sw, sh){   /* cor típica do miolo do quadrilátero (mediana de uma grade de pontos) */
  var xs = [], rs = [], gs = [], bs = [], i, j, N = 18;
  for (i = 0; i < N; i++) for (j = 0; j < N; j++){
    var u = 0.1 + 0.8 * (i + 0.5) / N, v = 0.1 + 0.8 * (j + 0.5) / N, tx = q[0][0] + (q[1][0] - q[0][0]) * u, ty = q[0][1] + (q[1][1] - q[0][1]) * u, bx = q[3][0] + (q[2][0] - q[3][0]) * u, by = q[3][1] + (q[2][1] - q[3][1]) * u;
    var x = Math.round(tx + (bx - tx) * v), y = Math.round(ty + (by - ty) * v); if (x < 0 || y < 0 || x >= sw || y >= sh) continue;
    var p = y * sw + x; rs.push(R[p]); gs.push(G[p]); bs.push(B[p]);
  }
  var md = function(a){ a.sort(function(m, n){ return m - n; }); return a.length ? a[a.length >> 1] : 0; };
  return [md(rs), md(gs), md(bs)];
}
/* a borda do quadrilátero é mesmo a borda de uma folha? Em cada ponto dos 4 lados: por dentro a cor é a da folha e por fora é outra (um corte no meio de um carpete não passa) */
function scBordas(q, R, G, B, sw, sh){
  var lados = [], s, t, pc = scCorPagina(q, R, G, B, sw, sh);
  var dc = function(e, n){ return Math.hypot(e[0] / n - pc[0], e[1] / n - pc[1], e[2] / n - pc[2]) / 255; };
  var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  for (s = 0; s < 4; s++){
    var P = q[s], Q = q[(s + 1) % 4], dx = Q[0] - P[0], dy = Q[1] - P[1], ln = Math.hypot(dx, dy) || 1, nx = dy / ln, ny = -dx / ln;
    if ((P[0] + dx / 2 - cx) * nx + (P[1] + dy / 2 - cy) * ny < 0){ nx = -nx; ny = -ny; }   /* normal para fora */
    var ok = 0, tot = 0, N = 28;
    for (t = 0; t < N; t++){
      var u = 0.06 + 0.88 * t / (N - 1), bx = P[0] + dx * u, by = P[1] + dy * u, ei = [0, 0, 0], eo = [0, 0, 0], ef = [0, 0, 0], ni = 0, no = 0, nf = 0, dd;
      for (dd = 9; dd <= 12; dd += 1.5){ var xf = Math.round(bx - nx * dd), yf = Math.round(by - ny * dd); if (xf >= 0 && xf < sw && yf >= 0 && yf < sh){ var pf = yf * sw + xf; ef[0] += R[pf]; ef[1] += G[pf]; ef[2] += B[pf]; nf++; } }
      for (dd = 1.5; dd <= 4.5; dd += 1.5){
        var xi = Math.round(bx - nx * dd), yi = Math.round(by - ny * dd), xo = Math.round(bx + nx * dd), yo = Math.round(by + ny * dd);
        if (xi >= 0 && xi < sw && yi >= 0 && yi < sh){ var pi = yi * sw + xi; ei[0] += R[pi]; ei[1] += G[pi]; ei[2] += B[pi]; ni++; }
        if (xo >= 0 && xo < sw && yo >= 0 && yo < sh){ var po = yo * sw + xo; eo[0] += R[po]; eo[1] += G[po]; eo[2] += B[po]; no++; }
      }
      tot++;
      if (!ni) continue;
      var dentro = nf ? Math.hypot(ei[0] / ni - ef[0] / nf, ei[1] / ni - ef[1] / nf, ei[2] / ni - ef[2] / nf) / 255 < 0.12 : true;   /* por dentro, a cor da folha segue igual (mesmo com sombra) */
      if (!no){ if (dentro) ok += 0.3; continue; }   /* a borda da foto: a folha pode continuar para fora */
      var df = Math.hypot(ei[0] / ni - eo[0] / no, ei[1] / ni - eo[1] / no, ei[2] / ni - eo[2] / no) / 255;
      if (dentro && df > 0.07) ok += 1;
    }
    lados.push(ok / Math.max(1, tot));
  }
  var soma = 0, mn = 1; lados.forEach(function(v){ soma += v; if (v < mn) mn = v; });
  return { lados: lados, media: soma / 4, minimo: mn };
}
function scNotaQuad(q, cont, R, G, B, sw, sh){
  var area = scAreaQuad(q), fr = area / (sw * sh); if (fr < 0.06) return 0;
  var af = Math.max(0.1, Math.min(1, (fr - 0.03) / 0.17)) * (fr > 0.9 ? 0.2 : 1), fill = cont / Math.max(1, area), ff = Math.max(0, Math.min(1, (fill - 0.45) / 0.3));
  if (ff <= 0) return 0;
  var fm = scForma(q); if (fm <= 0.02) return 0;
  var bd = scBordas(q, R, G, B, sw, sh), ed = 0.6 * bd.media + 0.4 * bd.minimo;
  return af * ff * fm * (0.1 + 0.9 * ed * ed);
}
function scAuto(cv){
  try{
    var w = cv.width, h = cv.height, k = Math.min(1, 280 / Math.max(w, h)), sw = Math.max(16, Math.round(w * k)), sh = Math.max(16, Math.round(h * k));
    var c = document.createElement('canvas'); c.width = sw; c.height = sh; var x = c.getContext('2d'); x.drawImage(cv, 0, 0, sw, sh);
    var d = x.getImageData(0, 0, sw, sh).data, n = sw * sh, i;
    var R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), L = new Uint8Array(n), S = new Uint8Array(n);
    for (i = 0; i < n; i++){
      var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      R[i] = r; G[i] = g; B[i] = b; L[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b); S[i] = mx ? Math.round(255 * (mx - mn) / mx) : 0;
    }
    var mascaras = [], tL = scOtsu8(L, n), tS = scOtsu8(S, n), M, j;
    var mk = function(fn){ var m = new Uint8Array(n); for (var q = 0; q < n; q++) m[q] = fn(q) ? 1 : 0; return m; };
    mascaras.push(mk(function(q){ return L[q] > tL; }), mk(function(q){ return L[q] <= tL; }), mk(function(q){ return S[q] > tS; }), mk(function(q){ return S[q] <= tS; }));
    [2, 3, 4, 5, 6].forEach(function(kk){
      var lab = scGrupos(R, G, B, L, n, kk);
      for (j = 0; j < kk; j++) mascaras.push(mk(function(q){ return lab[q] === j; }));
    });
    /* cor "pura" (sem o efeito de luz e sombra): separa a folha amarela/rosa da mesa quando a sombra muda o brilho de um lado a outro */
    var Rc = new Float32Array(n), Gc = new Float32Array(n), Bc = new Float32Array(n);
    for (i = 0; i < n; i++){ var sm = R[i] + G[i] + B[i] + 30; Rc[i] = 700 * R[i] / sm; Gc[i] = 700 * G[i] / sm; Bc[i] = 0.35 * L[i]; }
    [3, 4, 5].forEach(function(kk){
      var lab2 = scGrupos(Rc, Gc, Bc, Bc, n, kk);
      for (j = 0; j < kk; j++) mascaras.push(mk(function(q){ return lab2[q] === j; }));
    });
    var melhor = null, nota = 0.16;
    mascaras.forEach(function(Mk,mi){
      (mi < 4 ? [1, 3] : [3]).forEach(function(r){
        var Cl = scErode(scDilate(Mk, sw, sh, 3), sw, sh, 3), O = scDilate(scErode(Cl, sw, sh, r), sw, sh, r);
        scManchas(O, sw, sh, 0.05, 2).forEach(function(m){
          var pts = [], p, px, py;
          for (p = 0; p < n; p++){
            if (m.lab[p] !== m.id) continue; px = p % sw; py = (p - px) / sw;
            if (px === 0 || py === 0 || px === sw - 1 || py === sh - 1 || m.lab[p - 1] !== m.id || m.lab[p + 1] !== m.id || m.lab[p - sw] !== m.id || m.lab[p + sw] !== m.id) pts.push([px, py]);
          }
          var q = scQuadDoCasco(scCasco(pts), sw, sh); if (!q) return;
          q = scOrdena(q); var nt = scNotaQuad(q, m.cont, R, G, B, sw, sh);
          if (nt > nota){ nota = nt; melhor = q; }
        });
      });
    });
    if (!melhor){ var mg = scMargem(w, h); mg.incerto = true; return mg; }
    return melhor.map(function(p){ return [(p[0] + 0.5) / sw * w, (p[1] + 0.5) / sh * h]; });
  }catch(e){ var m2 = scMargem(cv.width, cv.height); m2.incerto = true; return m2; }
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
  var ov = scEl('scOv'); if (!ov) return; scCamParar();
  scS.pags.forEach(function(p){ if (p.url) try{ URL.revokeObjectURL(p.url); }catch(e){} if (p.thumb && p.thumb.indexOf('blob:') === 0) try{ URL.revokeObjectURL(p.thumb); }catch(e){} });
  ov.remove(); var h = scS.hist; scS.hist = false; scS.tok = (scS.tok || 0) + 1;
  if (h && !voltou){ try{ history.back(); }catch(e){} }
}
function scDesenhar(){
  var topo = scEl('scTopo'), corpo = scEl('scCorpo'), pe = scEl('scPe'); if (!topo) return;
  var e = escapeHtml, n = scS.pags.length, p = scAtual(), f = scS.fase;
  if (f === 'lote'){ scLoteAtualiza(); return; }
  if (f === 'ajuste' && p){
    topo.innerHTML = scTopo('Ajuste os cantos', 'Arraste as 4 bolinhas até as pontas da folha');
    corpo.innerHTML = '<div class="sc-aj" id="scAj"><img id="scAjImg" alt="Foto da página" src="' + e(p.url) + '"><svg id="scAjSvg" viewBox="0 0 ' + p.ow + ' ' + p.oh + '" preserveAspectRatio="none"><polygon id="scPoly"></polygon></svg>' +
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
  if (!n) h += '<div class="sc-vazio">Fotografe a folha sobre uma mesa, com boa luz. O app acha as pontas, endireita e deixa o fundo branco. Pode juntar várias páginas num só PDF. Tem muitas folhas? Use "Escanear em lote": tire as fotos em sequência e confira só no final.</div>';
  else h += scTodasHtml() + '<div class="sc-grade" id="scGrade">' + scS.pags.map(function(q, i){ return '<div class="sc-mini" data-sc="abrir" data-i="' + i + '" role="button" tabindex="0" aria-label="Ajustar a página ' + (i + 1) + '"><img src="' + e(q.thumb) + '" alt="Página ' + (i + 1) + '"><b>' + (i + 1) + '</b>' + (q.incerto ? '<i>Conferir</i>' : '') + '<button type="button" data-sc="remover" data-i="' + i + '" aria-label="Remover a página ' + (i + 1) + '">×</button></div>'; }).join('') + '</div>';
  if (scS.aviso) h += '<div class="sc-aviso" role="status">' + e(scS.aviso) + '</div>';
  if (scS.msg) h += '<div class="sc-st sc-erro" role="alert">' + e(scS.msg) + '</div>';
  if (scS.busy) h += '<div class="sc-st" role="status">' + e(scS.busy) + '</div>';
  if (n && !(scS.opc && scS.opc.soLer)) h += '<div class="sc-op"><label>Tipo do documento <select id="scCat">' + scCatOpcoes() + '</select></label><label><input type="checkbox" id="scOcr"' + (scS.ocr ? ' checked' : '') + '> Ler o texto das páginas (o PDF fica pesquisável; leva alguns segundos por página)</label></div>';
  corpo.innerHTML = h;
  pe.innerHTML = '<button type="button" class="btn' + (n ? '' : ' btn-primary') + '" data-sc="camera"' + (scS.busy ? ' disabled' : '') + '>' + (n ? '+ Fotografar outra página' : 'Fotografar a página') + '</button><button type="button" class="btn" data-sc="' + (scS.semCam ? 'camlote' : 'lote') + '"' + (scS.busy ? ' disabled' : '') + '>' + (scS.semCam ? 'Fotografar a próxima' : (n ? '+ Mais em lote' : 'Escanear em lote')) + '</button><button type="button" class="btn" data-sc="galeria"' + (scS.busy ? ' disabled' : '') + '>Escolher da galeria</button>' +
    (n ? '<button type="button" class="btn btn-primary" data-sc="guardar"' + (scS.busy ? ' disabled' : '') + '>' + (scS.opc && scS.opc.soLer ? 'Ler os dados' : 'Guardar como PDF') + '</button>' : '');
}
function scCatOpcoes(){
  var cats = (typeof dkS !== 'undefined' && dkS.cats && dkS.cats.length) ? dkS.cats : [{ id: 'outros', nome: 'Outros' }], sel = scS.cat || 'outros';
  return cats.map(function(c){ return '<option value="' + escapeHtml(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + escapeHtml(c.nome) + '</option>'; }).join('');
}

/* ---------- cantos arrastáveis ---------- */
function scPosCantos(){
  var p = scAtual(), aj = scEl('scAj'); if (!p || !aj) return;
  var w = p.ow, h = p.oh;
  Array.prototype.forEach.call(aj.querySelectorAll('.sc-al'), function(a){ var q = p.cantos[+a.getAttribute('data-i')]; a.style.left = (q[0] / w * 100) + '%'; a.style.top = (q[1] / h * 100) + '%'; });
  var pl = scEl('scPoly'); if (pl) pl.setAttribute('points', p.cantos.map(function(q){ return q[0] + ',' + q[1]; }).join(' '));
}
function scArrastar(ev){
  var a = ev.target.closest ? ev.target.closest('.sc-al') : null, p = scAtual(); if (!a || !p) return;
  ev.preventDefault(); var i = +a.getAttribute('data-i'), aj = scEl('scAj');
  try{ a.setPointerCapture(ev.pointerId); }catch(e){}
  function mover(m){
    var r = aj.getBoundingClientRect(), x = (m.clientX - r.left) / r.width * p.ow, y = (m.clientY - r.top) / r.height * p.oh;
    p.cantos[i] = [Math.max(0, Math.min(p.ow, x)), Math.max(0, Math.min(p.oh, y))]; p.incerto = false; scPosCantos();
  }
  function soltar(){ a.removeEventListener('pointermove', mover); a.removeEventListener('pointerup', soltar); a.removeEventListener('pointercancel', soltar); }
  a.addEventListener('pointermove', mover); a.addEventListener('pointerup', soltar); a.addEventListener('pointercancel', soltar);
}

/* ---------- entrada de fotos ---------- */
function scPaginaDeCanvas(c){
  return scBlobDe(c).then(function(b){
    var q = scAuto(c);
    return { orig: c, blob: b, url: URL.createObjectURL(b), ow: c.width, oh: c.height, cantos: q, incerto: !!q.incerto, out: null, thumb: '', bytes: null, w: 0, h: 0, filtro: scS.filtro };
  });
}
function scNovaPagina(file){ return scCarregar(file).then(scPaginaDeCanvas); }
function scEntrada(files, direto){   /* direto: já entra recortada (lote); senão, 1 foto abre o ajuste dos cantos */
  files = Array.prototype.filter.call(files || [], function(f){ return f && /^image\//.test(f.type || 'image/jpeg'); }); if (!files.length) return;
  scS.msg = ''; scS.busy = 'Preparando a foto…'; scDesenhar();
  var tok = scS.tok = (scS.tok || 0) + 1;
  files.reduce(function(pr, f){ return pr.then(function(){ return scNovaPagina(f).then(function(p){ if (tok !== scS.tok || !scEl('scOv')) return; scS.temp = scS.temp || []; scS.temp.push(p); }); }); }, Promise.resolve()).then(function(){
    scS.busy = ''; var fila = scS.temp || []; scS.temp = null; if (!scEl('scOv') || !fila.length) return;
    if (fila.length === 1 && !direto){ scS.pags.push(fila[0]); scS.i = scS.pags.length - 1; scS.fase = 'ajuste'; scDesenhar(); return; }
    /* várias da galeria (ou do lote): já entram recortadas pelo palpite automático, com o filtro atual */
    scS.busy = 'Endireitando as páginas…'; scDesenhar();
    fila.reduce(function(pr, p){ return pr.then(function(){ return scFecharPagina(p); }); }, Promise.resolve()).then(function(){ fila.forEach(function(p){ scS.pags.push(p); }); scS.busy = ''; scS.fase = 'lista'; scS.i = -1; scDesenhar(); });
  }).catch(function(er){ scS.busy = ''; scS.msg = er.message || 'Não consegui abrir a foto.'; scDesenhar(); });
}
/* aplica o recorte e o filtro; guarda o JPEG final e a miniatura (a imagem grande não fica na memória) */
function scFecharPagina(p){
  var base = scEndireitar(p.orig, p.cantos), out = scFiltrar(base, scS.filtro); p.base = base; p.out = out; p.filtro = scS.filtro; p.w = out.width; p.h = out.height;
  return scJpeg(out).then(function(b){ p.bytes = b; var t = document.createElement('canvas'), k = 220 / Math.max(out.width, out.height); t.width = Math.max(1, Math.round(out.width * k)); t.height = Math.max(1, Math.round(out.height * k)); t.getContext('2d').drawImage(out, 0, 0, t.width, t.height); p.thumb = t.toDataURL('image/jpeg', 0.8); scSoltar(p); });
}
function scJpeg(c){ return new Promise(function(res, rej){ c.toBlob(function(b){ if (!b) return rej(new Error('Não consegui preparar a página.')); b.arrayBuffer().then(function(ab){ res(new Uint8Array(ab)); }, rej); }, 'image/jpeg', SC_Q); }); }

/* ---------- lote: várias páginas em sequência, conferência no fim, filtro para todas ---------- */
function scTodasHtml(){
  var n = scS.pags.length, inc = scS.pags.filter(function(q){ return q.incerto; }).length, d = scS.busy ? ' disabled' : '';
  return '<div class="sc-todas"><span>Filtro de todas as páginas</span><div class="sc-chips" id="scTodas">' + [['doc', 'Documento'], ['cinza', 'Cinza'], ['cor', 'Colorido']].map(function(c){ return '<button type="button" data-sc="filtrotodas" data-v="' + c[0] + '"' + d + (scS.filtro === c[0] ? ' class="on"' : '') + '>' + c[1] + '</button>'; }).join('') + '</div>' +
    '<small>' + (n > 1 ? 'Toque numa página para ajustar os cantos dela.' : 'Toque na página para ajustar os cantos.') + '</small></div>' +
    (inc ? '<div class="sc-aviso" role="status">' + inc + (inc === 1 ? ' página ficou com o recorte incerto' : ' páginas ficaram com o recorte incerto') + ' (marcadas "Conferir"): toque para ajustar os cantos.</div>' : '');
}
/* aplica um filtro a todas as páginas de uma vez, uma por vez (poupa memória) */
function scFiltroTodas(v){
  if (scS.busy || !/^(doc|cinza|cor)$/.test(v || '')) return;
  scS.filtro = v; scS.msg = ''; var tok = scS.tok = (scS.tok || 0) + 1, lista = scS.pags.filter(function(p){ return p.bytes && p.filtro !== v; });
  if (!lista.length){ scDesenhar(); return; }
  var feitas = 0;
  function uma(){
    if (tok !== scS.tok || !scEl('scOv')) return Promise.resolve();
    if (feitas >= lista.length) return Promise.resolve();
    var p = lista[feitas]; scS.busy = 'Aplicando o filtro: página ' + (feitas + 1) + ' de ' + lista.length + '…'; scDesenhar();
    return new Promise(function(r){ setTimeout(r, 20); }).then(function(){ return scGarantirOrig(p); }).then(function(){ return scFecharPagina(p); }).then(function(){ feitas++; return uma(); });
  }
  uma().then(function(){ if (tok !== scS.tok) return; scS.busy = ''; scDesenhar(); }).catch(function(er){ scS.busy = ''; scS.msg = (er && er.message) || 'Não consegui aplicar o filtro.'; scDesenhar(); });
}
function scCamParar(){
  var v = scEl('scVid'); try{ if (v){ v.pause(); v.srcObject = null; } }catch(e){}
  try{ if (scS.stream) scS.stream.getTracks().forEach(function(t){ t.stop(); }); }catch(e){}
  scS.stream = null;
}
function scLoteAbrir(){
  if (scS.busy) return;
  var md = navigator.mediaDevices;
  if (!md || !md.getUserMedia){ scLoteSemCamera('Este aparelho não deixa o app abrir a câmera direto.'); return; }
  scS.fase = 'lote'; scS.msg = ''; scLoteMontar();
  scCamIniciar();
}
function scCamIniciar(){
  var tok = scS.camTok = (scS.camTok || 0) + 1;
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 2160 } }, audio: false }).then(function(st){
    if (tok !== scS.camTok || scS.fase !== 'lote' || !scEl('scOv')){ st.getTracks().forEach(function(t){ t.stop(); }); return; }
    scS.stream = st; var v = scEl('scVid'); if (!v) return; v.srcObject = st; var pl = v.play(); if (pl && pl.catch) pl.catch(function(){});
    var d = scEl('scDica'); if (d) d.textContent = 'Aponte para a folha e toque no botão redondo a cada página';
    scLoteAtualiza();
  }).catch(function(er){
    if (tok !== scS.camTok) return;
    scLoteSemCamera(er && er.name === 'NotAllowedError' ? 'A câmera está bloqueada para o Horus neste aparelho.' : 'Não consegui abrir a câmera.');
  });
}
/* sem câmera direta: o lote continua com a câmera do aparelho, uma foto por toque (já entram recortadas) */
function scLoteSemCamera(motivo){
  scCamParar(); scS.fase = 'lista'; scS.i = -1; scS.msg = '';
  scS.aviso = motivo + ' Use "Fotografar a próxima" para tirar uma foto por vez: cada uma já entra recortada.'; scS.semCam = true; scS.direto = true; scDesenhar();
  var c = scEl('scCam'); if (c) c.click();
}
function scLoteMontar(){
  var topo = scEl('scTopo'), corpo = scEl('scCorpo'), pe = scEl('scPe'); if (!topo) return;
  topo.innerHTML = scTopo('Escanear em lote', 'Uma foto por página; confira no final');
  corpo.innerHTML = '<div class="sc-cam"><video id="scVid" playsinline muted autoplay></video><div class="sc-dica" id="scDica">Abrindo a câmera…</div><div class="sc-flash" id="scFlash"></div></div><div class="sc-st sc-erro" id="scLoteMsg" role="alert"></div>';
  pe.innerHTML = '<div class="sc-lpe"><div class="sc-lmini" id="scLoteMini"></div><button type="button" class="sc-obt" id="scObt" data-sc="disparar" aria-label="Tirar a foto desta página"></button><button type="button" class="btn btn-primary" data-sc="loteok" id="scLoteOk">Concluir</button></div>';
  scLoteAtualiza();
}
function scLoteAtualiza(){
  var mini = scEl('scLoteMini'); if (!mini) return;
  var n = scS.pags.length, ult = n ? scS.pags[n - 1] : null, pend = scS.nFila || 0;
  mini.innerHTML = (ult && ult.thumb ? '<img alt="Última página" src="' + escapeHtml(ult.thumb) + '">' : '') + '<span id="scLoteN">' + n + (n === 1 ? ' página' : ' páginas') + (pend ? ' · +' + pend + ' a preparar' : '') + '</span>';
  var o = scEl('scObt'); if (o) o.disabled = !scS.stream || pend >= 4 || !!scS.capt;
  var m = scEl('scLoteMsg'); if (m) m.textContent = scS.msg || '';
  var ok = scEl('scLoteOk'); if (ok) ok.textContent = n || pend ? 'Concluir' : 'Voltar';
}
function scDisparar(){
  var v = scEl('scVid'); if (!v || !scS.stream || scS.capt || (scS.nFila || 0) >= 4) return;
  if (!v.videoWidth || v.readyState < 2){ scS.msg = 'A câmera parou. Abrindo de novo…'; scLoteAtualiza(); scCamParar(); scCamIniciar(); return; }
  scS.capt = true; scS.msg = ''; scLoteAtualiza();
  var fl = scEl('scFlash'); if (fl){ fl.classList.add('on'); setTimeout(function(){ var f2 = scEl('scFlash'); if (f2) f2.classList.remove('on'); }, 60); }
  var quadro = function(){
    var k = Math.min(1, SC_LADO / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return Promise.resolve(c);
  };
  var tr = scS.stream.getVideoTracks()[0], pr;
  if (window.ImageCapture && tr && /Android/i.test(navigator.userAgent || '')){   /* foto de resolução cheia, onde o navegador deixa; senão, o quadro do vídeo */
    try{ pr = new ImageCapture(tr).takePhoto().then(function(bl){ return scCarregar(bl); }).catch(quadro); }catch(e){ pr = quadro(); }
  } else pr = quadro();
  pr.then(function(c){ scS.capt = false; scLoteEnfileirar(c); }).catch(function(er){ scS.capt = false; scS.msg = (er && er.message) || 'Não consegui tirar a foto.'; scLoteAtualiza(); });
}
/* cada foto entra numa fila: recorte automático + filtro, uma de cada vez, sem travar o disparador */
function scLoteEnfileirar(c){
  var S = scS; scS.nFila = (scS.nFila || 0) + 1; scLoteAtualiza();
  scS.fila = (scS.fila || Promise.resolve()).then(function(){ return new Promise(function(r){ setTimeout(r, 30); }); }).then(function(){
    if (S !== scS || !scEl('scOv')) return null;
    return scPaginaDeCanvas(c).then(function(p){ return scFecharPagina(p).then(function(){ return p; }); });
  }).then(function(p){
    if (S === scS) scS.nFila = Math.max(0, (scS.nFila || 1) - 1);
    if (!p || S !== scS || !scEl('scOv')) return;
    scS.pags.push(p); if (scS.fase === 'lote') scLoteAtualiza(); else { if (!scS.nFila) scS.busy = ''; scDesenhar(); }
  }).catch(function(er){
    if (S !== scS) return; scS.nFila = Math.max(0, (scS.nFila || 1) - 1); scS.msg = (er && er.message) || 'Não consegui preparar uma das páginas.'; if (scEl('scOv')){ if (scS.fase === 'lote') scLoteAtualiza(); else scDesenhar(); }
  });
}
function scLoteSair(){
  scCamParar(); scS.camTok = (scS.camTok || 0) + 1; scS.fase = 'lista'; scS.i = -1;
  scS.busy = scS.nFila ? 'Endireitando as páginas…' : ''; scDesenhar();
}

/* ---------- ações ---------- */
function scAcao(b){
  var a = b.getAttribute('data-sc'), p = scAtual(), i = +b.getAttribute('data-i');
  if (a === 'fechar'){
    if (scS.fase === 'lote'){ scLoteSair(); return; }
    if (scS.fase !== 'lista'){ if (p && !p.bytes) scS.pags.splice(scS.i, 1); else if (p) scSoltar(p); scS.fase = 'lista'; scS.i = -1; scDesenhar(); return; }
    if (scS.pags.length && !window.confirm('Descartar as ' + scS.pags.length + ' página(s) escaneada(s)?')) return;
    scFechar(); return;
  }
  if (a === 'camera'){ scS.direto = false; var c = scEl('scCam'); if (c) c.click(); return; }
  if (a === 'camlote'){ scS.direto = true; var cl = scEl('scCam'); if (cl) cl.click(); return; }
  if (a === 'lote'){ scLoteAbrir(); return; }
  if (a === 'loteok'){ scLoteSair(); return; }
  if (a === 'disparar'){ scDisparar(); return; }
  if (a === 'filtrotodas'){ scFiltroTodas(b.getAttribute('data-v')); return; }
  if (a === 'galeria'){ scS.direto = false; var g = scEl('scGal'); if (g) g.click(); return; }
  if (a === 'abrir'){ var q = scS.pags[i]; if (!q || scS.busy) return; scGarantirOrig(q).then(function(){ if (!scEl('scOv')) return; scS.i = i; scS.fase = 'ajuste'; scDesenhar(); }).catch(function(er){ scS.msg = er.message; scDesenhar(); }); return; }
  if (a === 'remover'){ var r = scS.pags[i]; if (r){ try{ URL.revokeObjectURL(r.url); }catch(e){} scS.pags.splice(i, 1); } scDesenhar(); return; }
  if (a === 'girar' && p){ p.orig = scGirar(p.orig); p.ow = p.orig.width; p.oh = p.orig.height; try{ URL.revokeObjectURL(p.url); }catch(e){} p.cantos = scAuto(p.orig); p.incerto = false; scBlobDe(p.orig).then(function(bl){ p.blob = bl; p.url = URL.createObjectURL(bl); scDesenhar(); }); return; }
  if (a === 'inteira' && p){ p.cantos = [[0, 0], [p.ow, 0], [p.ow, p.oh], [0, p.oh]]; p.incerto = false; scPosCantos(); return; }
  if (a === 'auto' && p){ p.cantos = scAuto(p.orig); p.incerto = false; scPosCantos(); return; }
  if (a === 'recortar' && p){ scS.busy = ''; b.disabled = true; b.textContent = 'Recortando…'; setTimeout(function(){ p.base = scEndireitar(p.orig, p.cantos); p.out = scFiltrar(p.base, scS.filtro); scS.fase = 'resultado'; scDesenhar(); }, 30); return; }
  if (a === 'filtro' && p){ scS.filtro = b.getAttribute('data-v'); p.out = scFiltrar(p.base, scS.filtro); scDesenhar(); return; }
  if (a === 'refazer' && p){ scS.fase = 'ajuste'; scDesenhar(); return; }
  if (a === 'usar' && p){ b.disabled = true; b.textContent = 'Guardando a página…'; scFecharPagina(p).then(function(){ p.base = null; p.incerto = false; scS.fase = 'lista'; scS.i = -1; scDesenhar(); }).catch(function(er){ scS.msg = er.message; scS.fase = 'lista'; scDesenhar(); }); return; }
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
    if (t.id === 'scCam' || t.id === 'scGal'){ var fs = Array.prototype.slice.call(t.files || []); t.value = ''; var dr = !!scS.direto && t.id === 'scCam'; scS.direto = false; scEntrada(fs, dr); return; }
    if (t.id === 'scCat') scS.cat = t.value;
    if (t.id === 'scOcr') scS.ocr = !!t.checked;
  });
  window.addEventListener('popstate', function(){ if (scEl('scOv')){ scS.hist = false; scFechar(true); } });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && scEl('scOv')){ var x = scEl('scOv').querySelector('[data-sc="fechar"]'); if (x) scAcao(x); } });
})();
window.scAbrir = scAbrir;
window.__horusTeste = Object.assign(window.__horusTeste || {}, { scAbrir: scAbrir, scAuto: scAuto, scEndireitar: scEndireitar, scFiltrar: scFiltrar });
