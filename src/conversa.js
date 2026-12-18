/* Conversa dentro de um item (próximo passo, revisão de Inicial, processo ou publicação): uma conversa por item, com mensagens, participantes e "lido até".
   Rotas (todas exigem login; familiar não usa):
     GET  /api/conversa/pessoas                         quem pode ser chamado (proprietário, advogados e estagiárias ativos)
     POST /api/conversa/msg     { tipo, ref, txt, chamar? }   escreve (cria a conversa na primeira mensagem)
     POST /api/conversa/add     { id, uid }                    chama outra pessoa para a conversa (qualquer participante pode)
     POST /api/conversa/lido    { id }                         marca como lida para quem pede
     POST /api/conversa/decisao { id, msg, marcar }            marca (ou desmarca) uma mensagem como DECISÃO; só proprietário e advogado
     POST /api/conversa/arquivar { id, arquivar }               arquiva (ou tira do arquivo) só para quem pede; mensagem nova de outra pessoa a traz de volta
   Quem vê (ver podeVer('conversas') em politica.js): o proprietário, quem participa e, para o advogado, quem tem o processo.
   A estagiária só vê as conversas de que participa. Mensagens só se escrevem por aqui (a rota genérica /api/db/conversas é só leitura para quem não é proprietário):
   o servidor carimba autor e hora, e nunca apaga mensagem. A gravação confere a versão lida (sem perder mensagem de quem escreveu junto). */
import { ehDono, normalizarUsuario, escopoDoAdvogado, podeVer, tem } from './politica.js';
import { usuariosAtivos, advogadosDoProcesso } from './avisos.js';
import { lerCfg, visaoDePubs, COL_PUB } from './djen.js';
import { podeVerPet } from './peticoes.js';

export const COL_CONVERSA = 'conversas';
const MAX_TXT = 2000, MAX_MSG = 300, TIPOS = new Set(['passo', 'rev', 'processo', 'pub', 'agenda']), REF_OK = /^[A-Za-z0-9][A-Za-z0-9_-]{0,50}$/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const erro = (status, code, message) => json({ error: { code, message } }, status);
const digitos = (s) => String(s == null ? '' : s).replace(/\D/g, '');
const primeiro = (n) => String(n || '').trim().split(/\s+/)[0] || 'Alguém';
const aleat = () => Math.random().toString(36).slice(2, 6);
const eu = (auth) => (auth && auth.usuario && auth.usuario.id ? { id: auth.usuario.id, nome: auth.usuario.nome || 'Você' } : { id: 'dono', nome: (auth && auth.usuario && auth.usuario.nome) || 'Você' });   // sem usuário (modo de desenvolvimento) só pode ser o proprietário

