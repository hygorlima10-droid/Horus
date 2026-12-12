/* ============================================================
   VISITAS AO ESCRITÓRIO (coleções `visitas` e `relatoriosVisitas`): quem foi ao escritório, o que queria, quem procurou e o telefone para retorno;
   e o relatório do dia (obrigatório no fim do expediente) que a secretária envia. A secretária registra; proprietário e advogados leem (regras em politica.js).
   Dados pessoais de quem passou pelo escritório: ficam só 6 meses (o cron diário apaga o que passou disso; não vão para a lixeira).
   ============================================================ */
export const DIAS_GUARDA = 183;   // 6 meses

const hojeSP = (agora = Date.now()) => new Date(agora - 3 * 3600e3).toISOString().slice(0, 10);   // data de Brasília (sem horário de verão)
export const limiteDeGuarda = (agora = Date.now()) => new Date(Date.parse(hojeSP(agora) + 'T12:00:00Z') - DIAS_GUARDA * 86400000).toISOString().slice(0, 10);

/* apaga as visitas e os relatórios com data anterior ao limite; devolve quantas linhas saíram */
export async function limparVisitas(env, agora = Date.now()) {
  const corte = limiteDeGuarda(agora);
  let n = 0;
  for (const col of ['visitas', 'relatoriosVisitas']) {
    const r = await env.DB.prepare("DELETE FROM docs WHERE colecao = ? AND json_extract(dados, '$.data') < ?").bind(col, corte).run();
    n += (r && r.meta && r.meta.changes) || 0;
  }
  return n;
}
