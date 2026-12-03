/* PDF SIMPLES (sem biblioteca): páginas A4 com texto pesquisável (Helvetica e Helvetica-Negrito, codificação Windows-1252), linhas, retângulos e polilinhas.
   Serve ao demonstrativo da Atualização monetária (para juntar no processo) e a qualquer relatório em tabelas.  Coordenadas em pontos, a partir do CANTO SUPERIOR ESQUERDO.
   pdfCriar({ titulo, autor }) → { nova(), texto(x, y, s, op), linha(x1, y1, x2, y2, op), ret(x, y, w, h, op), polilinha(pts, op), largura(s, tam, negrito), bytes(), paginas() } */
var PDF_L = 595.28, PDF_A = 841.89;
var PDF_W_N = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
var PDF_W_B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
var PDF_CP = { 8211: 150, 8212: 151, 8220: 147, 8221: 148, 8216: 145, 8217: 146, 8226: 149, 8230: 133, 8364: 128, 8722: 45, 160: 32 };
function pdfCod(s){ var o = [], i, c; s = String(s == null ? '' : s); for (i = 0; i < s.length; i++){ c = s.charCodeAt(i); if (PDF_CP[c] != null) c = PDF_CP[c]; else if (c > 255) c = 63; o.push(c); } return o; }
function pdfLarg(s, tam, neg){ var t = neg ? PDF_W_B : PDF_W_N, cs = pdfCod(s), w = 0, i; for (i = 0; i < cs.length; i++){ var c = cs[i]; w += c >= 32 && c <= 126 ? t[c - 32] : (c === 186 ? 365 : (c === 170 ? 370 : (c === 167 || c === 150 || c === 151 ? (c === 167 ? 556 : 556) : 556))); } return w * tam / 1000; }
function pdfEsc(cs){ var o = '', i, c; for (i = 0; i < cs.length; i++){ c = cs[i]; if (c === 40 || c === 41 || c === 92) o += '\\' + String.fromCharCode(c); else if (c < 32) o += ' '; else o += String.fromCharCode(c); } return o; }
function pdfN(x){ return (Math.round(x * 100) / 100).toString(); }
function pdfCor(c){ c = c || [0, 0, 0]; return pdfN(c[0]) + ' ' + pdfN(c[1]) + ' ' + pdfN(c[2]); }
function pdfCriar(meta){
  meta = meta || {}; var pags = [], cur = null;
  function nova(){ cur = { ops: [] }; pags.push(cur); return pags.length; }
  function ir(n){ if (n >= 1 && n <= pags.length) cur = pags[n - 1]; }
  function y(v){ return pdfN(PDF_A - v); }
  function texto(x, yy, s, op){
    op = op || {}; if (!cur) nova(); var tam = op.tam || 9, neg = !!op.neg, w = pdfLarg(s, tam, neg), xx = op.alinha === 'd' ? x - w : (op.alinha === 'c' ? x - w / 2 : x);
    cur.ops.push('BT /' + (neg ? 'F2' : 'F1') + ' ' + pdfN(tam) + ' Tf ' + pdfCor(op.cor) + ' rg ' + pdfN(xx) + ' ' + y(yy) + ' Td (' + pdfEsc(pdfCod(s)) + ') Tj ET');
    return w;
  }
  function linha(x1, y1, x2, y2, op){ op = op || {}; if (!cur) nova(); cur.ops.push(pdfCor(op.cor) + ' RG ' + pdfN(op.larg || 0.5) + ' w ' + pdfN(x1) + ' ' + y(y1) + ' m ' + pdfN(x2) + ' ' + y(y2) + ' l S'); }
  function ret(x, yy, w, h, op){ op = op || {}; if (!cur) nova(); var o = ''; if (op.preenche) o += pdfCor(op.preenche) + ' rg '; if (op.borda) o += pdfCor(op.borda) + ' RG ' + pdfN(op.larg || 0.5) + ' w '; cur.ops.push(o + pdfN(x) + ' ' + y(yy + h) + ' ' + pdfN(w) + ' ' + pdfN(h) + ' re ' + (op.preenche && op.borda ? 'B' : (op.borda ? 'S' : 'f'))); }
  function polilinha(pts, op){ op = op || {}; if (!cur || pts.length < 2) return; var s = pdfCor(op.cor) + ' RG ' + pdfN(op.larg || 1) + ' w ' + (op.tracejado ? '[3 2] 0 d ' : '[] 0 d ') + pdfN(pts[0][0]) + ' ' + y(pts[0][1]) + ' m '; for (var i = 1; i < pts.length; i++) s += pdfN(pts[i][0]) + ' ' + y(pts[i][1]) + ' l '; cur.ops.push(s + 'S [] 0 d'); }
  function bytes(){
    var objs = [], n;
    var nPag = pags.length, primeiro = 5;   /* 1 catálogo, 2 páginas, 3 fonte normal, 4 fonte negrito, depois (página, conteúdo) de cada página */
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    var kids = []; for (n = 0; n < nPag; n++) kids.push((primeiro + 2 * n) + ' 0 R');
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + nPag + ' >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    for (n = 0; n < nPag; n++){
      var conteudo = pags[n].ops.join('\n');
      objs[primeiro + 2 * n] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PDF_L + ' ' + PDF_A + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (primeiro + 2 * n + 1) + ' 0 R >>';
      objs[primeiro + 2 * n + 1] = { fluxo: conteudo };
    }
    var info = primeiro + 2 * nPag; objs[info] = '<< /Title (' + pdfEsc(pdfCod(meta.titulo || 'Documento')) + ') /Author (' + pdfEsc(pdfCod(meta.autor || 'Horus')) + ') /Producer (Horus) >>';
    var partes = [], pos = 0, offs = [];
    var add = function(s){ partes.push(s); pos += s.length; };
    add('%PDF-1.4\n%âãÏÓ\n');
    for (n = 1; n < objs.length; n++){
      offs[n] = pos; var o = objs[n];
      if (o && o.fluxo != null) add(n + ' 0 obj\n<< /Length ' + o.fluxo.length + ' >>\nstream\n' + o.fluxo + '\nendstream\nendobj\n'); else add(n + ' 0 obj\n' + o + '\nendobj\n');
    }
    var xref = pos; add('xref\n0 ' + objs.length + '\n0000000000 65535 f \n');
    for (n = 1; n < objs.length; n++) add(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
    add('trailer\n<< /Size ' + objs.length + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var s = partes.join(''), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
    return u;
  }
  return { ir: ir, nova: nova, texto: texto, linha: linha, ret: ret, polilinha: polilinha, largura: pdfLarg, bytes: bytes, paginas: function(){ return pags.length; } };
}
