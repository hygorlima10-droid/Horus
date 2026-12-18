/* Rotas SÓ para os testes automáticos (test/rodar.mjs): limpam o D1 e o R2 e recarregam a semente, para reaproveitar um servidor entre testes.
   Três travas: (1) só existem com a variável AMBIENTE=teste (o rodar.mjs sobe o wrangler dev com ela; produção nunca tem); (2) só aceitam pedido cujo endereço
   é 127.0.0.1, localhost ou [::1]; (3) só POST. Qualquer outra coisa responde 403 (rota reservada) ou segue o fluxo normal do app (outros métodos). */
const LOCAIS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const SO_COMANDOS_DE_DADOS = /^\s*(INSERT|REPLACE|UPDATE|DELETE)\b/i;
const recusa = () => new Response('Não autorizado', { status: 403 });

async function limparR2(balde) {
  let cursor, n = 0;
  do {
    const l = await balde.list({ cursor, limit: 1000 });
    if (l.objects.length) { await balde.delete(l.objects.map((o) => o.key)); n += l.objects.length; }
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  return n;
}

export async function rotasDeTeste(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/__test/reset' && url.pathname !== '/__test/semente') return null;
  if (request.method !== 'POST') return null;
  if (env.AMBIENTE !== 'teste' || !LOCAIS.has(url.hostname)) return recusa();
  try {
    if (url.pathname === '/__test/reset') {
      const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name NOT LIKE 'd1\\_%' ESCAPE '\\'").all();
      if (results.length) await env.DB.batch([env.DB.prepare('PRAGMA defer_foreign_keys = true'), ...results.map((t) => env.DB.prepare('DELETE FROM "' + String(t.name).replace(/"/g, '""') + '"'))]);
      const arquivos = {};
      for (const nome of ['ARQUIVOS', 'ARQUIVOS_COPIA']) if (env[nome] && env[nome].list) arquivos[nome] = await limparR2(env[nome]);
      return Response.json({ ok: true, tabelas: results.length, arquivos });
    }
    const corpo = await request.json().catch(() => null), sql = corpo && Array.isArray(corpo.sql) ? corpo.sql : null;
    if (!sql || sql.length > 200 || sql.some((s) => typeof s !== 'string' || !SO_COMANDOS_DE_DADOS.test(s))) return Response.json({ ok: false, erro: 'corpo inválido: { sql: [INSERT|REPLACE|UPDATE|DELETE …] }' }, { status: 400 });
    if (sql.length) await env.DB.batch(sql.map((s) => env.DB.prepare(s)));
    return Response.json({ ok: true, comandos: sql.length });
  } catch (erro) {
    return Response.json({ ok: false, erro: String(erro && erro.message || erro) }, { status: 500 });
  }
}
