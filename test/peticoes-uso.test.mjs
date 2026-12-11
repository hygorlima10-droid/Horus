// Consumo do plano gratuito do R2: avisos em 80% e 95%, trava em 100%.  Use: node test/rodar.mjs peticoes-uso
import { calcularUso, usoOutros, usoCompleto, avisarUso, FONTES_R2, MAX_ARQUIVO, AVISO_BYTES } from '../src/peticoes.js';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const GB = 1024 ** 3, lista = (gb) => [{ versoes: [{ tam: gb * GB }] }], zero = { mes: '2026-11', classeA: 0, classeB: 0 };
check(calcularUso(lista(1), zero).nivel === 'ok', '1 GB de 10: tudo certo');
check(calcularUso(lista(8), zero).nivel === 'atencao', '8 GB (80%): atenção');
check(calcularUso(lista(9.6), zero).nivel === 'critico', '9,6 GB (96%): crítico');
let u = calcularUso(lista(10), zero); check(u.nivel === 'bloqueado' && u.bloqueado, '10 GB (100%): trava novos envios');
u = calcularUso(lista(1), { ...zero, classeA: 1_000_000 }); check(u.bloqueado && u.qual === 'gravacoes', '1 milhão de gravações no mês: trava');
u = calcularUso(lista(1), { ...zero, classeB: 8_500_000 }); check(u.nivel === 'atencao' && u.qual === 'leituras', '85% das leituras: atenção');
check(MAX_ARQUIVO === 25 * 1024 * 1024, 'limite por arquivo: 25 MB');

/* ---- medidor único: petições + áudios + extratos ---- */
check(AVISO_BYTES === 8 * GB, 'aviso ao proprietário a partir de 8 GB');
check(FONTES_R2.map((f) => f.id).join() === 'audios,documentos,copiadocs,extratos', 'fontes do R2 registradas: áudios, documentos, cópia dos documentos e extratos');
u = calcularUso(lista(3), zero, { bytes: 3 * GB, arquivos: 4, partes: { audios: { rotulo: 'Áudios', bytes: 3 * GB, arquivos: 4 } } });
check(u.bytes === 6 * GB && u.arquivos === 5 && u.partes.peticoes.bytes === 3 * GB && u.partes.audios.bytes === 3 * GB, 'soma petições + áudios e mostra cada parte');
check(calcularUso(lista(3), zero, { bytes: 5 * GB, arquivos: 1, partes: {} }).nivel === 'atencao', '3 GB de petições + 5 GB de áudios = 8 GB: atenção');
check(calcularUso(lista(5), zero, { bytes: 5 * GB, arquivos: 1, partes: {} }).bloqueado, '5 + 5 GB = 10 GB: trava novos envios de qualquer tipo');
/* banco falso só com o que o medidor lê */
const linhas = { _atendimentos: [['a1', { trechos: [{ r2: 'x', tam: 5 * GB }, { tam: 99 }] }], ['_cfg', { uso: 1 }]], _recebidos: [['r1', { r2: 'ext/1', tam: 2 * GB }], ['r2', { b64: 'abc', tam: 10 }]], _peticoes: [['p1', { id: 'p1', versoes: [{ tam: 1.5 * GB }] }]] };
const gravados = {};
const db = { prepare(sql) { let args = []; const o = { bind(...a) { args = a; return o; },
  async all() { const col = args[0], rows = (linhas[col] || []).filter(([id]) => !sql.includes('id != ?') || id !== args[1]); return { results: rows.map(([id, d]) => ({ id, dados: JSON.stringify(d) })) }; },
  async first() { const g = gravados[args[0] + '/' + args[1]]; return g ? { dados: g } : null; },
  async run() { gravados[args[0] + '/' + args[1]] = args[2]; return {}; } }; return o; } };
const env = { DB: db };
const o = await usoOutros(env);
check(o.bytes === 7 * GB && o.arquivos === 2 && o.partes.audios.bytes === 5 * GB && o.partes.extratos.bytes === 2 * GB, 'lê só arquivos que estão no R2 (áudio sem r2 e extrato em base64 não contam)');
u = await usoCompleto(env);
check(Math.abs(u.bytes - 8.5 * GB) < 1 && u.nivel === 'atencao' && u.partes.peticoes.bytes === 1.5 * GB, 'uso completo: 1,5 GB de petições + 7 GB = 8,5 GB, nível atenção');
const avisos = [], deps = { donoId: async () => 'dono1', enviarAviso: async (e, a, uid) => { avisos.push({ a, uid }); } };
await avisarUso(env, deps); await avisarUso(env, deps);
check(avisos.length === 1 && avisos[0].uid === 'dono1' && /8,5 GB dos 10 GB/.test(avisos[0].a.corpo), 'avisa o proprietário uma única vez ao passar de 8 GB, com o valor em GB');
linhas._recebidos = []; linhas._atendimentos = [];
await avisarUso(env, deps);
check(avisos.length === 1, 'abaixo de 8 GB não avisa');
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