/* o item da conversa, conferido contra o que a pessoa pode ver; devolve null se não existe ou não pode */
const fmtCnj = (n) => (n.length === 20 ? n.slice(0, 7) + '-' + n.slice(7, 9) + '.' + n.slice(9, 13) + '.' + n.slice(13, 14) + '.' + n.slice(14, 16) + '.' + n.slice(16) : n);
async function itemDe(env, tipo, ref, auth, esc) {
  if (tipo === 'agenda') {   // conversa de um compromisso da Agenda (prazo, audiência ou tarefa): quem vê o compromisso abre a conversa
    const r = await env.DB.prepare("SELECT dados FROM docs WHERE colecao = 'agenda' AND id = ?").bind(ref).first(); if (!r) return null;
    const d = JSON.parse(r.dados); if (!podeVer('agenda', { ...d, id: ref }, auth, esc)) return null;
    const rot = { prazo: 'Prazo', audiencia: 'Audiência', tarefa: 'Tarefa' }[d.tipo] || 'Compromisso';
    return { processo: String(d.processo || ''), titulo: rot + ' · ' + String(d.titulo || 'sem título').slice(0, 80) + (d.data ? ' (' + String(d.data).split('-').reverse().join('/') + ')' : ''), gente: [d.criadoPor, ...(Array.isArray(d.resp) ? d.resp : []).map((x) => String(x).startsWith('u:') ? String(x).slice(2) : '')].filter(Boolean), conferentes: !!d.processo };
  }
  if (tipo === 'pub') {   // conversa da publicação do Diário Oficial: quem vê a publicação (proprietário, estagiária e o advogado dela) abre a conversa
    if (!/^\d{1,30}$/.test(ref)) return null;
    const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL_PUB, ref).first(); if (!r) return null;
    const d = JSON.parse(r.dados);
    if (!ehDono(auth) && !(await visaoDePubs(env, auth, await lerCfg(env), '')).ve(d)) return null;
    return { processo: digitos(d.processo || d.numero), titulo: 'Publicação' + (d.tipo ? ' · ' + String(d.tipo).slice(0, 50) : '') + ' — ' + String(d.numero || fmtCnj(digitos(d.processo)) || 'sem número').slice(0, 40) + (d.data ? ' (' + d.data.split('-').reverse().join('/') + ')' : ''), gente: [], conferentes: true };
  }
  if (tipo === 'processo') {   // conversa do processo: ref = só os números; quem vê o processo (proprietário, estagiária e o advogado dele) abre a conversa
    if (!/^\d{10,25}$/.test(ref)) return null;
    if (!ehDono(auth)) { const u = normalizarUsuario(auth.usuario); if (!tem(u, 'conversas.ver') || !(tem(u, 'escopo.escritorio') || (esc && esc.processos.has(ref)))) return null; }
    let partes = '', numero = '';
    for (const col of ['processos', 'casos']) {
      const { results } = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ?').bind(col).all();
      for (const x of results) { const d = JSON.parse(x.dados), n = digitos(d.numero || d.numeroProcesso); if (n === ref) { numero = numero || String(d.numero || d.numeroProcesso || ''); partes = partes || String(d.partes || d.cliente || ''); } }
    }
    return { processo: ref, titulo: (partes ? partes.slice(0, 80) + ' — ' : 'Processo ') + (numero || fmtCnj(ref)), gente: [], conferentes: true };
  }
  if (tipo === 'passo') {
    const r = await env.DB.prepare("SELECT dados FROM docs WHERE colecao = 'proximosPassos' AND id = ?").bind(ref).first(); if (!r) return null;
    const d = JSON.parse(r.dados); if (!podeVer('proximosPassos', { ...d, id: ref }, auth, esc)) return null;
    return { processo: String(d.processo || ''), titulo: String(d.titulo || 'Passo') + (d.partes ? ' — ' + d.partes : ''), gente: [d.criadoPor, d.conferidoPor].filter(Boolean), conferentes: true };
  }
  if (/^pt_[a-z0-9]+$/.test(ref)) {   // revisão de peça avulsa (agravo, apelação…): quem vê a petição (autor, revisor, estagiária, dono e o advogado do processo) abre a conversa
    const rp = await env.DB.prepare("SELECT dados FROM docs WHERE colecao = '_peticoes' AND id = ?").bind(ref).first(); if (!rp) return null;
    const pt = JSON.parse(rp.dados); if (pt.casoId || !(await podeVerPet(env, auth, pt))) return null;
    return { processo: String(pt.processo || ''), titulo: String(pt.tipoPeca || 'Peça') + ' — ' + String(pt.cliente || pt.numero || 'processo').slice(0, 80), gente: [pt.criadoPor && pt.criadoPor.id, pt.revisor && pt.revisor.id].filter(Boolean), conferentes: false };
  }
  const r = await env.DB.prepare("SELECT dados FROM docs WHERE colecao = 'casos' AND id = ?").bind(ref).first(); if (!r) return null;
  const caso = JSON.parse(r.dados); if (caso.tipo !== 'inicial' || !podeVer('casos', { ...caso, id: ref }, auth, esc)) return null;
  const { results } = await env.DB.prepare("SELECT dados FROM docs WHERE colecao = '_peticoes'").all();
  const pets = results.map((x) => JSON.parse(x.dados)).filter((p) => String(p.casoId) === String(ref)), p = pets.find((x) => x.estado !== 'protocolada') || pets[0];
  return { processo: String(caso.numeroProcesso || ''), titulo: 'Petição de ' + String(caso.cliente || 'cliente'), gente: p ? [p.criadoPor && p.criadoPor.id, p.revisor && p.revisor.id].filter(Boolean) : [], conferentes: false };
}

