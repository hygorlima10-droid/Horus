/* DANFSe: o PDF da NFS-e (documento auxiliar), montado a partir do XML da nota que o governo devolveu.
   Sem serviço externo: um escritor de PDF mínimo (fonte padrão Helvetica, A4) + o QR do portal nacional (consulta pela chave).
   Tudo que não vier no XML aparece como "-", como no modelo oficial. */
import qrcode from 'qrcode-generator';

/* ---------- leitura do XML ---------- */
const desesc = (s) => String(s == null ? '' : s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const bloco = (xml, nome) => { const m = new RegExp('<' + nome + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + nome + '>').exec(xml || ''); return m ? m[1] : ''; };
const tag = (xml, nome) => { const m = new RegExp('<' + nome + '(?:\\s[^>]*)?>([^<]*)</' + nome + '>').exec(xml || ''); return m ? desesc(m[1]).trim() : ''; };

export function lerNfse(xml) {
  const idm = /<infNFSe[^>]*\sId="(?:NFS)?([0-9A-Z]{50})"/.exec(xml);
  const dps = bloco(xml, 'DPS'), semDps = (xml || '').replace(/<DPS[\s\S]*<\/DPS>/, '');
  const emit = bloco(semDps, 'emit'), ender = bloco(emit, 'enderNac'), vNota = bloco(semDps, 'valores');
  const prest = bloco(dps, 'prest'), reg = bloco(prest, 'regTrib'), toma = bloco(dps, 'toma'), tEnd = bloco(toma, 'end'), tNac = bloco(tEnd, 'endNac');
  const serv = bloco(dps, 'serv'), cServ = bloco(serv, 'cServ'), vDps = bloco(dps, 'valores'), tribMun = bloco(vDps, 'tribMun');
  return {
    chave: idm ? idm[1] : '', numero: tag(semDps, 'nNFSe'), ambiente: tag(dps, 'tpAmb') || tag(semDps, 'ambGer'),
    competencia: tag(dps, 'dCompet'), emissao: tag(dps, 'dhEmi'), processamento: tag(semDps, 'dhProc'), nDps: tag(dps, 'nDPS'), serie: tag(dps, 'serie'),
    localEmissao: tag(semDps, 'xLocEmi'), localPrestacao: tag(semDps, 'xLocPrestacao'), localIncidencia: tag(semDps, 'xLocIncid'),
    emitente: { nome: tag(emit, 'xNome'), doc: tag(emit, 'CNPJ') || tag(emit, 'CPF'), im: tag(emit, 'IM'), fone: tag(emit, 'fone'), email: tag(emit, 'email'),
      logradouro: tag(ender, 'xLgr'), numero: tag(ender, 'nro'), compl: tag(ender, 'xCpl'), bairro: tag(ender, 'xBairro'), uf: tag(ender, 'UF'), cep: tag(ender, 'CEP'), simples: tag(reg, 'opSimpNac') },
    tomador: { nome: tag(toma, 'xNome'), doc: tag(toma, 'CNPJ') || tag(toma, 'CPF'), im: tag(toma, 'IM'), fone: tag(toma, 'fone'), email: tag(toma, 'email'),
      logradouro: tag(tEnd, 'xLgr'), numero: tag(tEnd, 'nro'), compl: tag(tEnd, 'xCpl'), bairro: tag(tEnd, 'xBairro'), cep: tag(tNac, 'CEP') },
    servico: { cTribNac: tag(cServ, 'cTribNac'), xTribNac: tag(semDps, 'xTribNac'), cTribMun: tag(cServ, 'cTribMun'), descricao: tag(cServ, 'xDescServ'), nbs: tag(cServ, 'cNBS') || tag(semDps, 'xNBS') },
    valores: { servico: tag(vDps, 'vServ'), base: tag(vNota, 'vBC'), aliquota: tag(vNota, 'pAliqAplic'), iss: tag(vNota, 'vISSQN'), retido: tag(vNota, 'vTotalRet'), liquido: tag(vNota, 'vLiq'),
      tribISSQN: tag(tribMun, 'tribISSQN'), tpRet: tag(tribMun, 'tpRetISSQN'), pTotSN: tag(vDps, 'pTotTribSN') },
    info: tag(dps, 'xInfComp') || tag(dps, 'infoCompl'),
  };
}

/* ---------- formatos ---------- */
const so = (s) => String(s || '').replace(/\D/g, '');
const fDoc = (d) => { d = so(d); return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (d || '-'); };
const fCep = (c) => { c = so(c); return c.length === 8 ? c.replace(/(\d{5})(\d{3})/, '$1-$2') : (c || '-'); };
const fFone = (f) => { f = so(f); return f.length === 11 ? f.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3') : f.length === 10 ? f.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3') : (f || '-'); };
const fMoeda = (v) => { if (v === '' || v == null || isNaN(Number(v))) return '-'; return 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
const fPct = (v) => (v === '' || v == null || isNaN(Number(v)) ? '-' : Number(v).toFixed(2).replace('.', ',') + '%');
const fData = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] + ':' + m[6] : '') : (s || '-'); };
const fChave = (c) => (c ? c.replace(/(\d{4})(?=\d)/g, '$1 ') : '-');
const ou = (s) => (s === '' || s == null ? '-' : s);
const SIMPLES = { 1: 'Não optante', 2: 'Optante - Microempreendedor Individual (MEI)', 3: 'Optante - Microempresa ou Empresa de Pequeno Porte (ME/EPP)' };
const TRIB = { 1: 'Operação tributável', 2: 'Imunidade', 3: 'Exportação de serviço', 4: 'Não incidência' };
const RET = { 1: 'Não retido', 2: 'Retido pelo tomador', 3: 'Retido pelo intermediário' };

