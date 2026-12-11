/* Planilha do Google (Controle de Petições): a ligação foi DESATIVADA por decisão do dono (9/12) — hoje as tarefas vivem em Delegadas e na Agenda.
   Saíram: o endereço que o script da planilha chamava (/api/planilha-sync), as telas de ligar/migrar e o "Também na planilha" da Agenda.
   Fica só a LEITURA do mapa de nomes antigo (_planilha/config), porque tarefas antigas ainda guardam o responsável como "n:Nome" e o app usa o mapa
   para mostrar o nome certo. Nada aqui grava. */
import { lerDoc } from './acesso.js';

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function planilhaRotas(request, env, partes) {
  if (request.method === 'GET' && partes[1] === 'ligada') {
    const cfg = { nomes: {}, integrantes: [], ...(await lerDoc(env, '_planilha', 'config') || {}) };
    const mapa = {}; for (const [n, k] of Object.entries(cfg.nomes || {})) if (k) mapa[k] = n;
    const semAcesso = (cfg.integrantes || []).filter((x) => /estagi/i.test(x.funcao || '') && !cfg.nomes[x.nome]).map((x) => x.nome);   // estagiárias antigas ainda sem usuário: só o nome
    return json({ ligada: false, mapa, semAcesso });
  }
  return json({ error: { code: 'not_found', message: 'A ligação com a planilha foi desativada.' } }, 404);
}
