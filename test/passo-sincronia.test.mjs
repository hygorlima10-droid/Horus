// Passo ⇄ Delegadas ⇄ Agenda: concluir a tarefa OU o item da Agenda conclui o passo e a outra ponta (src/passos.js). Grupo 'peticoes':  node test/rodar.mjs passo-sincronia
const B = process.env.BASE || 'http://127.0.0.1:8818', TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
const api = async (n, m, p, b, bruto) => { const h = { cookie: 'sessao=' + TOK[n] }; if (!bruto) h['content-type'] = 'application/json'; const x = await fetch(B + p, { method: m, headers: h, body: bruto || (b !== undefined ? JSON.stringify(b) : undefined) }); let j = null; try { j = await x.json(); } catch (e) { /* sem corpo */ } return { s: x.status, j }; };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const N1 = '0000001-11.2024.8.09.0001';
const d10 = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
const achar = async (n, col, id) => { const r = await api(n, 'GET', '/api/db/' + col); const o = ((r.j && r.j.docs) || []).find((d) => d.id === id); return o ? o.data : null; };
async function montar(titulo) {   // como o app faz: passo aprovado + tarefa em Delegadas + item na Agenda, com os vínculos gravados no passo
  let r = await api('caio', 'POST', '/api/db/proximosPassos', { processo: N1, partes: 'Um x Alguem', titulo, prazo: d10, status: 'a_conferir', autorNome: 'Caio' });
  const pid = r.j.id; let d = await achar('ana', 'proximosPassos', pid);
  await api('ana', 'PUT', '/api/db/proximosPassos/' + pid, Object.assign({}, d, { status: 'de_acordo' }));
  const t = await api('ana', 'POST', '/api/db/delegadas', { titulo, processo: N1, resp: 'u:x', status: 'afazer', fatal: d10, passoId: pid });
  const a = await api('ana', 'POST', '/api/db/agenda', { tipo: 'tarefa', titulo, processo: N1, data: d10, situacao: 'afazer', concluido: false, passoId: pid });
  d = await achar('ana', 'proximosPassos', pid);
  await api('ana', 'PUT', '/api/db/proximosPassos/' + pid, Object.assign({}, d, { delegadaId: t.j.id, agendaId: a.j.id }));
  return { pid, tid: t.j.id, aid: a.j.id };
}
// 1) concluir a tarefa em Delegadas
let x = await montar('Pedir penhora SISBAJUD');
let r = await api('ana', 'PUT', '/api/db/delegadas/' + x.tid + '?mesclar=1', { status: 'concluida', concluidoEm: d10, concluidoPor: 'u:x' });
check(r.s === 200, 'concluir a tarefa em Delegadas grava (' + r.s + ')');
let p = await achar('ana', 'proximosPassos', x.pid), a = await achar('ana', 'agenda', x.aid);
check(p.status === 'feito', 'o passo ficou "feito" (' + p.status + ')');
check(a.concluido === true && a.situacao === 'feito', 'o item da Agenda também foi concluído');
// 2) concluir o item na Agenda
x = await montar('Consultar RENAJUD');
const a0 = await achar('ana', 'agenda', x.aid);
r = await api('ana', 'PUT', '/api/db/agenda/' + x.aid, Object.assign({}, a0, { concluido: true, situacao: 'feito', concluidoEm: d10 }));
check(r.s === 200, 'concluir na Agenda grava (' + r.s + ')');
p = await achar('ana', 'proximosPassos', x.pid); const t = await achar('ana', 'delegadas', x.tid);
check(p.status === 'feito', 'passo "feito" ao concluir na Agenda (' + p.status + ')');
check(t.status === 'concluida', 'a tarefa em Delegadas também foi concluída (' + t.status + ')');
// 3) cancelar o item da Agenda não conclui o passo
x = await montar('Pedir INFOJUD');
const a1 = await achar('ana', 'agenda', x.aid);
await api('ana', 'PUT', '/api/db/agenda/' + x.aid, Object.assign({}, a1, { concluido: true, cancelado: true, situacao: 'cancelado' }));
p = await achar('ana', 'proximosPassos', x.pid);
check(p.status === 'de_acordo', 'item cancelado na Agenda não conclui o passo (' + p.status + ')');
// 4) mudar só o andamento da tarefa não conclui
x = await montar('Pedir SNIPER');
await api('ana', 'PUT', '/api/db/delegadas/' + x.tid + '?mesclar=1', { status: 'andamento' });
p = await achar('ana', 'proximosPassos', x.pid);
check(p.status === 'de_acordo', 'tarefa só "em andamento" não conclui o passo (' + p.status + ')');
// 5) a tarefa perdeu o passoId numa edição: ainda acha o passo pelo vínculo
x = await montar('Pedir SERP-Jud');
const t2 = await achar('ana', 'delegadas', x.tid); delete t2.passoId; t2.status = 'concluida';
await api('ana', 'PUT', '/api/db/delegadas/' + x.tid, t2);
p = await achar('ana', 'proximosPassos', x.pid);
check(p.status === 'feito', 'sem passoId na tarefa, o vínculo guardado no passo basta (' + p.status + ')');
console.log(falhas ? falhas + ' FALHA(S)' : 'TUDO OK'); process.exit(falhas ? 1 : 0);