/* ---------- escritor de PDF mínimo (A4, Helvetica) ---------- */
const LARG = { ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015, '[': 278, '\\': 278, ']': 278, '^': 469, '_': 556, '`': 333, '{': 334, '|': 260, '}': 334, '~': 584 };
'0123456789'.split('').forEach((c) => { LARG[c] = 556; });
const MAIUS = { A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611 };
const MINUS = { a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500 };
const SEM_ACENTO = (c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '');
function larg(txt, tam, negrito) {
  let w = 0;
  for (const ch of String(txt)) { const b = SEM_ACENTO(ch); w += LARG[b] || MAIUS[b] || MINUS[b] || 556; }
  return (w / 1000) * tam * (negrito ? 1.06 : 1);
}
const CP1252 = { '€': 0x80, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };
function hexWin(s) {
  let h = '';
  for (const ch of String(s)) { const c = ch.codePointAt(0); const b = c < 256 ? c : (CP1252[ch] || 63); h += b.toString(16).padStart(2, '0'); }
  return '<' + h + '>';
}
const n2 = (x) => (Math.round(x * 100) / 100).toString();

function quebrar(txt, tam, max, negrito) {
  const saida = [];
  for (const par of String(txt).split(/\r?\n/)) {
    let linha = '';
    for (const palavra of par.split(/\s+/).filter(Boolean)) {
      let p = palavra;
      while (larg(p, tam, negrito) > max && p.length > 1) {   // palavra maior que a caixa (chave, e-mail): parte em pedaços
        let k = p.length - 1; while (k > 1 && larg(p.slice(0, k), tam, negrito) > max) k--;
        if (linha) { saida.push(linha); linha = ''; }
        saida.push(p.slice(0, k)); p = p.slice(k);
      }
      const t = linha ? linha + ' ' + p : p;
      if (larg(t, tam, negrito) <= max) linha = t; else { if (linha) saida.push(linha); linha = p; }
    }
    saida.push(linha);
  }
  return saida.length ? saida : [''];
}

