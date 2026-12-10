/* ============================================================
   Documentos do cliente e do processo (arquivos no R2) — D1 do estudo docs/ESTUDO-MINIMALISMO-E-DOCUMENTOS.md
   - Coleção RESERVADA `_documentos` (fora da API genérica; só estas rotas gravam), um registro por arquivo; `_cfg` guarda as categorias.
   - Arquivo no R2 em `doc/<cliente|processo|avulso>/<id>-<nome>`: chave IMUTÁVEL (nunca sobrescreve; trocar = enviar outro e apagar o antigo).
   - Lixeira de 30 dias: o registro fica com status "lixeira" e o arquivo continua no R2 até a limpeza diária (`limparDocumentos`).
   - Quem vê: proprietário tudo; estagiário tudo (todas as categorias), envia e edita, exclui só com a permissão "excluir";
     advogado só o que é dos seus clientes/processos (mesma regra `escopoDoAdvogado`) ou que ele mesmo enviou; familiar nada.
   - Segurança do arquivo: lista fechada de tipos, tipo conferido pelos primeiros bytes (nunca pelo que o navegador diz),
     nada de HTML/SVG/script; download sempre autenticado, com `nosniff` e, no PDF aberto no navegador, `sandbox`.
   Rotas (/api/documentos): GET ?cliente=&processo=&categoria=&lixeira=1 · POST (corpo = arquivo; dados em cabeçalhos x-*) ·
   GET /categorias · PUT /categorias (proprietário) · GET /<id> · GET /<id>/arquivo (Range) · PUT /<id> · DELETE /<id> (lixeira) ·
   POST /<id>/restaurar · DELETE /<id>?definitivo=1 (só proprietário, só o que está na lixeira).
   ============================================================ */
import { ehDono, normalizarUsuario, escopoDoAdvogado, podeVer, podeExcluir } from './politica.js';
import { somarOp, r2Bloqueado, avisarUso, MAX_ARQUIVO } from './peticoes.js';
import { registrar, autorDe, DIAS_LIXEIRA } from './auditoria.js';