/* lê, muda e grava só se ninguém gravou no meio; repete até 4 vezes */
async function atualizar(env, id, fn) {
  for (let t = 0; t < 4; t++) {
    const r = await env.DB.prepare('SELECT dados, atualizado FROM docs WHERE colecao = ? AND id = ?').bind(COL_CONVERSA, id).first();
    const antes = r ? JSON.parse(r.dados) : null, depois = await fn(antes);
    if (depois instanceof Response) return depois;
    const ts = Math.max(Date.now(), r ? r.atualizado + 1 : 0);
    const res = r
      ? await env.DB.prepare('UPDATE docs SET dados = ?, atualizado = ? WHERE colecao = ? AND id = ? AND atualizado = ?').bind(JSON.stringify(depois), ts, COL_CONVERSA, id, r.atualizado).run()
      : await env.DB.prepare('INSERT OR IGNORE INTO docs (colecao,id,dados,atualizado) VALUES (?,?,?,?)').bind(COL_CONVERSA, id, JSON.stringify(depois), ts).run();
    if (res && res.meta && res.meta.changes > 0) return { antes, depois };
  }
  return erro(409, 'conflict', 'Muita gente escreveu ao mesmo tempo. Toque em enviar de novo.');
}

export async function conversaRotas(request, env, partes, auth, deps = {}) {
  const acao = partes[1], m = request.method, papel = ehDono(auth) ? 'proprietario' : normalizarUsuario(auth.usuario).papel;
  if (papel === 'familiar') return erro(403, 'forbidden', 'Esta tela não está liberada para o seu acesso.');
  if (papel !== 'proprietario' && !tem(normalizarUsuario(auth.usuario), 'conversas.ver')) return erro(403, 'forbidden', 'Você não tem acesso às conversas.');
  const ator = eu(auth), esc = papel === 'advogado' ? await escopoDoAdvogado(env, auth) : null, avisar = deps.enviarAviso;
  const aviso = async (uid, a) => { try { if (avisar) await avisar(env, a, uid === 'dono' ? undefined : uid, 'passos'); } catch (e) { console.error('aviso de conversa', e); } };
  const nomeDe = (us, id) => { const u = us.find((x) => x.id === id); return u ? String(u.nome || '').slice(0, 80) : ''; };
  const vePessoa = (u) => ['proprietario', 'advogado', 'estagiario', 'secretaria'].includes(u.norm.papel);

  if (acao === 'pessoas' && m === 'GET') {
    const us = await usuariosAtivos(env);
    return json({ pessoas: us.filter(vePessoa).map((u) => ({ id: u.id, nome: String(u.nome || '').slice(0, 80), papel: u.norm.papel })) });
  }
  if (m !== 'POST') return erro(405, 'method', 'Método não permitido.');
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return erro(400, 'invalid', 'Pedido inválido.');

  if (acao === 'msg') {
    const tipo = String(b.tipo || ''), ref = String(b.ref || ''), txt = String(b.txt || '').replace(/\r/g, '').trim().slice(0, MAX_TXT);
    if (!TIPOS.has(tipo) || !REF_OK.test(ref)) return erro(400, 'invalid', 'Conversa inválida.');
    if ((tipo === 'processo' && !/^\d{10,25}$/.test(ref)) || (tipo === 'pub' && !/^\d{1,30}$/.test(ref))) return erro(400, 'invalid', 'Conversa inválida.');
    if (!txt) return erro(400, 'invalid', 'Escreva a mensagem.');
    const id = tipo + '-' + ref, us = await usuariosAtivos(env);
    const chamar = (Array.isArray(b.chamar) ? b.chamar : []).map(String).filter((x) => us.some((u) => u.id === x && vePessoa(u))).slice(0, 10);
    const lido = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL_CONVERSA, id).first(), ja = lido ? JSON.parse(lido.dados) : null;
    const entra = (tipo === 'processo' || tipo === 'pub' || tipo === 'agenda') && !!ja && !ehDono(auth) && !podeVer(COL_CONVERSA, { ...ja, id }, auth, esc) && !!(await itemDe(env, tipo, ref, auth, esc));   // conversa do processo: quem pode ver o processo entra nela ao escrever
    if (ja && !ehDono(auth) && !entra && !podeVer(COL_CONVERSA, { ...ja, id }, auth, esc)) return erro(404, 'not_found', 'Conversa não encontrada.');   // conversa que já existe: quem participa (ou é chamado) escreve, mesmo sem ver o item
    const item = ja ? { processo: ja.processo, titulo: ja.titulo, gente: [], conferentes: false } : await itemDe(env, tipo, ref, auth, esc);   // conversa nova: confere o item (quem não vê o passo/a Inicial não abre conversa sobre ele)
    if (!item) return erro(404, 'not_found', 'Item não encontrado.');
    const em = new Date().toISOString(), msg = { id: 'm' + Date.now().toString(36) + aleat(), de: ator.id, nome: ator.nome, txt, em };
    const r = await atualizar(env, id, async (antes) => {
      if (antes && !ehDono(auth) && !entra && !podeVer(COL_CONVERSA, { ...antes, id }, auth, esc)) return erro(404, 'not_found', 'Conversa não encontrada.');
      const doc = antes || { tipo, ref, processo: item.processo, titulo: item.titulo, criadoEm: em, participantes: [], msgs: [], lido: {} };
      const tem = (uid) => doc.participantes.some((p) => p.id === uid), poe = (uid, nome) => { if (uid && !tem(uid)) doc.participantes.push({ id: uid, nome: nome || nomeDe(us, uid) || 'Equipe' }); };
      if (!antes) {   // primeira mensagem: entram quem escreveu o item, quem conferiu e (no passo) os advogados do processo
        item.gente.forEach((g) => poe(g));
        if (item.conferentes) for (const u of await advogadosDoProcesso(env, us, item.processo, '')) poe(u.id, u.nome);
      }
      poe(ator.id, ator.nome); chamar.forEach((c) => poe(c));
      doc.msgs = (doc.msgs || []).concat([msg]).slice(-MAX_MSG);
      doc.lido = { ...(doc.lido || {}), [ator.id]: em };
      if (doc.arq && doc.arq[ator.id]){ doc.arq = { ...doc.arq }; delete doc.arq[ator.id]; }   // quem escreve numa conversa arquivada a traz de volta
      return doc;
    });
    if (r instanceof Response) return r;
    const { depois } = r;
    for (const p of depois.participantes) if (p.id !== ator.id) await aviso(p.id, { tag: 'conv-' + depois.tipo + '-' + ref + '-' + msg.id + '-' + p.id, titulo: primeiro(ator.nome) + ' escreveu: ' + depois.titulo, corpo: txt.length > 140 ? txt.slice(0, 137) + '…' : txt, url: '/' });
    return json({ ok: true, conversa: { id, ...depois } });
  }

  if (acao === 'add' || acao === 'lido' || acao === 'arquivar' || acao === 'decisao') {
    const id = String(b.id || ''); if (!/^(passo|rev|processo|pub|agenda)-[A-Za-z0-9][A-Za-z0-9_-]{0,50}$/.test(id)) return erro(400, 'invalid', 'Conversa inválida.');
    const us = await usuariosAtivos(env);
    if (acao === 'decisao') {   // decisão registrada: fica fixa no topo da conversa e na ficha do processo; só quem decide (proprietário, advogado) marca
      if (papel !== 'proprietario' && !tem(normalizarUsuario(auth.usuario), 'conversas.decidir')) return erro(403, 'forbidden', 'Você não tem a permissão de marcar uma decisão.');
      const mid = String(b.msg || ''); if (!/^m[a-z0-9]{3,30}$/.test(mid)) return erro(400, 'invalid', 'Mensagem inválida.');
      let achou = true;
      const r = await atualizar(env, id, async (antes) => {
        if (!antes || (!ehDono(auth) && !podeVer(COL_CONVERSA, { ...antes, id }, auth, esc))) return erro(404, 'not_found', 'Conversa não encontrada.');
        const i = (antes.msgs || []).findIndex((m) => m && m.id === mid && !m.sis);
        if (i < 0) { achou = false; return antes; }
        const msgs = antes.msgs.slice(), m = { ...msgs[i] };
        if (b.marcar === false) delete m.dec; else m.dec = { por: ator.id, nome: ator.nome, em: new Date().toISOString() };
        msgs[i] = m; return { ...antes, msgs };
      });
      if (r instanceof Response) return r;
      if (!achou) return erro(404, 'not_found', 'Mensagem não encontrada.');
      return json({ ok: true, conversa: { id, ...r.depois } });
    }
    if (acao === 'add') {
      const novo = us.find((u) => u.id === String(b.uid || '') && vePessoa(u)); if (!novo) return erro(400, 'invalid', 'Escolha uma pessoa da equipe.');
      const r = await atualizar(env, id, async (antes) => {
        if (!antes || (!ehDono(auth) && !podeVer(COL_CONVERSA, { ...antes, id }, auth, esc))) return erro(404, 'not_found', 'Conversa não encontrada.');
        if (antes.participantes.some((p) => p.id === novo.id)) return antes;
        const em = new Date().toISOString(), quem = primeiro(ator.nome), chamada = primeiro(novo.nome);
        return { ...antes, participantes: antes.participantes.concat([{ id: novo.id, nome: String(novo.nome || '').slice(0, 80), chamadoPor: ator.id }]), msgs: (antes.msgs || []).concat([{ id: 'm' + Date.now().toString(36) + aleat(), de: '', nome: '', txt: quem + ' chamou ' + chamada + ' para a conversa.', em, sis: true }]).slice(-MAX_MSG) };
      });
      if (r instanceof Response) return r;
      if (!r.antes || !r.antes.participantes.some((p) => p.id === novo.id)) await aviso(novo.id, { tag: 'conv-add-' + id + '-' + novo.id, titulo: primeiro(ator.nome) + ' chamou você para uma conversa', corpo: r.depois.titulo, url: '/' });
      return json({ ok: true, conversa: { id, ...r.depois } });
    }
    const r = await atualizar(env, id, async (antes) => {
      if (!antes || (!ehDono(auth) && !podeVer(COL_CONVERSA, { ...antes, id }, auth, esc))) return erro(404, 'not_found', 'Conversa não encontrada.');
      const agora = new Date().toISOString();
      if (acao === 'arquivar') {   // arquivo é de cada pessoa: arquivar também marca como lida; desarquivar só tira do arquivo
        const arq = { ...(antes.arq || {}) };
        if (b.arquivar === false) delete arq[ator.id]; else arq[ator.id] = agora;
        return { ...antes, arq, lido: b.arquivar === false ? (antes.lido || {}) : { ...(antes.lido || {}), [ator.id]: agora } };
      }
      return { ...antes, lido: { ...(antes.lido || {}), [ator.id]: agora } };
    });
    if (r instanceof Response) return r;
    return json({ ok: true, conversa: { id, ...r.depois } });
  }
  return erro(404, 'not_found', 'Rota não encontrada.');
}
