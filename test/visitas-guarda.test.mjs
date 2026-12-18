// Guarda de 6 meses dos dados de quem passou pelo escritório: o cron diário apaga visitas e relatórios com mais de 183 dias (sem lixeira), e só eles.
// Unitário (SQLite em memória, mesmo SQL do servidor):  node test/rodar.mjs visitas-guarda
import { DatabaseSync } from 'node:sqlite';
import { limparVisitas, limiteDeGuarda, DIAS_GUARDA } from '../src/visitas.js';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const db = new DatabaseSync(':memory:'); db.exec('CREATE TABLE docs (colecao TEXT, id TEXT, dados TEXT, atualizado INTEGER, PRIMARY KEY (colecao, id))');
const env = { DB: { prepare: (sql) => ({ bind: (...a) => ({ run: async () => { const r = db.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; } }) }) } };
const agora = Date.parse('2026-12-14T15:00:00Z');   // segunda, 14/12/2026 12:00 em Brasília
check(DIAS_GUARDA === 183, 'guarda de 183 dias (6 meses)');
check(limiteDeGuarda(agora) === '2026-06-14', 'o corte de 14/12/2026 é 14/06/2026');
const ins = (c, id, d) => db.prepare('INSERT INTO docs VALUES (?,?,?,1)').run(c, id, JSON.stringify(d));
ins('visitas', 'v-velha', { data: '2026-06-13', nome: 'TESTE' });      // 1 dia além do limite → sai
ins('visitas', 'v-limite', { data: '2026-06-14', nome: 'TESTE' });     // exatamente no limite → fica
ins('visitas', 'v-nova', { data: '2026-12-10', nome: 'TESTE' });
ins('relatoriosVisitas', 'dia-2026-01-05', { data: '2026-01-05', tipo: 'dia' });
ins('relatoriosVisitas', 'dia-2026-12-11', { data: '2026-12-11', tipo: 'dia' });
ins('clientes', 'c-velho', { nome: 'cliente antigo', data: '2020-01-01' });   // outras coleções nunca são tocadas
ins('agenda', 'a-velha', { data: '2020-01-01' });
const n = await limparVisitas(env, agora);
const resta = db.prepare('SELECT colecao || \':\' || id AS k FROM docs ORDER BY 1').all().map((r) => r.k);
check(n === 2, 'apagou 2 linhas (visita e relatório antigos)');
check(!resta.includes('visitas:v-velha') && !resta.includes('relatoriosVisitas:dia-2026-01-05'), 'o que passou de 6 meses saiu');
check(resta.includes('visitas:v-limite') && resta.includes('visitas:v-nova') && resta.includes('relatoriosVisitas:dia-2026-12-11'), 'o que está dentro dos 6 meses fica');
check(resta.includes('clientes:c-velho') && resta.includes('agenda:a-velha'), 'outras coleções não são tocadas');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