export const COL = '_documentos', ID_CFG = '_cfg';
export const CATEGORIAS_PADRAO = [
  { id: 'procuracao', nome: 'Procuração' }, { id: 'contrato', nome: 'Contrato de honorários' }, { id: 'pessoais', nome: 'Documentos pessoais' },
  { id: 'provas', nome: 'Provas' }, { id: 'pecas', nome: 'Peças e decisões' }, { id: 'comprovantes', nome: 'Comprovantes' }, { id: 'outros', nome: 'Outros' },
];
const MAX_CATEGORIAS = 20, MAX_LISTA = 1000;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (status, code, message) => json({ error: { code, message } }, status);
const aleat = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const digitos = (v) => String(v || '').replace(/\D/g, '');
const NOME_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/* ---------- tipos aceitos (conferidos pelos primeiros bytes) ---------- */
const TIPOS = {   // tipo detectado → extensões permitidas, content-type de entrega, se o navegador pode abrir direto
  pdf: { exts: ['pdf'], mime: 'application/pdf', inline: true },
  jpeg: { exts: ['jpg', 'jpeg'], mime: 'image/jpeg', inline: true },
  png: { exts: ['png'], mime: 'image/png', inline: true },
  gif: { exts: ['gif'], mime: 'image/gif', inline: true },
  webp: { exts: ['webp'], mime: 'image/webp', inline: true },
  heic: { exts: ['heic', 'heif'], mime: 'image/heic', inline: false },
  docx: { exts: ['docx'], mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', inline: false },
  xlsx: { exts: ['xlsx'], mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', inline: false },
  doc: { exts: ['doc'], mime: 'application/msword', inline: false },
  xls: { exts: ['xls'], mime: 'application/vnd.ms-excel', inline: false },
  rtf: { exts: ['rtf'], mime: 'application/rtf', inline: false },
  txt: { exts: ['txt', 'csv'], mime: 'text/plain; charset=utf-8', inline: false },
};
const ascii = (u, ini, s) => { for (let i = 0; i < s.length; i++) if (u[ini + i] !== s.charCodeAt(i)) return false; return true; };
export function detectarTipo(bytes, ext) {
  const u = new Uint8Array(bytes.byteLength > 8192 ? bytes.slice(0, 8192) : bytes);
  if (ascii(u, 0, '%PDF')) return 'pdf';
  if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return 'jpeg';
  if (u[0] === 0x89 && ascii(u, 1, 'PNG\r\n')) return 'png';
  if (ascii(u, 0, 'GIF87a') || ascii(u, 0, 'GIF89a')) return 'gif';
  if (ascii(u, 0, 'RIFF') && ascii(u, 8, 'WEBP')) return 'webp';
  if (ascii(u, 4, 'ftyp') && ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'].some((b) => ascii(u, 8, b))) return 'heic';
  if (ascii(u, 0, 'PK\u0003\u0004')) return ext === 'docx' ? 'docx' : (ext === 'xlsx' ? 'xlsx' : null);   // arquivo zip só vale se for Word ou Excel
  if (u[0] === 0xd0 && u[1] === 0xcf && u[2] === 0x11 && u[3] === 0xe0) return ext === 'xls' ? 'xls' : (ext === 'doc' ? 'doc' : null);
  if (ascii(u, 0, '{\\rtf')) return 'rtf';
  if (!['txt', 'csv'].includes(ext) || !u.length || u.includes(0)) return null;
  try { new TextDecoder('utf-8', { fatal: true }).decode(u.subarray(0, Math.max(0, u.length - 3))); } catch (e) { return null; }
  const cabeca = new TextDecoder().decode(u.subarray(0, 64)).trimStart();
  return cabeca.startsWith('<') ? null : 'txt';   // HTML, SVG e XML não entram nem disfarçados de texto
}
const extDe = (nome) => { const m = /\.([A-Za-z0-9]{1,5})$/.exec(String(nome || '')); return m ? m[1].toLowerCase() : ''; };
const nomeLimpo = (v) => txt(String(v || '').split(/[\\/]/).pop(), 120);
const chaveSegura = (nome) => String(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._]+/, '').slice(-80) || 'arquivo';
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
const cab = (request, nome) => { const v = request.headers.get(nome); if (v == null) return ''; try { return decodeURIComponent(v); } catch (e) { return v; } };

/* ---------- banco ---------- */
async function lerDoc(env, id) { const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL, id).first(); return r ? JSON.parse(r.dados) : null; }
const gravarDoc = (env, d) => env.DB.prepare('INSERT INTO docs (colecao,id,dados,atualizado) VALUES (?,?,?,?) ON CONFLICT(colecao,id) DO UPDATE SET dados=excluded.dados, atualizado=excluded.atualizado').bind(COL, d.id, JSON.stringify(d), Date.now()).run();
async function todosDocs(env) { const { results } = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id != ?').bind(COL, ID_CFG).all(); return results.map((r) => JSON.parse(r.dados)); }
async function lerOutro(env, colecao, id) { const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(colecao, String(id)).first(); return r ? JSON.parse(r.dados) : null; }
export async function categoriasAtuais(env) {
  const r = await lerDoc(env, ID_CFG), l = r && Array.isArray(r.categorias) ? r.categorias.filter((c) => c && NOME_ID.test(String(c.id)) && c.nome) : [];
  return l.length ? l.map((c) => ({ id: String(c.id), nome: txt(c.nome, 40) })) : CATEGORIAS_PADRAO;
}

/* ---------- quem pode o quê ---------- */
const quem = (auth) => (auth && auth.usuario ? { id: auth.usuario.id || '', nome: auth.usuario.nome || 'Você', papel: normalizarUsuario(auth.usuario).papel } : { id: '', nome: 'Proprietário', papel: 'proprietario' });
const ehDe = (auth, d) => { const u = quem(auth); return !!u.id && !!d.enviadoPor && d.enviadoPor.id === u.id; };
/* o escritório conferido para esta pessoa: o do advogado (processos e clientes dele); os demais não precisam */
async function escopoDe(env, auth) { return quem(auth).papel === 'advogado' ? escopoDoAdvogado(env, auth) : null; }
/* o registro do cliente / da Inicial a que o arquivo se liga é visível para esta pessoa? (a regra de leitura é a mesma da coleção) */
async function ligacaoVisivel(env, auth, esc, { clienteId, casoId, processo }) {
  if (ehDono(auth) || quem(auth).papel === 'estagiario') return true;
  if (clienteId) { const c = await lerOutro(env, 'clientes', clienteId); if (c && podeVer('clientes', { id: clienteId, ...c }, auth, esc)) return true; }
  if (casoId) { const c = await lerOutro(env, 'casos', casoId); if (c && podeVer('casos', { id: casoId, ...c }, auth, esc)) return true; }
  if (processo && esc && esc.processos.has(processo)) return true;
  return false;
}
/* para GRAVAR um vínculo, a pessoa precisa enxergar CADA destino que informou (não basta um deles) */
async function ligacaoPermitida(env, auth, esc, { clienteId, casoId, processo }) {
  if (ehDono(auth) || quem(auth).papel === 'estagiario') return true;
  if (clienteId && !(await ligacaoVisivel(env, auth, esc, { clienteId }))) return false;
  if (casoId && !(await ligacaoVisivel(env, auth, esc, { casoId }))) return false;
  if (processo && !(await ligacaoVisivel(env, auth, esc, { processo }))) return false;
  return true;
}
const podeAbrir = async (env, auth, esc, d) => ehDono(auth) || quem(auth).papel === 'estagiario' || ehDe(auth, d) || ligacaoVisivel(env, auth, esc, d);
const podeApagar = (auth, d) => ehDono(auth) || podeExcluir(auth) || (quem(auth).papel === 'advogado' && ehDe(auth, d));

/* o que a tela recebe: nunca a chave do arquivo no R2 */
const vista = (d, auth, extra) => ({ id: d.id, nome: d.nome, categoria: d.categoria, clienteId: d.clienteId || '', processo: d.processo || '', casoId: d.casoId || '', minutaId: d.minutaId || '', tipo: d.tipo, mime: d.mime, tam: d.tam, sha256: d.sha256, enviadoPor: d.enviadoPor, em: d.em, descricao: d.descricao || '', dataDoDocumento: d.dataDoDocumento || '', assinado: !!d.assinado, status: d.status || 'ativo', excluidoEm: d.excluidoEm || '', excluidoPor: d.excluidoPor || null, podeExcluir: podeApagar(auth, d), ...(extra || {}) });
const aviso = (env, ev) => registrar(env, ev);
const rotuloCat = (cats, id) => (cats.find((c) => c.id === id) || { nome: id }).nome;

/* ---------- o que cada processo/cliente enxerga junto ---------- */
async function casosDoCliente(env, clienteId) {
  const { results } = await env.DB.prepare("SELECT dados FROM docs WHERE colecao IN ('casos','processos')").all(); const ns = new Set();   // o cliente se liga ao processo pela Inicial ou pelo cadastro do processo
  for (const r of results) { let c; try { c = JSON.parse(r.dados); } catch (e) { continue; } if (Array.isArray(c.clienteIds) && c.clienteIds.map(String).includes(String(clienteId))) { const n = digitos(c.numeroProcesso || c.numero); if (n.length >= 15) ns.add(n); } }
  return ns;
}
async function clientesDoProcesso(env, num) {
  const { results } = await env.DB.prepare("SELECT dados FROM docs WHERE colecao IN ('casos','processos')").all(); const ids = new Set();
  for (const r of results) { let c; try { c = JSON.parse(r.dados); } catch (e) { continue; } if (digitos(c.numeroProcesso || c.numero) === num && Array.isArray(c.clienteIds)) for (const i of c.clienteIds) ids.add(String(i)); }
  return ids;
}

export async function documentosRotas(request, env, partes, auth, deps) {
  const u = quem(auth);
  if (u.papel === 'familiar') return erro(403, 'forbidden', 'Este acesso não usa os documentos do escritório.');
  if (!env.ARQUIVOS) return erro(503, 'sem_r2', 'O armazenamento de arquivos (R2) ainda não está ligado.');
  const m = request.method, id = partes[1] || '', sub = partes[2] || '', url = new URL(request.url);

  /* ----- categorias ----- */
  if (id === 'categorias') {
    if (m === 'GET') return json({ categorias: await categoriasAtuais(env) });
    if (m === 'PUT') {
      if (!ehDono(auth)) return erro(403, 'forbidden', 'Só o proprietário muda as categorias.');
      const b = await request.json().catch(() => ({})), vistos = new Set(), lista = [];
      for (const c of Array.isArray(b.categorias) ? b.categorias.slice(0, MAX_CATEGORIAS) : []) {
        const nome = txt(c && c.nome, 40); if (!nome) continue;
        let cid = c.id && NOME_ID.test(String(c.id)) ? String(c.id) : chaveSegura(nome).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'cat-' + aleat().slice(0, 6);
        while (vistos.has(cid)) cid += '-' + aleat().slice(0, 3);
        vistos.add(cid); lista.push({ id: cid, nome });
      }
      if (!lista.length) return erro(400, 'invalid', 'Deixe ao menos uma categoria.');
      if (!lista.some((c) => c.id === 'outros')) lista.push({ id: 'outros', nome: 'Outros' });   // todo arquivo precisa de uma categoria de reserva
      await gravarDoc(env, { id: ID_CFG, categorias: lista }); return json({ categorias: lista });
    }
    return erro(405, 'method', 'Método não permitido.');
  }

  /* ----- lista e envio ----- */
  if (!id) {
    if (m === 'GET') {
      const cliente = url.searchParams.get('cliente') || '', proc = digitos(url.searchParams.get('processo')), cat = url.searchParams.get('categoria') || '', lixeira = url.searchParams.get('lixeira') === '1';
      if (lixeira && !(ehDono(auth) || podeExcluir(auth))) return erro(403, 'forbidden', 'Só quem pode excluir vê a lixeira dos documentos.');
      const esc = await escopoDe(env, auth), todos = await todosDocs(env);
      let doCliente = null;   // procuração do cliente aparece também no processo
      if (proc && !cliente) doCliente = await clientesDoProcesso(env, proc);
      const procsDoCliente = cliente ? await casosDoCliente(env, cliente) : null;
      const itens = [];
      for (const d of todos) {
        if ((d.status === 'lixeira') !== lixeira) continue;
        if (cat && d.categoria !== cat) continue;
        let extra = null;
        if (cliente) { if (d.clienteId === cliente) extra = {}; else if (d.processo && procsDoCliente.has(d.processo)) extra = { doProcesso: d.processo }; else continue; }
        else if (proc) { if (d.processo === proc) extra = {}; else if (d.categoria === 'procuracao' && d.clienteId && doCliente.has(String(d.clienteId))) extra = { doCliente: true }; else continue; }
        if (!(await podeAbrir(env, auth, esc, d))) continue;
        itens.push(vista(d, auth, extra));
        if (itens.length >= MAX_LISTA) break;
      }
      itens.sort((a, b) => String(b.em).localeCompare(String(a.em)));
      return json({ itens, categorias: await categoriasAtuais(env) });
    }
    if (m === 'POST') {
      const clienteId0 = txt(cab(request, 'x-cliente'), 64), casoId0 = txt(cab(request, 'x-caso'), 64), proc0 = digitos(cab(request, 'x-processo'));
      if (!clienteId0 && !casoId0 && proc0.length < 15) return erro(400, 'invalid', 'Diga a que cliente ou processo o arquivo pertence.');
      if (Number(request.headers.get('content-length') || 0) > MAX_ARQUIVO) return erro(413, 'quota_exceeded', 'O arquivo passa de 25 MB. Salve o PDF reduzido ou a foto em tamanho menor.');
      if (await r2Bloqueado(env)) return erro(507, 'limite_gratuito', 'O limite gratuito de armazenamento foi atingido. Peça ao proprietário para liberar espaço ou ampliar o plano.');
      const nome = nomeLimpo(cab(request, 'x-nome')), ext = extDe(nome);
      if (!nome || !ext) return erro(400, 'invalid', 'Dê um nome ao arquivo, com a extensão (por exemplo procuracao.pdf).');
      const bytes = await request.arrayBuffer();
      if (!bytes.byteLength) return erro(400, 'invalid', 'O arquivo veio vazio.');
      if (bytes.byteLength > MAX_ARQUIVO) return erro(413, 'quota_exceeded', 'O arquivo passa de 25 MB. Salve o PDF reduzido ou a foto em tamanho menor.');
      const tipo = detectarTipo(bytes, ext);
      if (!tipo || !TIPOS[tipo].exts.includes(ext)) return erro(415, 'tipo', 'Esse tipo de arquivo não é aceito. Envie PDF, foto (JPG, PNG, HEIC), Word, Excel ou texto.');
      /* o vínculo: cliente e/ou Inicial e/ou processo; o que a pessoa não pode ver, ela não pode ligar */
      let clienteId = clienteId0, casoId = casoId0, processo = proc0.length >= 15 ? proc0 : '';
      if (clienteId && !(await lerOutro(env, 'clientes', clienteId))) return erro(404, 'not_found', 'Cliente não encontrado.');
      if (casoId) {
        const c = await lerOutro(env, 'casos', casoId); if (!c) return erro(404, 'not_found', 'Inicial não encontrada.');
        if (!clienteId && Array.isArray(c.clienteIds) && c.clienteIds[0] != null) clienteId = String(c.clienteIds[0]);
        if (!processo) { const n = digitos(c.numeroProcesso || c.numero); if (n.length >= 15) processo = n; }
      }
      const esc = await escopoDe(env, auth);
      if (!(await ligacaoPermitida(env, auth, esc, { clienteId, casoId, processo }))) return erro(403, 'forbidden', 'Você não tem acesso a este cliente ou processo.');
      const cats = await categoriasAtuais(env), c0 = txt(cab(request, 'x-categoria'), 40);
      const categoria = cats.some((c) => c.id === c0) ? c0 : 'outros';
      const novoId = aleat(), dono = clienteId || (processo ? 'p' + processo : 'avulso');
      const r2 = `doc/${dono}/${novoId}-${chaveSegura(nome)}`;
      const sha = hex(await crypto.subtle.digest('SHA-256', bytes));
      await env.ARQUIVOS.put(r2, bytes, { httpMetadata: { contentType: TIPOS[tipo].mime } }); await somarOp(env, 'classeA');
      const dd = cab(request, 'x-data-doc');
      const d = { id: novoId, nome, categoria, clienteId, casoId, processo, minutaId: txt(cab(request, 'x-minuta'), 64), tipo, mime: TIPOS[tipo].mime, tam: bytes.byteLength, sha256: sha, r2, enviadoPor: { id: u.id, nome: u.nome }, em: new Date().toISOString(), descricao: txt(cab(request, 'x-descricao'), 300), dataDoDocumento: DATA_ISO.test(dd) ? dd : '', assinado: cab(request, 'x-assinado') === '1', status: 'ativo' };
      await gravarDoc(env, d);
      await aviso(env, { op: 'criou', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: nome + ' (' + rotuloCat(cats, categoria) + ')', proc: processo, ...autorDe(auth) });
      await avisarUso(env, deps);   // aviso ao proprietário se passou de 8 GB
      return json(vista(d, auth), 201);
    }
    return erro(405, 'method', 'Método não permitido.');
  }

  if (!NOME_ID.test(id)) return erro(400, 'invalid', 'Identificador inválido.');
  const d = await lerDoc(env, id), esc = await escopoDe(env, auth);
  if (!d || id === ID_CFG || !(await podeAbrir(env, auth, esc, d))) return erro(404, 'not_found', 'Documento não encontrado.');
  const cats = await categoriasAtuais(env);

  /* ----- o arquivo (abrir/baixar) ----- */
  if (sub === 'arquivo') {
    if (m !== 'GET') return erro(405, 'method', 'Método não permitido.');
    if (d.status === 'lixeira' && !(ehDono(auth) || podeExcluir(auth))) return erro(404, 'not_found', 'Documento não encontrado.');
    const t = TIPOS[d.tipo]; if (!t) return erro(404, 'not_found', 'Documento não encontrado.');
    const baixar = url.searchParams.get('baixar') === '1' || !t.inline;
    const cd = (baixar ? 'attachment' : 'inline') + "; filename=\"" + chaveSegura(d.nome) + "\"; filename*=UTF-8''" + encodeURIComponent(d.nome);
    const base = { 'content-type': d.mime, 'content-disposition': cd, 'x-content-type-options': 'nosniff', 'content-security-policy': 'sandbox', 'accept-ranges': 'bytes', 'cache-control': 'private, no-store' };
    const rg = request.headers.get('range'), mr = rg && /^bytes=(\d*)-(\d*)$/.exec(rg);
    const primeira = !mr || mr[1] === '' || Number(mr[1]) === 0;
    await somarOp(env, 'classeB');
    if (primeira) await aviso(env, { op: 'leitura', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: 'Abriu: ' + d.nome, proc: d.processo, ...autorDe(auth) });   // LGPD: quem abriu o documento do cliente
    if (mr && (mr[1] !== '' || mr[2] !== '')) {
      const total = d.tam, ini = mr[1] === '' ? Math.max(0, total - Number(mr[2])) : Number(mr[1]), fim = mr[1] === '' || mr[2] === '' ? total - 1 : Math.min(Number(mr[2]), total - 1);
      if (ini > fim || ini >= total) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
      const o = await env.ARQUIVOS.get(d.r2, { range: { offset: ini, length: fim - ini + 1 } }); if (!o) return erro(404, 'not_found', 'O arquivo não está mais guardado.');
      return new Response(o.body, { status: 206, headers: { ...base, 'content-range': `bytes ${ini}-${fim}/${total}`, 'content-length': String(fim - ini + 1) } });
    }
    const o = await env.ARQUIVOS.get(d.r2); if (!o) return erro(404, 'not_found', 'O arquivo não está mais guardado.');
    return new Response(o.body, { status: 200, headers: { ...base, 'content-length': String(d.tam) } });
  }

  /* ----- restaurar da lixeira ----- */
  if (sub === 'restaurar') {
    if (m !== 'POST') return erro(405, 'method', 'Método não permitido.');
    if (d.status !== 'lixeira') return erro(400, 'invalid', 'Este documento não está na lixeira.');
    if (!(ehDono(auth) || podeExcluir(auth))) return erro(403, 'forbidden', 'Você não tem permissão para restaurar documentos.');
    d.status = 'ativo'; delete d.excluidoEm; delete d.excluidoPor; await gravarDoc(env, d);
    await aviso(env, { op: 'restaurou', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: d.nome, proc: d.processo, ...autorDe(auth) });
    return json(vista(d, auth));
  }
  if (sub) return erro(404, 'not_found', 'Não encontrado.');

  if (m === 'GET') return json(vista(d, auth));

  if (m === 'PUT') {
    if (d.status === 'lixeira') return erro(400, 'invalid', 'Restaure o documento antes de mudar.');
    const b = await request.json().catch(() => ({})), antes = { nome: d.nome, categoria: d.categoria };
    if (b.nome !== undefined) {   // a extensão não muda (o tipo foi conferido no envio)
      const ext = extDe(d.nome); let n = nomeLimpo(b.nome); if (!n) return erro(400, 'invalid', 'O nome não pode ficar vazio.');
      if (extDe(n) !== ext) n = n.replace(/\.[A-Za-z0-9]{1,5}$/, '') + '.' + ext;
      d.nome = n;
    }
    if (b.categoria !== undefined) { if (!cats.some((c) => c.id === b.categoria)) return erro(400, 'invalid', 'Categoria inválida.'); d.categoria = b.categoria; }
    if (b.descricao !== undefined) d.descricao = txt(b.descricao, 300);
    if (b.dataDoDocumento !== undefined) d.dataDoDocumento = DATA_ISO.test(b.dataDoDocumento) ? b.dataDoDocumento : '';
    if (b.assinado !== undefined) d.assinado = b.assinado === true;
    if (b.minutaId !== undefined) d.minutaId = txt(b.minutaId, 64);
    if (b.clienteId !== undefined || b.processo !== undefined || b.casoId !== undefined) {   // mudar o vínculo: a pessoa precisa enxergar o destino
      const clienteId = b.clienteId !== undefined ? txt(b.clienteId, 64) : d.clienteId, casoId = b.casoId !== undefined ? txt(b.casoId, 64) : d.casoId;
      const processo = b.processo !== undefined ? (digitos(b.processo).length >= 15 ? digitos(b.processo) : '') : d.processo;
      if (!clienteId && !casoId && !processo) return erro(400, 'invalid', 'O arquivo precisa ficar ligado a um cliente ou processo.');
      if (clienteId && !(await lerOutro(env, 'clientes', clienteId))) return erro(404, 'not_found', 'Cliente não encontrado.');
      if (casoId && !(await lerOutro(env, 'casos', casoId))) return erro(404, 'not_found', 'Inicial não encontrada.');
      if (!(await ligacaoPermitida(env, auth, esc, { clienteId, casoId, processo }))) return erro(403, 'forbidden', 'Você não tem acesso a este cliente ou processo.');
      d.clienteId = clienteId; d.casoId = casoId; d.processo = processo;   // o arquivo no R2 não muda de lugar (a chave é imutável)
    }
    await gravarDoc(env, d);
    const mud = []; if (antes.nome !== d.nome) mud.push({ c: 'nome', a: antes.nome, d: d.nome }); if (antes.categoria !== d.categoria) mud.push({ c: 'categoria', a: rotuloCat(cats, antes.categoria), d: rotuloCat(cats, d.categoria) });
    await aviso(env, { op: 'alterou', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: d.nome, proc: d.processo, ...(mud.length ? { mud } : {}), ...autorDe(auth) });
    return json(vista(d, auth));
  }

  if (m === 'DELETE') {
    if (url.searchParams.get('definitivo') === '1') {
      if (!ehDono(auth)) return erro(403, 'forbidden', 'Só o proprietário apaga de vez.');
      if (d.status !== 'lixeira') return erro(400, 'invalid', 'Mande o documento para a lixeira antes de apagar de vez.');
      await apagarDeVez(env, d);
      await aviso(env, { op: 'excluiu', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: d.nome + ' (apagado de vez)', proc: d.processo, ...autorDe(auth) });
      return json({ ok: true });
    }
    if (d.status === 'lixeira') return json({ ok: true });
    if (!podeApagar(auth, d)) return erro(403, 'forbidden', 'Você não tem permissão para excluir documentos. Peça ao proprietário.');
    d.status = 'lixeira'; d.excluidoEm = new Date().toISOString(); d.excluidoPor = { id: u.id, nome: u.nome }; await gravarDoc(env, d);
    await aviso(env, { op: 'excluiu', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: d.nome + ' (lixeira, ' + DIAS_LIXEIRA + ' dias)', proc: d.processo, ...autorDe(auth) });
    return json({ ok: true, lixeira: true });
  }
  return erro(405, 'method', 'Método não permitido.');
}

async function apagarDeVez(env, d) {
  if (d.r2) { await env.ARQUIVOS.delete(d.r2); await somarOp(env, 'classeA'); }
  await env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(COL, d.id).run();
}
/* limpeza diária: o que ficou mais de 30 dias na lixeira é apagado de vez (arquivo e registro) */
export async function limparDocumentos(env) {
  if (!env.ARQUIVOS) return 0;
  const limite = Date.now() - DIAS_LIXEIRA * 864e5; let n = 0;
  for (const d of await todosDocs(env)) if (d.status === 'lixeira' && d.excluidoEm && Date.parse(d.excluidoEm) < limite) { await apagarDeVez(env, d); n++; }
  return n;
}
