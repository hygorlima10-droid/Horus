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
   POST /<id>/restaurar · POST /grande (+ PUT /grande/<id>/<n>, POST /grande/<id>/concluir, DELETE /grande/<id>: vídeo/áudio até 500 MB em partes) · DELETE /<id>?definitivo=1 (só proprietário, só o que está na lixeira) · GET /copia e POST /copia/agora (proprietário: cópia no 2º bucket).
   ============================================================ */
import { ehDono, normalizarUsuario, escopoDoAdvogado, podeVer, podeExcluir, tem } from './politica.js';
import { somarOp, r2Bloqueado, avisarUso, MAX_ARQUIVO } from './peticoes.js';
import { registrar, autorDe, DIAS_LIXEIRA } from './auditoria.js';

export const COL = '_documentos', ID_CFG = '_cfg';
export const CATEGORIAS_PADRAO = [
  { id: 'procuracao', nome: 'Procuração' }, { id: 'contrato', nome: 'Contrato de honorários' }, { id: 'pessoais', nome: 'Documentos pessoais' },
  { id: 'provas', nome: 'Provas' }, { id: 'pecas', nome: 'Peças e decisões' }, { id: 'comprovantes', nome: 'Comprovantes' }, { id: 'notas', nome: 'Notas fiscais' }, { id: 'outros', nome: 'Outros' },
];
const MAX_CATEGORIAS = 20, MAX_LISTA = 1000;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (status, code, message) => json({ error: { code, message } }, status);
const aleat = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const digitos = (v) => String(v || '').replace(/\D/g, '');
const NOME_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
/* texto lido do documento (OCR do escaneador): guardado sem acento e em minúsculas (só serve para buscar), até 20 mil letras */
const MAX_TEXTO = 20000;
const normTexto = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO);
async function idsComTexto(env, q) {   // ids dos documentos cujo texto lido tem TODAS as palavras da busca
  const termos = normTexto(q).split(' ').filter((t) => t.length >= 2).slice(0, 6); if (!termos.length) return new Set();
  const { results } = await env.DB.prepare('SELECT id FROM docs WHERE colecao = ? AND id != ? AND ' + termos.map(() => "instr(json_extract(dados, '$.texto'), ?) > 0").join(' AND ')).bind(COL, ID_CFG, ...termos).all();
  return new Set(results.map((r) => r.id));
}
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
  /* D7: vídeo e áudio de prova (o navegador toca direto; arquivos grandes entram em partes, ver `grande`) */
  mp4: { exts: ['mp4', 'm4v'], mime: 'video/mp4', inline: true, midia: true },
  mov: { exts: ['mov'], mime: 'video/quicktime', inline: true, midia: true },
  '3gp': { exts: ['3gp'], mime: 'video/3gpp', inline: true, midia: true },
  webm: { exts: ['webm'], mime: 'video/webm', inline: true, midia: true },
  mp3: { exts: ['mp3'], mime: 'audio/mpeg', inline: true, midia: true },
  m4a: { exts: ['m4a'], mime: 'audio/mp4', inline: true, midia: true },
  wav: { exts: ['wav'], mime: 'audio/wav', inline: true, midia: true },
  ogg: { exts: ['ogg', 'oga', 'opus'], mime: 'audio/ogg', inline: true, midia: true },   // WhatsApp grava .opus dentro de Ogg
};
export const MAX_DOC = 100 * 1024 * 1024, MAX_GRANDE = 500 * 1024 * 1024, PARTE_GRANDE = 8 * 1024 * 1024;   // qualquer documento: até 100 MB; vídeo/áudio: até 500 MB. Acima de 25 MB tudo vai em partes de 8 MB (o R2 exige ao menos 5 MB por parte, menos na última)
const ascii = (u, ini, s) => { for (let i = 0; i < s.length; i++) if (u[ini + i] !== s.charCodeAt(i)) return false; return true; };
export function detectarTipo(bytes, ext) {
  const u = new Uint8Array(bytes.byteLength > 8192 ? bytes.slice(0, 8192) : bytes);
  if (ascii(u, 0, '%PDF')) return 'pdf';
  if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return 'jpeg';
  if (u[0] === 0x89 && ascii(u, 1, 'PNG\r\n')) return 'png';
  if (ascii(u, 0, 'GIF87a') || ascii(u, 0, 'GIF89a')) return 'gif';
  if (ascii(u, 0, 'RIFF') && ascii(u, 8, 'WEBP')) return 'webp';
  if (ascii(u, 4, 'ftyp') && ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'].some((b) => ascii(u, 8, b))) return 'heic';
  if (ascii(u, 4, 'ftyp')) {   // contêiner MP4/QuickTime: a extensão decide entre vídeo e áudio, o conteúdo confirma
    if (ascii(u, 8, 'qt  ')) return ext === 'mov' ? 'mov' : null;
    if (ascii(u, 8, '3gp') || ascii(u, 8, '3g2')) return ext === '3gp' ? '3gp' : (ext === 'mp4' ? 'mp4' : null);
    if (ascii(u, 8, 'M4A ') || ascii(u, 8, 'M4B ')) return ext === 'm4a' ? 'm4a' : (ext === 'mp4' ? 'mp4' : null);
    return ['mp4', 'm4v'].includes(ext) ? 'mp4' : (ext === 'm4a' ? 'm4a' : (ext === 'mov' ? 'mov' : null));
  }
  if (u[0] === 0x1a && u[1] === 0x45 && u[2] === 0xdf && u[3] === 0xa3) return ext === 'webm' ? 'webm' : null;
  if (ascii(u, 0, 'OggS')) return ['ogg', 'oga', 'opus'].includes(ext) ? 'ogg' : null;
  if (ascii(u, 0, 'RIFF') && ascii(u, 8, 'WAVE')) return ext === 'wav' ? 'wav' : null;
  if (ext === 'mp3' && (ascii(u, 0, 'ID3') || (u[0] === 0xff && (u[1] & 0xe0) === 0xe0))) return 'mp3';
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
async function todosDocs(env) { const { results } = await env.DB.prepare("SELECT json_remove(dados, '$.texto') AS dados FROM docs WHERE colecao = ? AND id != ?").bind(COL, ID_CFG).all(); return results.map((r) => JSON.parse(r.dados)); }
async function lerOutro(env, colecao, id) { const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(colecao, String(id)).first(); return r ? JSON.parse(r.dados) : null; }
export async function categoriasAtuais(env) {
  const r = await lerDoc(env, ID_CFG), l = r && Array.isArray(r.categorias) ? r.categorias.filter((c) => c && NOME_ID.test(String(c.id)) && c.nome) : [];
  return l.length ? l.map((c) => ({ id: String(c.id), nome: txt(c.nome, 40) })) : CATEGORIAS_PADRAO;
}

/* ---------- quem pode o quê ---------- */
const quem = (auth) => (auth && auth.usuario ? { id: auth.usuario.id || '', nome: auth.usuario.nome || 'Você', papel: normalizarUsuario(auth.usuario).papel, todo: tem(normalizarUsuario(auth.usuario), 'escopo.escritorio'), envia: tem(normalizarUsuario(auth.usuario), 'documentos.enviar') } : { id: '', nome: 'Proprietário', papel: 'proprietario', todo: true, envia: true });   // todo = a pessoa enxerga o escritório inteiro (então vê os documentos de todos os clientes e processos)
const ehDe = (auth, d) => { const u = quem(auth); return !!u.id && !!d.enviadoPor && d.enviadoPor.id === u.id; };
/* o escritório conferido para esta pessoa: o do advogado (processos e clientes dele); os demais não precisam */
async function escopoDe(env, auth) { return quem(auth).papel === 'advogado' ? escopoDoAdvogado(env, auth) : null; }
/* o registro do cliente / da Inicial a que o arquivo se liga é visível para esta pessoa? (a regra de leitura é a mesma da coleção) */
async function ligacaoVisivel(env, auth, esc, { clienteId, casoId, processo }) {
  if (ehDono(auth) || quem(auth).todo) return true;
  if (clienteId) { const c = await lerOutro(env, 'clientes', clienteId); if (c && podeVer('clientes', { id: clienteId, ...c }, auth, esc)) return true; }
  if (casoId) { const c = await lerOutro(env, 'casos', casoId); if (c && podeVer('casos', { id: casoId, ...c }, auth, esc)) return true; }
  if (processo && esc && esc.processos.has(processo)) return true;
  return false;
}
/* para GRAVAR um vínculo, a pessoa precisa enxergar CADA destino que informou (não basta um deles) */
async function ligacaoPermitida(env, auth, esc, { clienteId, casoId, processo }) {
  if (ehDono(auth) || quem(auth).todo) return true;
  if (clienteId && !(await ligacaoVisivel(env, auth, esc, { clienteId }))) return false;
  if (casoId && !(await ligacaoVisivel(env, auth, esc, { casoId }))) return false;
  if (processo && !(await ligacaoVisivel(env, auth, esc, { processo }))) return false;
  return true;
}
const podeAbrir = async (env, auth, esc, d) => ehDono(auth) || quem(auth).todo || ehDe(auth, d) || ligacaoVisivel(env, auth, esc, d);
const podeApagar = (auth, d) => ehDono(auth) || podeExcluir(auth) || (quem(auth).papel === 'advogado' && ehDe(auth, d));

/* o que a tela recebe: nunca a chave do arquivo no R2 */
const vista = (d, auth, extra) => ({ id: d.id, nome: d.nome, categoria: d.categoria, clienteId: d.clienteId || '', processo: d.processo || '', casoId: d.casoId || '', minutaId: d.minutaId || '', ref: d.ref || '', tipo: d.tipo, mime: d.mime, tam: d.tam, sha256: d.sha256, enviadoPor: d.enviadoPor, em: d.em, descricao: d.descricao || '', dataDoDocumento: d.dataDoDocumento || '', assinado: !!d.assinado, temTexto: !!d.temTexto, status: d.status || 'ativo', excluidoEm: d.excluidoEm || '', excluidoPor: d.excluidoPor || null, podeExcluir: podeApagar(auth, d), ...(extra || {}) });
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

  /* ----- cópia em 2º bucket (só o proprietário) ----- */
  if (id === 'copia') {
    if (!ehDono(auth)) return erro(403, 'forbidden', 'Só o proprietário vê a cópia dos documentos.');
    if (m === 'GET' && !sub) return json(await estadoCopia(env));
    if (m === 'POST' && sub === 'agora') { const r = await copiarDocumentos(env); return json({ ...(await estadoCopia(env)), copiadosAgora: r.copiados, falhas: r.falhas }); }
    return erro(405, 'method', 'Método não permitido.');
  }
  /* ----- D7: envio em partes (vídeo/áudio de prova até 500 MB) -----
     POST /grande {nome, tam, categoria, cliente|caso|processo, minuta?} → { id, parte }  ·  PUT /grande/<id>/<n> (corpo = a parte, de 8 MB) ·
     POST /grande/<id>/concluir  ·  DELETE /grande/<id> (cancela). O tipo é conferido pelos bytes da 1ª parte; sem `r2` no registro até concluir. */
  if (id === 'grande') return grande(request, env, partes, auth, deps, u);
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
      const q = url.searchParams.get('q') || '', porTexto = q ? await idsComTexto(env, q) : null;   // busca pelo conteúdo lido (só traz quem tem o texto)
      let doCliente = null;   // procuração do cliente aparece também no processo
      if (proc && !cliente) doCliente = await clientesDoProcesso(env, proc);
      const procsDoCliente = cliente ? await casosDoCliente(env, cliente) : null;
      const itens = [];
      for (const d of todos) {
        if (d.status === 'enviando' || (d.status === 'lixeira') !== lixeira) continue;
        if (cat && d.categoria !== cat) continue;
        if (porTexto && !porTexto.has(d.id)) continue;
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
      if (!u.envia) return erro(403, 'forbidden', 'Você não tem a permissão de enviar arquivos.');
      const clienteId0 = txt(cab(request, 'x-cliente'), 64), casoId0 = txt(cab(request, 'x-caso'), 64), proc0 = digitos(cab(request, 'x-processo'));
      if (!clienteId0 && !casoId0 && proc0.length < 15) return erro(400, 'invalid', 'Diga a que cliente ou processo o arquivo pertence.');
      if (Number(request.headers.get('content-length') || 0) > MAX_ARQUIVO) return erro(413, 'quota_exceeded', 'O arquivo passa de 25 MB: envie pelo envio em partes (o aplicativo faz isso sozinho até 100 MB).');
      if (await r2Bloqueado(env)) return erro(507, 'limite_gratuito', 'O limite gratuito de armazenamento foi atingido. Peça ao proprietário para liberar espaço ou ampliar o plano.');
      const nome = nomeLimpo(cab(request, 'x-nome')), ext = extDe(nome);
      if (!nome || !ext) return erro(400, 'invalid', 'Dê um nome ao arquivo, com a extensão (por exemplo procuracao.pdf).');
      const bytes = await request.arrayBuffer();
      if (!bytes.byteLength) return erro(400, 'invalid', 'O arquivo veio vazio.');
      if (bytes.byteLength > MAX_ARQUIVO) return erro(413, 'quota_exceeded', 'O arquivo passa de 25 MB: envie pelo envio em partes (o aplicativo faz isso sozinho até 100 MB).');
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
      const d = { id: novoId, nome, categoria, clienteId, casoId, processo, minutaId: txt(cab(request, 'x-minuta'), 64), ref: txt(cab(request, 'x-ref'), 80), tipo, mime: TIPOS[tipo].mime, tam: bytes.byteLength, sha256: sha, r2, enviadoPor: { id: u.id, nome: u.nome }, em: new Date().toISOString(), descricao: txt(cab(request, 'x-descricao'), 300), dataDoDocumento: DATA_ISO.test(dd) ? dd : '', assinado: cab(request, 'x-assinado') === '1', status: 'ativo' };
      await gravarDoc(env, d);
      await aviso(env, { op: 'criou', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: nome + ' (' + rotuloCat(cats, categoria) + ')', proc: processo, ...autorDe(auth) });
      await avisarUso(env, deps);   // aviso ao proprietário se passou de 8 GB
      return json(vista(d, auth), 201);
    }
    return erro(405, 'method', 'Método não permitido.');
  }

  if (!NOME_ID.test(id)) return erro(400, 'invalid', 'Identificador inválido.');
  const d = await lerDoc(env, id), esc = await escopoDe(env, auth);
  if (!d || id === ID_CFG || d.status === 'enviando' || !(await podeAbrir(env, auth, esc, d))) return erro(404, 'not_found', 'Documento não encontrado.');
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
    if (b.texto !== undefined) { const t = normTexto(b.texto); if (t) { d.texto = t; d.temTexto = true; } else { delete d.texto; d.temTexto = false; } }   // texto lido pelo escaneador (OCR): só para buscar
    if (b.ref !== undefined) d.ref = txt(b.ref, 80);   // D7: ligado a uma publicação (pub:<id>) ou a um passo do processo (passo:<id>)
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

async function grande(request, env, partes, auth, deps, u) {
  const m = request.method, gid = partes[2] || '', sub = partes[3] || '';
  if (!gid && m === 'POST') {
    if (!u.envia) return erro(403, 'forbidden', 'Você não tem a permissão de enviar arquivos.');
    const b = await request.json().catch(() => ({})), clienteId0 = txt(b.cliente, 64), casoId0 = txt(b.caso, 64), proc0 = digitos(b.processo);
    if (!clienteId0 && !casoId0 && proc0.length < 15) return erro(400, 'invalid', 'Diga a que cliente ou processo o arquivo pertence.');
    const nome = nomeLimpo(b.nome), ext = extDe(nome), tam = Math.floor(Number(b.tam) || 0);
    if (!nome || !ext) return erro(400, 'invalid', 'Dê um nome ao arquivo, com a extensão (por exemplo audiencia.mp4).');
    const tipoExt = Object.values(TIPOS).find((t) => t.exts.includes(ext));
    if (!tipoExt) return erro(415, 'tipo', 'Esse tipo de arquivo não é aceito. Envie PDF, foto (JPG, PNG, HEIC), Word, Excel, texto, vídeo ou áudio.');
    if (tam <= 0) return erro(400, 'invalid', 'Tamanho do arquivo inválido.');
    const teto = tipoExt.midia ? MAX_GRANDE : MAX_DOC;
    if (tam > teto) return erro(413, 'quota_exceeded', tipoExt.midia ? 'O arquivo passa de 500 MB. Corte ou comprima o vídeo antes de enviar.' : 'O arquivo passa de 100 MB. Divida o PDF em partes ou reduza o tamanho.');
    if (await r2Bloqueado(env)) return erro(507, 'limite_gratuito', 'O limite gratuito de armazenamento foi atingido. Peça ao proprietário para liberar espaço ou ampliar o plano.');
    let clienteId = clienteId0, casoId = casoId0, processo = proc0.length >= 15 ? proc0 : '';
    if (clienteId && !(await lerOutro(env, 'clientes', clienteId))) return erro(404, 'not_found', 'Cliente não encontrado.');
    if (casoId) {
      const c = await lerOutro(env, 'casos', casoId); if (!c) return erro(404, 'not_found', 'Inicial não encontrada.');
      if (!clienteId && Array.isArray(c.clienteIds) && c.clienteIds[0] != null) clienteId = String(c.clienteIds[0]);
      if (!processo) { const n = digitos(c.numeroProcesso || c.numero); if (n.length >= 15) processo = n; }
    }
    const esc = await escopoDe(env, auth);
    if (!(await ligacaoPermitida(env, auth, esc, { clienteId, casoId, processo }))) return erro(403, 'forbidden', 'Você não tem acesso a este cliente ou processo.');
    const cats = await categoriasAtuais(env), c0 = txt(b.categoria, 40), categoria = cats.some((c) => c.id === c0) ? c0 : 'outros';
    const novoId = aleat(), dono = clienteId || (processo ? 'p' + processo : 'avulso'), chave = `doc/${dono}/${novoId}-${chaveSegura(nome)}`;
    const mp = await env.ARQUIVOS.createMultipartUpload(chave); await somarOp(env, 'classeA');
    const d = { id: novoId, nome, categoria, clienteId, casoId, processo, minutaId: txt(b.minuta, 64), ref: txt(b.ref, 80), assinado: b.assinado === true, status: 'enviando', tamAlvo: tam, tam: 0, chave, uploadId: mp.uploadId, partes: [], enviadoPor: { id: u.id, nome: u.nome }, em: new Date().toISOString(), descricao: txt(b.descricao, 300) };
    await gravarDoc(env, d);
    return json({ id: novoId, parte: PARTE_GRANDE, partes: Math.ceil(tam / PARTE_GRANDE) }, 201);
  }
  if (!NOME_ID.test(gid)) return erro(400, 'invalid', 'Identificador inválido.');
  const d = await lerDoc(env, gid);
  if (!d || d.status !== 'enviando' || !d.enviadoPor || d.enviadoPor.id !== u.id) return erro(404, 'not_found', 'Envio não encontrado (ele pode ter expirado). Comece o envio de novo.');
  const mp = () => env.ARQUIVOS.resumeMultipartUpload(d.chave, d.uploadId);
  if (m === 'DELETE' && !sub) { try { await mp().abort(); } catch (e) { /* já encerrado */ } await env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(COL, d.id).run(); return json({ ok: true }); }
  if (m === 'PUT' && /^\d{1,5}$/.test(sub)) {
    const n = Number(sub); if (n < 1 || n > Math.ceil(d.tamAlvo / PARTE_GRANDE)) return erro(400, 'invalid', 'Número de parte inválido.');
    const cl = Number(request.headers.get('content-length') || 0); if (cl > PARTE_GRANDE + 1024) return erro(413, 'quota_exceeded', 'Parte grande demais.');
    const bytes = await request.arrayBuffer(); if (!bytes.byteLength || bytes.byteLength > PARTE_GRANDE + 1024) return erro(400, 'invalid', 'Parte vazia ou grande demais.');
    const esperado = n < Math.ceil(d.tamAlvo / PARTE_GRANDE) ? PARTE_GRANDE : d.tamAlvo - PARTE_GRANDE * (n - 1);
    if (bytes.byteLength !== esperado) return erro(400, 'invalid', 'A parte ' + n + ' veio com ' + bytes.byteLength + ' bytes; esperava ' + esperado + '.');
    if (n === 1) {   // o tipo vem dos primeiros bytes, nunca do que o navegador diz
      const tipo = detectarTipo(bytes, extDe(d.nome));
      if (!tipo || !TIPOS[tipo].exts.includes(extDe(d.nome))) { try { await mp().abort(); } catch (e) { /* ok */ } await env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(COL, d.id).run(); return erro(415, 'tipo', 'O conteúdo não parece ser do tipo do arquivo (' + extDe(d.nome) + ').'); }
      d.tipo = tipo; d.mime = TIPOS[tipo].mime;
    }
    const r = await mp().uploadPart(n, bytes); await somarOp(env, 'classeA');
    d.partes = (d.partes || []).filter((x) => x.n !== n).concat([{ n, etag: r.etag, tam: bytes.byteLength }]); await gravarDoc(env, d);
    return json({ ok: true, n, enviado: d.partes.reduce((t, x) => t + x.tam, 0) });
  }
  if (m === 'POST' && sub === 'concluir') {
    const total = Math.ceil(d.tamAlvo / PARTE_GRANDE), ps = (d.partes || []).slice().sort((a, b) => a.n - b.n);
    if (ps.length !== total || ps.some((x, i) => x.n !== i + 1) || !d.tipo) return erro(400, 'invalid', 'Faltam partes do arquivo (' + ps.length + ' de ' + total + '). Tente enviar de novo.');
    const o = await mp().complete(ps.map((x) => ({ partNumber: x.n, etag: x.etag }))); await somarOp(env, 'classeA');
    d.r2 = d.chave; d.tam = o.size != null ? o.size : d.tamAlvo; d.status = 'ativo'; d.sha256 = '';
    delete d.chave; delete d.uploadId; delete d.partes; delete d.tamAlvo; d.em = new Date().toISOString();
    await gravarDoc(env, d);
    const cats = await categoriasAtuais(env);
    await aviso(env, { op: 'criou', colecao: 'documentos', id: d.id, rotulo: 'Documento', titulo: d.nome + ' (' + rotuloCat(cats, d.categoria) + ')', proc: d.processo, ...autorDe(auth) });
    await avisarUso(env, deps);
    return json(vista(d, auth), 201);
  }
  return erro(405, 'method', 'Método não permitido.');
}

async function apagarDeVez(env, d) {
  if (d.r2) { await env.ARQUIVOS.delete(d.r2); await somarOp(env, 'classeA'); if (env.ARQUIVOS_COPIA && d.copiadoEm) { try { await env.ARQUIVOS_COPIA.delete(d.r2); } catch (e) { console.error('cópia do documento', e); } } }
  await env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(COL, d.id).run();
}
/* ---------- D5: cópia dos arquivos em um 2º bucket (binding ARQUIVOS_COPIA, opcional) ----------
   Como a chave do arquivo é imutável, cada arquivo é copiado UMA vez (o registro ganha `copiadoEm`). Roda todo dia depois da limpeza (em lotes, para não passar do tempo do Worker)
   e sob demanda ("Copiar agora" nas Configurações). Sem o 2º bucket ligado, nada acontece e a tela avisa que a cópia não está ligada. A cópia entra no medidor do R2 (FONTES_R2). */
export async function copiarDocumentos(env, { max = 25, bytesMax = 120 * 1024 * 1024 } = {}) {
  if (!env.ARQUIVOS || !env.ARQUIVOS_COPIA) return { ligada: false, copiados: 0, faltam: 0, falhas: 0 };
  let copiados = 0, bytes = 0, falhas = 0, faltam = 0;
  for (const d of await todosDocs(env)) {
    if (!d.r2 || d.copiadoEm) continue;
    if (copiados >= max || bytes >= bytesMax) { faltam++; continue; }
    try {
      const o = await env.ARQUIVOS.get(d.r2); if (!o) { falhas++; continue; }
      await env.ARQUIVOS_COPIA.put(d.r2, o.body, { httpMetadata: o.httpMetadata, customMetadata: { sha256: String(d.sha256 || '') } });
      await somarOp(env, 'classeB'); await somarOp(env, 'classeA');
      const atual = await lerDoc(env, d.id); if (atual) { atual.copiadoEm = new Date().toISOString(); await gravarDoc(env, atual); }
      copiados++; bytes += d.tam || 0;
    } catch (e) { falhas++; console.error('cópia do documento', d.id, e); }
  }
  return { ligada: true, copiados, faltam, falhas };
}
export async function estadoCopia(env) {
  const todos = (await todosDocs(env)).filter((d) => d.r2);
  const copiados = todos.filter((d) => d.copiadoEm).length, ultima = todos.map((d) => d.copiadoEm || '').sort().pop() || '';
  return { ligada: !!env.ARQUIVOS_COPIA, total: todos.length, copiados, faltam: todos.length - copiados, ultima };
}

/* limpeza diária: o que ficou mais de 30 dias na lixeira é apagado de vez (arquivo e registro) */
export async function limparDocumentos(env) {
  if (!env.ARQUIVOS) return 0;
  const limite = Date.now() - DIAS_LIXEIRA * 864e5; let n = 0;
  for (const d of await todosDocs(env)) {
    if (d.status === 'lixeira' && d.excluidoEm && Date.parse(d.excluidoEm) < limite) { await apagarDeVez(env, d); n++; }
    else if (d.status === 'enviando' && Date.parse(d.em) < Date.now() - 864e5) {   // envio em partes abandonado: libera o que ficou guardado pela metade
      try { await env.ARQUIVOS.resumeMultipartUpload(d.chave, d.uploadId).abort(); } catch (e) { /* já encerrado */ }
      await env.DB.prepare('DELETE FROM docs WHERE colecao = ? AND id = ?').bind(COL, d.id).run(); n++;
    }
  }
  return n;
}
