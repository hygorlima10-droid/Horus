/* Próximo passo ⇄ tarefa (Delegadas) ⇄ compromisso (Agenda).
   O passo aprovado ("De acordo") cria uma tarefa em Delegadas e, se tiver prazo, um item na Agenda (campos passoId / delegadaId / agendaId).
   Concluir o passo já fechava os dois; aqui fecha o caminho de volta: concluir a tarefa OU o item da Agenda conclui o passo e a outra ponta,
   para nada ficar "aberto" num lugar e "feito" no outro. Roda no servidor, depois de gravar, para valer em qualquer tela e aparelho. */
const hojeISO = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const feitaDelegada = (d) => d && (d.status === 'concluida' || d.status === 'protocolada');
const feitaAgenda = (d) => d && d.concluido === true && d.cancelado !== true;

async function achar(env, col, id) {
  const r = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(col, id).first();
  return r ? JSON.parse(r.dados) : null;
}
async function gravar(env, col, id, dados) {
  await env.DB.prepare('UPDATE docs SET dados = ?, atualizado = ? WHERE colecao = ? AND id = ?').bind(JSON.stringify(dados), Date.now(), col, id).run();
}
async function passoDe(env, col, id, dados) {
  if (dados && dados.passoId) { const d = await achar(env, 'proximosPassos', dados.passoId); if (d) return { id: dados.passoId, d }; }
  const campo = col === 'delegadas' ? '$.delegadaId' : '$.agendaId';   // a tarefa perdeu o passoId numa edição: acha pelo vínculo guardado no passo
  const r = await env.DB.prepare("SELECT id, dados FROM docs WHERE colecao = 'proximosPassos' AND json_extract(dados, ?) = ?").bind(campo, id).first();
  return r ? { id: r.id, d: JSON.parse(r.dados) } : null;
}
export async function sincronizarPasso(env, colecao, id, dados) {
  try {
    if (colecao !== 'delegadas' && colecao !== 'agenda') return;
    if (!(colecao === 'delegadas' ? feitaDelegada(dados) : feitaAgenda(dados))) return;
    const p = await passoDe(env, colecao, id, dados); if (!p) return;
    const agora = new Date().toISOString(), por = String(dados.concluidoPor || '').slice(0, 80);
    if (p.d.status !== 'feito') await gravar(env, 'proximosPassos', p.id, { ...p.d, status: 'feito', feitoEm: agora, feitoNome: p.d.feitoNome || por, feitoPor: p.d.feitoPor || '', feitoViaTarefa: true });
    if (colecao === 'agenda' && p.d.delegadaId && p.d.delegadaId !== id) {
      const t = await achar(env, 'delegadas', p.d.delegadaId);
      if (t && !feitaDelegada(t)) await gravar(env, 'delegadas', p.d.delegadaId, { ...t, status: 'concluida', concluidoEm: hojeISO(), concluidoPor: t.resp || '', atualizadoEm: agora });
    }
    if (colecao === 'delegadas' && p.d.agendaId && p.d.agendaId !== id) {
      const a = await achar(env, 'agenda', p.d.agendaId);
      if (a && !a.concluido) await gravar(env, 'agenda', p.d.agendaId, { ...a, concluido: true, situacao: 'feito', concluidoEm: hojeISO(), concluidoPor: por });
    }
  } catch (e) { /* a gravação principal já foi feita; a sincronia nunca derruba a resposta */ }
}