class Pagina {
  constructor() { this.ops = []; }
  texto(x, y, s, tam, negrito, cor) { this.ops.push((cor || '0 g') + ' BT /' + (negrito ? 'F2' : 'F1') + ' ' + tam + ' Tf ' + n2(x) + ' ' + n2(842 - y) + ' Td ' + hexWin(s) + ' Tj ET'); }
  caixa(x, y, w, h, preenche) { this.ops.push((preenche ? preenche + ' g ' : '') + '0.5 w 0.6 G ' + n2(x) + ' ' + n2(842 - y - h) + ' ' + n2(w) + ' ' + n2(h) + ' re ' + (preenche ? 'B' : 'S')); }
  quadrado(x, y, w, h) { this.ops.push('0 g ' + n2(x) + ' ' + n2(842 - y - h) + ' ' + n2(w) + ' ' + n2(h) + ' re f'); }
}

function montarPdf(paginas) {
  const objs = [];   // textos dos objetos (1-based)
  const add = (s) => { objs.push(s); return objs.length; };
  const raiz = add(''), pgs = add(''), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const p of paginas) {
    const corpo = p.ops.join('\n');
    const cont = add('<< /Length ' + corpo.length + ' >>\nstream\n' + corpo + '\nendstream');
    kids.push(add('<< /Type /Page /Parent ' + pgs + ' 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> >> /Contents ' + cont + ' 0 R >>'));
  }
  objs[raiz - 1] = '<< /Type /Catalog /Pages ' + pgs + ' 0 R >>';
  objs[pgs - 1] = '<< /Type /Pages /Kids [' + kids.map((k) => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>';
  let out = '%PDF-1.4\n'; const pos = [];
  objs.forEach((o, i) => { pos.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xref = out.length;
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + raiz + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;   // tudo ASCII (texto vai em hexadecimal)
  return bytes;
}

/* ---------- o desenho da página ---------- */
const MX = 28, LW = 595 - 2 * MX;
export function urlConsulta(chave) { return 'https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=' + chave; }

export function montarDanfse(c) {
  const paginas = [new Pagina()]; let pg = paginas[0], y = 28;
  const novaSeNecessario = (h) => { if (y + h > 842 - 36) { pg = new Pagina(); paginas.push(pg); y = 28; } };
  const TAM = 8.2, ROT = 6.4;
  /* cabeçalho */
  pg.caixa(MX, y, LW, 64);
  pg.texto(MX + 10, y + 22, 'DANFSe v1.0', 15, true);
  pg.texto(MX + 10, y + 38, 'Documento Auxiliar da Nota Fiscal de Serviço Eletrônica', 9, false);
  pg.texto(MX + 10, y + 52, 'NFS-e Nacional' + (c.ambiente === '2' ? '  -  AMBIENTE DE TESTE (sem valor fiscal)' : ''), 8, true);
  let qrOk = false;
  if (c.chave) {
    const q = qrcode(0, 'M'); q.addData(urlConsulta(c.chave)); q.make();
    const n = q.getModuleCount(), lado = 56, m = lado / n, qx = MX + LW - lado - 6, qy = y + 4;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) pg.quadrado(qx + k * m, qy + r * m, m + 0.15, m + 0.15);
    qrOk = true;
  }
  y += 64;
  const celula = (x, w, rot, val, alto, negrito) => {
    pg.caixa(x, y, w, alto);
    pg.texto(x + 4, y + 8.4, rot, ROT, false, '0.35 g');
    quebrar(val, TAM, w - 8, negrito).forEach((l, i) => pg.texto(x + 4, y + 18.6 + i * 9.6, l, TAM, !!negrito));
  };
  const linha = (cels) => {
    const soma = cels.reduce((s, k) => s + k.p, 0);
    const alto = Math.max(24, ...cels.map((k) => 12 + quebrar(k.v, TAM, (LW * k.p) / soma - 8, k.b).length * 9.6));
    novaSeNecessario(alto);
    let x = MX; cels.forEach((k) => { const w = (LW * k.p) / soma; celula(x, w, k.r, k.v, alto, k.b); x += w; });
    y += alto;
  };
  const secao = (t) => { novaSeNecessario(40); pg.caixa(MX, y, LW, 15, '0.90'); pg.texto(MX + 5, y + 10.6, t, 8, true); y += 15; };
  const C = (r, v, p, b) => ({ r, v: ou(v), p: p || 1, b });

  linha([C('Chave de acesso da NFS-e', fChave(c.chave), 3.2, true), C('Número da NFS-e', c.numero, 1, true)]);
  linha([C('Competência', fData(c.competencia), 1), C('Data e hora da emissão da NFS-e', fData(c.processamento), 1.3), C('Número / série da DPS', (c.nDps || '-') + ' / ' + (c.serie || '-'), 1), C('Data e hora da emissão da DPS', fData(c.emissao), 1.3)]);

  const e = c.emitente;
  secao('EMITENTE DA NFS-e');
  linha([C('Nome / Nome empresarial', e.nome, 2.2), C('CNPJ / CPF', fDoc(e.doc), 1.1), C('Inscrição Municipal', e.im, 0.9)]);
  linha([C('Endereço', [e.logradouro, e.numero, e.compl, e.bairro].filter(Boolean).join(', '), 2.4), C('Município', (c.localEmissao || '-') + (e.uf ? ' - ' + e.uf : ''), 1), C('CEP', fCep(e.cep), 0.8)]);
  linha([C('Telefone', fFone(e.fone), 1), C('E-mail', e.email, 1.6), C('Simples Nacional', SIMPLES[e.simples] || '-', 2)]);

  const t = c.tomador;
  secao('TOMADOR DO SERVIÇO');
  linha([C('Nome / Nome empresarial', t.nome, 2.2), C('CNPJ / CPF', fDoc(t.doc), 1.1), C('Inscrição Municipal', t.im, 0.9)]);
  linha([C('Endereço', [t.logradouro, t.numero, t.compl, t.bairro].filter(Boolean).join(', '), 2.4), C('CEP', fCep(t.cep), 0.8), C('Telefone', fFone(t.fone), 1)]);
  linha([C('E-mail', t.email, 1)]);

  const s = c.servico;
  secao('SERVIÇO PRESTADO');
  linha([C('Código de tributação nacional', [s.cTribNac, s.xTribNac].filter(Boolean).join(' - '), 2.4), C('Código de tributação municipal', s.cTribMun, 1.2), C('Local da prestação', c.localPrestacao, 1.2)]);
  linha([C('Descrição do serviço', s.descricao, 1)]);

  const v = c.valores;
  secao('TRIBUTAÇÃO MUNICIPAL (ISSQN)');
  linha([C('Tributação do ISSQN', TRIB[v.tribISSQN] || '-', 1.4), C('Município de incidência', c.localIncidencia || c.localPrestacao, 1.2), C('Retenção do ISSQN', RET[v.tpRet] || '-', 1.2)]);
  linha([C('Valor do serviço', fMoeda(v.servico), 1), C('Base de cálculo do ISSQN', fMoeda(v.base), 1), C('Alíquota aplicada', fPct(v.aliquota), 0.8), C('ISSQN apurado', fMoeda(v.iss), 1)]);
  secao('VALOR LÍQUIDO E TOTAIS');
  linha([C('Total de retenções', fMoeda(v.retido), 1), C('Valor líquido da NFS-e', fMoeda(v.liquido), 1, true), C('Alíquota aproximada do Simples Nacional', fPct(v.pTotSN), 1.4)]);
  if (c.info) { secao('INFORMAÇÕES COMPLEMENTARES'); linha([C('Informações', c.info, 1)]); }

  novaSeNecessario(40);
  y += 8;
  const aviso = qrOk
    ? 'A autenticidade desta NFS-e pode ser verificada pela leitura do código QR no canto superior ou pela consulta da chave de acesso no portal nacional da NFS-e (www.nfse.gov.br/consultapublica). Documento auxiliar emitido pelo Horus a partir do XML da nota; vale o XML.'
    : 'A autenticidade desta NFS-e pode ser verificada pela consulta da chave de acesso no portal nacional da NFS-e (www.nfse.gov.br/consultapublica). Documento auxiliar emitido pelo Horus a partir do XML da nota; vale o XML.';
  quebrar(aviso, 7, LW, false).forEach((l, i) => pg.texto(MX, y + 8 + i * 9, l, 7, false, '0.35 g'));
  return montarPdf(paginas);
}

export function danfsePdf(xml) { return montarDanfse(lerNfse(xml)); }
