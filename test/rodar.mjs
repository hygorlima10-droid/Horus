#!/usr/bin/env node
// Roda os testes do Horus: sobe o servidor local certo, limpa o banco entre os testes, roda e desliga.
//   node test/rodar.mjs principal login      só esses grupos
//   node test/rodar.mjs financas-pj           só esse teste (o grupo certo é escolhido sozinho)
//   node test/rodar.mjs test/financas-pj.test.mjs   o mesmo, passando o caminho do arquivo
//   node test/rodar.mjs --lista               mostra grupos e testes
// Opções:  --jobs=N  testes de tela ao mesmo tempo (1 a 4; padrão 3; cada vaga tem servidor e banco próprios)
//          --serial  nunca em paralelo        --servidor-novo  volta ao jeito antigo (servidor e banco novos a cada teste)
//          --medir   mostra o pico de memória (servidores + navegador + testes)
// Como funciona: UM servidor por configuração, reaproveitado entre testes e grupos (POST /__test/reset limpa o D1 e o R2 e POST /__test/semente
// recarrega a semente; só existem com AMBIENTE=teste e vindo de 127.0.0.1) e UM Chromium para todos os testes (test/_navegador.mjs).
// Precisa de: Node, wrangler (npm install), Playwright instalado no computador. O Diário Oficial, o DataJud e o Claude são simulados pelos testes (portas 8890 etc.).
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), SENHA = 'senha-de-teste-123', LOGS = join(tmpdir(), 'horus-testes');
const JOBS_PADRAO = 3;
const BASE_ANTIGA = { SENHA, IMPORTAR_AUTO: '0', LOGIN_ANTIGO: '1', DJEN_URL: 'http://127.0.0.1:8890/api/v1/comunicacao', DJEN_ESPERA_MS: '0', DATAJUD_URL: 'http://127.0.0.1:8891', SIDRA_URL: 'http://127.0.0.1:8892', BCB_URL: 'http://127.0.0.1:8892' };

/* Cada grupo = um servidor (porta, variáveis) + a lista de testes. "porTeste": servidor e banco novos a cada teste. */
const GRUPOS = {
  unitarios: { sem_servidor: true, testes: ['build-em-dia', 'qualificacao', 'notas-fiscais', 'nfse-emissao', 'extrator-pessoa', 'rg-opcional', 'contratos-comparativo', 'contratos-varios-advogados', 'procuracao-uma-pagina', 'documentos-simples', 'central-sem-duplicatas', 'atualizacao-motor', 'indices-atualizacao', 'pdf-simples', 'datas-fixas', 'leitor-geral', 'peticoes-uso', 'datajud', 'djen', 'push', 'pecas', 'indices', 'extratos-c6', 'transcricao', 'resumo-atendimento', 'visitas-guarda'] },
  principal: { porta: 8812, vars: { ...BASE_ANTIGA, MINUTAS_RENDERIZADOR_TESTE: '1', NFSE_CHAVE_MESTRA: 'segredo-so-para-teste-0000', NFSE_URL_FALSA: 'http://127.0.0.1:18818/' }, testes: ['fichas-celular', 'financas-enxutas', 'processo-cliente-busca', 'juridico-enxuto', 'agenda-enxuta', 'agenda-coerencia', 'agenda-calendario', 'info', 'login', 'agenda-cartao-ficha', 'minutas-tela', 'minutas-aba', 'minutas-iniciais', 'minutas-honorarios', 'minutas-modalidades', 'obra-saldo-manual', 'documentos-simples-tela', 'ficha-cliente-abas', 'abas-setas-dispensar', 'conferencia-contratos', 'honorarios-cobranca-relatorio', 'fase-f-seguranca', 'calculadora-prazos-atalhos', 'minutas-excluir', 'layout-minutas', 'cliente-pj', 'cliente-ficha', 'escritorio-tela', 'duplicidade', 'delegada-agenda', 'delegadas-contas', 'toque', 'fichas', 'agenda', 'processos', 'vinculo-iniciais', 'protocolar-numero', 'abas-fixas', 'revisao-ligacoes', 'quadros', 'modulo-resumo', 'datajud-processos', 'analise-abas', 'audiencias', 'processos-tela', 'relatorios', 'pecas-tela', 'pecas-aprende', 'analises', 'relatorio-cliente', 'partes-unico', 'importar-djen', 'advogados-participantes', 'agenda-detalhe', 'icones', 'restauracao-segura', 'restauracao-tela', 'configuracoes', 'lixeira-auditoria', 'lixeira-tela', 'transferencia-atomica', 'obra7', 'analises-ultimo', 'categorias', 'catalogo', 'cobranca-texto', 'sem-honorarios-repasse', 'processo-cliente-atos', 'sessao-seta-clientes', 'financas-geral', 'financas-pj', 'entradas-tela', 'financas-pf', 'financas-patrimonio', 'metas-futuras', 'peticoes-layout', 'acordos-layout', 'alvaras-layout', 'obra-layout', 'clientes-arquivados-layout', 'obra-abater', 'adiar', 'modulo-juridico', 'modulo-financeiro', 'largura-kanban', 'logos-abertura', 'analises-semanas', 'analises-historico', 'orcamento', 'simulador', 'analises-futuro', 'obra-resumo', 'extratos-contas', 'conflito-paginas', 'integridade-aparelhos', 'extratos-ja-lancado', 'obra-calculadora', 'agenda-trabalho', 'agenda-pronta', 'prazos', 'prazos-tela', 'tarefas-repetem', 'agenda-lote', 'calendario-tela', 'homologacao', 'homologacao-celular', 'titulos-celular', 'grafico-linha'] },
  'diario-isolado': { porta: 8815, vars: BASE_ANTIGA, porTeste: true, testes: ['publicacoes', 'delegadas', 'delegadas-cliente-processo', 'publicacoes-iguais', 'publicacoes-visao', 'publicacoes-limite', 'leitura-auto', 'agenda-publicacao'] },   // dependem do estado do Diário Oficial: banco novo a cada teste
  'login-google': { porta: 8814, vars: { SENHA, IMPORTAR_AUTO: '0', GOOGLE_CLIENT_ID: 'cliente-teste.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'segredo-teste', GOOGLE_TOKEN_URL: 'http://127.0.0.1:8897/token' }, testes: ['login-google', 'login-google-tela'] },
  'acesso-individual': { porta: 8813, vars: { SENHA, IMPORTAR_AUTO: '0', BREVO_API_KEY: 'chave-teste-brevo', EMAIL_REMETENTE: 'horus@teste.local', EMAIL_API_URL: 'http://127.0.0.1:8895/v3/smtp/email' }, porTeste: true, testes: ['login-individual', 'login-tela', 'recuperar-email'] },
  permissoes: { porta: 8816, vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1', NFSE_CHAVE_MESTRA: 'segredo-so-para-teste-0000', NFSE_URL_FALSA: 'http://127.0.0.1:18817/' }, semente: 'test/semente-permissoes.sql', testes: ['guarda-complexidade', 'permissoes', 'notas-fiscais-permissoes', 'escritorio-permissoes', 'minutas-permissoes', 'minutas-estagiaria-tela', 'minutas-excluir-equipe', 'honorarios-contrato-permissoes', 'minutas-rotas', 'publicacoes-acesso', 'publicacoes-seguranca', 'publicacoes-colegas-tela', 'publicacoes-estagiarias', 'padrao-visual', 'fichas-honorarios', 'redistribuir-saldo', 'delegada-publicacao', 'delegada-pecas', 'revisao-diario', 'financas-botoes', 'divisao-aporte-extra', 'despesas-aba-celular', 'arquivar-iniciais', 'desfecho-parcelas', 'financas-advogado-tela', 'divisao-varios', 'recebimentos', 'recebimentos-avisos', 'agenda-estagiaria-avisos', 'pagamento-direto', 'pagamento-direto-ficha', 'pagamento-direto-abas', 'pagamento-direto-fotos', 'agenda-resp', 'repasses', 'repasses-tela', 'papel-tela', 'saudacao-papel', 'dias-permissoes', 'agenda-lote-permissoes', 'calendario', 'avisos', 'avisos-tela', 'homologacao-papeis', 'homologacao-papeis-dono', 'usuarios', 'usuarios-tela', 'responsaveis-tela', 'agenda-pessoas'] },
  'telas-isoladas': { porta: 8816, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['auditoria-botoes', 'botoes-guarda', 'botoes-padrao', 'meu-dia', 'medir-carga', 'sync-resumo', 'repouso-pedidos', 'saude-dados', 'conferir-extrato', 'extratos-excluir', 'aplicacoes-extrato', 'linha-cliente', 'inicio-numeros'] },   // banco novo a cada teste: eles criam muitos registros e não podem mexer nos outros testes
  auditoria: { porta: 8816, vars: { SENHA, IMPORTAR_AUTO: '0' }, semente: 'test/semente-permissoes.sql', testes: ['auditoria-final', 'auditoria-honorarios', 'auditoria-compartilhadas', 'auditoria-minimalismo', 'esbocos-minimalismo'] },   // varredura de layout por papel (não faz parte da regressão normal)
  'permissoes-planilha': { porta: 8817, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['delegadas-acesso', 'responsaveis', 'cofre-advogado'] },   // banco novo só para ele: cria itens da agenda e aparelhos e mexe nos usuários que os testes de permissões esperam intactos
  peticoes: { porta: 8818, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['peticoes', 'peticoes-delegadas', 'peticoes-delegadas-tela', 'revisoes-tela', 'proximos-passos-tela', 'passo-sincronia', 'conversa-passos', 'conversa-fab', 'conversa-processo', 'conversa-pub', 'chamados-5-7', 'pecas-avulsas', 'auditoria-equipe', 'peticoes-tela', 'peticoes-leitor', 'peticoes-leitor-pdf'] },
  atendimentos: { porta: 8823, vars: { SENHA, IMPORTAR_AUTO: '0', TRANSCRICAO_TESTE: '1', RESUMO_TESTE: '1' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['atendimentos', 'atendimentos-tela', 'atendimentos-aba'] },   // transcrição e resumo simulados
  documentos: { porta: 8825, args: ['-c', 'test/wrangler-copia.jsonc'], vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1' }, porTeste: true, semente: 'test/semente-documentos.sql', testes: ['documentos', 'documentos-copia', 'documentos-grande', 'documentos-tela', 'visualizador-tela','scanner-tela','scanner-lote-tela','ler-documento-tela'] },   // documentos dos clientes no R2 (D1): tipos, vínculo, lixeira e papéis
  atualizacao: { porta: 8824, vars: { SENHA, IMPORTAR_AUTO: '0', BCB_URL: 'http://127.0.0.1:8897' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['atualizacao-tela', 'atualizacao-nome-cliente', 'layout-atualizacao'] },   // o Banco Central é simulado pelo próprio teste (porta 8897)
  atalho: { porta: 8819, vars: { SENHA, IMPORTAR_AUTO: '0', ENVIO_TOKEN: 'token-de-teste-com-mais-de-24-caracteres' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['atalho', 'atalho-tela', 'atalho-android'] },
  'estagiaria-inicial': { porta: 8821, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['estagiaria-cadastra-inicial'] },   // banco novo só para ele: cria registros
  leitor: { porta: 8822, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['sobreposicao-telas', 'tema-escuro', 'leitor-geral-tela', 'leitor-ocr-tela', 'fatura-tela', 'fatura-paga-tela', 'terceiros-tela', 'fatura-pdf-tela', 'fatura-diferenca-tela', 'fatura-duplicados-tela'] },
  perfis: { porta: 8827, vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1' }, porTeste: true, semente: ['test/semente-permissoes.sql', 'test/semente-secretaria.sql'], testes: ['perfis-caixas', 'perfis-tela'] },   // perfis personalizados e caixas (servidor)
  diagnostico: { porta: 8830, vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1' }, semente: ['test/semente-permissoes.sql', 'test/semente-secretaria.sql'], testes: ['diagnostico-ux'] },   // só leitura: prints e medidas de todas as telas por perfil (não entra na bateria)
  secretaria: { porta: 8826, vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1' }, porTeste: true, semente: ['test/semente-permissoes.sql', 'test/semente-secretaria.sql'], testes: ['secretaria-permissoes', 'visitas-tela'] },   // perfil Secretária: o que lê, o que grava, visitas e relatório
  familiar: { porta: 8820, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-familiar.sql', testes: ['familiar', 'familiar-regras-extrato', 'familiar-tela', 'familiar-fin-tela', 'familiar-contracheque-tela', 'familiar-contracheque-ocr-tela', 'familiar-devolucao-obra', 'despesa-parcelada-tela', 'despesas-aba-tela', 'familiar-fatura-fechamento-tela', 'familiar-contracheque-pdf-tela', 'familiar-contracheque-lote-tela', 'familiar-contracheque-real-tela', 'familiar-inicio-tela', 'familiar-simulador-tela'] },
  configuracao: { porta: 8814, vars: BASE_ANTIGA, semente: 'test/semente-config.sql', testes: ['config-separada'] },
  notificacoes: { porta: 8804, vars: { SENHA, IMPORTAR_AUTO: '0', LOGIN_ANTIGO: '1' }, args: ['--test-scheduled'], testes: ['notif'] },
  'claude-ler': { porta: 8790, vars: { ...BASE_ANTIGA, ANTHROPIC_API_KEY: 'chave-falsa', ANTHROPIC_URL: 'http://127.0.0.1:9998/v1/messages' }, testes: ['ler'] },
  'claude-pergunte': { porta: 8796, vars: { ...BASE_ANTIGA, ANTHROPIC_API_KEY: 'chave-falsa', ANTHROPIC_URL: 'http://127.0.0.1:9996/v1/messages' }, testes: ['pergunte'] },
  'envio-extratos': { porta: 8795, vars: { ...BASE_ANTIGA, ENVIO_TOKEN: 'token-de-teste-com-mais-de-24-caracteres' }, testes: ['extratos-arquivo'] },
};

/* ---------- linha de comando ---------- */
const argv = process.argv.slice(2), temFlag = (n) => argv.includes(n);
const valorFlag = (n, pad) => { const i = argv.findIndex((a) => a === n || a.startsWith(n + '=')); if (i < 0) return pad; return argv[i].includes('=') ? argv[i].split('=')[1] : argv[i + 1]; };
const JOBS = Math.max(1, Math.min(4, Number(valorFlag('--jobs', process.env.HORUS_JOBS || JOBS_PADRAO)) || 1)), SERIAL = temFlag('--serial'), SERVIDOR_NOVO = temFlag('--servidor-novo') || process.env.HORUS_SERVIDOR_NOVO === '1', MEDIR = temFlag('--medir');
if (temFlag('--lista')) { for (const [g, c] of Object.entries(GRUPOS)) console.log(g + ': ' + c.testes.join(', ')); process.exit(0); }
const valoresDeFlag = new Set(); { const i = argv.indexOf('--jobs'); if (i >= 0) valoresDeFlag.add(i + 1); }
const nomeDoTeste = (a) => basename(a).replace(/\.test\.mjs$/, '').replace(/\.mjs$/, '');
const pedidos = [];
argv.forEach((a, i) => {
  if (a.startsWith('-') || valoresDeFlag.has(i)) return;
  if (/[\\/]/.test(a) || /\.mjs$/.test(a)) {   // caminho de arquivo: test/x.test.mjs, ./test/x.test.mjs, x.test.mjs
    const cand = [resolve(a), join(RAIZ, a), join(RAIZ, 'test', a)].find((p) => existsSync(p));
    if (!cand) { console.error('Arquivo não encontrado: ' + a); process.exit(2); }
    pedidos.push(nomeDoTeste(cand));
  } else pedidos.push(a);
});
let escolhidos = pedidos.length ? Object.entries(GRUPOS).map(([g, c]) => [g, { ...c, testes: pedidos.includes(g) ? c.testes : c.testes.filter((t) => pedidos.includes(t)) }]).filter(([, c]) => c.testes.length) : Object.entries(GRUPOS);
if (pedidos.length && !escolhidos.length) { console.error('Nada encontrado para: ' + pedidos.join(', ') + '  (use --lista; o teste precisa estar em um grupo de test/rodar.mjs)'); process.exit(2); }

/* ---------- servidores ---------- */
mkdirSync(LOGS, { recursive: true });
const sh = (c) => { try { execSync(c, { cwd: RAIZ, stdio: 'ignore' }); } catch (e) { /* ignora */ } };
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const chaveDe = (g) => g.sem_servidor ? null : JSON.stringify([g.vars, g.args || [], [].concat(g.semente || [])]);
{   // grupos com a mesma configuração ficam lado a lado (o servidor é reaproveitado); a ordem entre grupos não importa: cada grupo começa com banco limpo
  const ordem = []; escolhidos.forEach(([, g]) => { const k = chaveDe(g); if (!ordem.includes(k)) ordem.push(k); });
  escolhidos = escolhidos.map((e, i) => [e, i]).sort((a, b) => ordem.indexOf(chaveDe(a[0][1])) - ordem.indexOf(chaveDe(b[0][1])) || a[1] - b[1]).map(([e]) => e);
}
const vivos = [];   // servidores no ar: { chave, porta, dir, proc, nome }
const parar = () => { sh("pkill -f 'wrangler dev --local'"); sh('pkill -x workerd'); };
let semN = 0;
async function ligar(srv, g, comSemente) {   // cria o banco (schema [+ semente no jeito antigo]) e sobe o wrangler dev
  srv.dir = join(tmpdir(), 'horus-dados-' + srv.nome + '-' + (++semN)); rmSync(srv.dir, { recursive: true, force: true });
  const d1 = (extra) => execSync('npx wrangler d1 execute controle-juridico --local --persist-to ' + srv.dir + ' ' + extra, { cwd: RAIZ, stdio: 'ignore' });
  srv.limpo = !!comSemente;   // jeito antigo: o banco já nasce semeado
  d1('--file schema.sql'); if (comSemente) for (const f of [].concat(g.semente || [])) d1('--file ' + f);
  const args = ['wrangler', 'dev', '--local', '--persist-to', srv.dir, '--port', String(srv.porta), ...(g.args || []), '--var', 'AMBIENTE:teste'];
  for (const [k, v] of Object.entries(g.vars)) args.push('--var', k + ':' + v);
  srv.proc = spawn('npx', args, { cwd: RAIZ, detached: true, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 90; i++) { try { const r = await fetch('http://127.0.0.1:' + srv.porta + '/login', { redirect: 'manual', signal: AbortSignal.timeout(2000) }); if (r) return srv; } catch (e) { /* ainda subindo */ } await espera(1000); }
  throw new Error('o servidor do grupo ' + srv.nome + ' não subiu');
}
async function matar(srv) {
  try { if (srv.proc) process.kill(-srv.proc.pid, 'SIGTERM'); } catch (e) { /* já saiu */ }
  await espera(700); try { if (srv.proc) process.kill(-srv.proc.pid, 'SIGKILL'); } catch (e) { /* já saiu */ }
  for (let i = 0; i < 20; i++) { try { await fetch('http://127.0.0.1:' + srv.porta + '/login', { redirect: 'manual', signal: AbortSignal.timeout(800) }); await espera(500); } catch (e) { break; } }
  srv.proc = null;
}
async function desligarTodos() { const l = vivos.splice(0); await Promise.all(l.map(matar)); if (l.length) { parar(); await espera(500); } }
const portaDaVaga = (g, i) => g.porta + 10000 * i;
async function servidoresDoGrupo(nome, g, n) {   // reaproveita os que já estão no ar para esta configuração; sobe os que faltam
  const k = chaveDe(g);
  if (vivos.length && vivos[0].chave !== k) await desligarTodos();
  while (vivos.length < n) { const i = vivos.length, srv = { chave: k, porta: portaDaVaga(g, i), nome: nome + (i ? '-v' + i : '') }; vivos.push(srv); await ligar(srv, g, SERVIDOR_NOVO); }
  return vivos.slice(0, n);
}
function dividirSql(txt) {   // separa o .sql em comandos (respeita '...' e comentários --)
  const out = []; let cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { cur += c; if (c === "'") { if (txt[i + 1] === "'") { cur += "'"; i++; } else q = false; } continue; }
    if (c === "'") { q = true; cur += c; continue; }
    if (c === '-' && txt[i + 1] === '-') { while (i < txt.length && txt[i] !== '\n') i++; continue; }
    if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim()); return out;
}
const sementes = new Map();
const comandosDaSemente = (g) => { const k = [].concat(g.semente || []).join('|'); if (!sementes.has(k)) sementes.set(k, [].concat(g.semente || []).flatMap((f) => dividirSql(readFileSync(join(RAIZ, f), 'utf8')))); return sementes.get(k); };
async function limparEsemear(srv, g) {   // D1 e R2 vazios + semente do grupo (rotas de src/teste.js; só existem com AMBIENTE=teste e vindo de 127.0.0.1)
  const base = 'http://127.0.0.1:' + srv.porta, pedir = async (rota, corpo) => { const r = await fetch(base + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(rota + ' → ' + r.status + ' ' + (await r.text()).slice(0, 200)); };
  await pedir('/__test/reset'); const cmds = comandosDaSemente(g);
  for (let i = 0; i < cmds.length; i += 40) await pedir('/__test/semente', { sql: cmds.slice(i, i + 40) });
}
async function prepararBanco(srv, g) {   // jeito novo; se falhar, recai no jeito antigo (servidor e banco novos)
  if (SERVIDOR_NOVO) { if (srv.limpo) { srv.limpo = false; return; } await matar(srv); await ligar(srv, g, true); srv.limpo = false; return; }
  try { await limparEsemear(srv, g); } catch (e) { console.log('  (limpeza falhou: ' + String(e.message).slice(0, 120) + '; reiniciando este servidor)'); await matar(srv); await ligar(srv, g, true); }
}

/* ---------- navegador único ---------- */
let navegador = null;
async function abrirNavegador() {
  try { const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); navegador = await chromium.launchServer({ headless: true }); }
  catch (e) { console.log('(Chromium único indisponível: ' + String(e.message).slice(0, 100) + '; cada teste abre o seu)'); }
}

/* ---------- um teste ---------- */
const trancas = new Map();   // recursos que dois testes não podem usar ao mesmo tempo: porta de servidor de mentira (.listen) e arquivo fixo em /tmp
const portasDoTeste = (arq) => { try { const s = readFileSync(join(RAIZ, 'test', arq), 'utf8'), ps = [...s.matchAll(/\.listen\(\s*(\d{4,5})/g)].map((m) => 'porta ' + m[1]), fs = [...s.matchAll(/['"`](\/tmp\/(?!claude-0|horus-)[^'"`$\s]+)['"`]/g)].map((m) => 'arquivo ' + m[1]); return [...new Set([...(/\.listen\(/.test(s) && !ps.length ? ['porta *'] : ps), ...fs])].sort(); } catch (e) { return []; } };
async function adquirir(portas) { const soltar = []; for (const p of portas) { while (trancas.get(p)) await trancas.get(p); let ok; trancas.set(p, new Promise((r) => { ok = r; })); soltar.push(() => { trancas.delete(p); ok(); }); } return () => soltar.forEach((f) => f()); }
const rodarTeste = (t, env) => new Promise((ok) => {
  const arq = existsSync(join(RAIZ, 'test', t + '.test.mjs')) ? t + '.test.mjs' : t + '.mjs', saida = [], ini = Date.now();
  const limite = Number(process.env.TEMPO_MS) || (/^auditoria-botoes/.test(arq) ? 900000 : /^(toque|layout-|documentos-tela)/.test(arq) ? 500000 : 200000);
  const pre = env.HORUS_WS ? ['--import', pathToFileURL(join(RAIZ, 'test', '_navegador.mjs')).href] : [];
  const p = spawn('node', [...pre, 'test/' + arq], { cwd: RAIZ, env: { ...process.env, ...env } }), corte = setTimeout(() => { p.kill('SIGKILL'); saida.push('FALHA tempo esgotado (' + Math.round(limite / 1000) + ' s)'); }, limite);
  p.stdout.on('data', (b) => saida.push(String(b))); p.stderr.on('data', (b) => saida.push(String(b)));
  p.on('close', (cod) => { clearTimeout(corte); const txt = saida.join(''); writeFileSync(join(LOGS, t + '.txt'), txt); ok({ t, ok: cod === 0, txt, seg: Math.round((Date.now() - ini) / 1000) }); });
});
/* download.path() e afins só funcionam com o navegador aberto pelo próprio teste (com o navegador compartilhado o Playwright responde "Path is not available when connecting remotely") */
const precisaNavegadorProprio = (t) => { try { return /\.path\(\)/.test(readFileSync(join(RAIZ, 'test', existsSync(join(RAIZ, 'test', t + '.test.mjs')) ? t + '.test.mjs' : t + '.mjs'), 'utf8')); } catch (e) { return false; } };
const resultado = [], t0 = Date.now();
const relatar = (nome, r) => { resultado.push({ grupo: nome, ...r }); console.log((r.ok ? '  ok     ' : '  FALHOU ') + r.t + '  (' + r.seg + ' s)'); if (!r.ok) console.log(r.txt.split('\n').filter((l) => /FALHA|rror/.test(l)).slice(0, 8).map((l) => '           ' + l.trim()).join('\n')); };

/* ---------- memória (--medir) ---------- */
let pico = 0, medidor = null;
if (MEDIR) medidor = setInterval(() => { try { const kb = execSync("ps -eo rss=,comm= | awk '/(node|workerd|chrome|headless_shell|chromium)/ {s+=$1} END {print s+0}'").toString().trim(); pico = Math.max(pico, Number(kb) / 1024); } catch (e) { /* ignora */ } }, 2000);

process.on('SIGINT', async () => { try { if (navegador) await navegador.close(); } catch (e) { /* já saiu */ } await desligarTodos(); process.exit(130); });
try {
  if (escolhidos.some(([, g]) => !g.sem_servidor)) { sh("pkill -f 'horus-dados-'"); sh('pkill -x workerd'); await espera(1000); await abrirNavegador(); }
  for (const [nome, g] of escolhidos) {
    console.log('\n== grupo ' + nome + (g.sem_servidor ? '' : ' (porta ' + g.porta + ')'));
    const lista = g.testes.filter((x) => !process.env.SO_TESTES || process.env.SO_TESTES.split(',').includes(x));   // SO_TESTES=a,b,c roda só esses, na ordem do grupo
    if (g.sem_servidor) { for (const t of lista) relatar(nome, await rodarTeste(t, {})); continue; }
    const paralelo = g.porTeste && !SERIAL && JOBS > 1 && lista.length > 1, n = paralelo ? Math.min(JOBS, lista.length) : 1;
    const vagas = await servidoresDoGrupo(nome, g, n);
    if (!g.porTeste) await prepararBanco(vagas[0], g);   // grupo de banco compartilhado: limpa e semeia uma vez, no começo
    const fila = [...lista], ordemSaida = new Map();
    await Promise.all(vagas.map(async (srv) => {
      while (fila.length) {
        const t = fila.shift(), soltar = await adquirir(portasDoTeste(existsSync(join(RAIZ, 'test', t + '.test.mjs')) ? t + '.test.mjs' : t + '.mjs'));
        try {
          if (g.porTeste) await prepararBanco(srv, g);
          const env = { BASE: 'http://127.0.0.1:' + srv.porta, DADOS: srv.dir, ...(navegador && !precisaNavegadorProprio(t) ? { HORUS_WS: navegador.wsEndpoint() } : {}) };
          ordemSaida.set(t, await rodarTeste(t, env));
        } finally { soltar(); }
        relatar(nome, ordemSaida.get(t));
      }
    }));
  }
} finally { clearInterval(medidor); try { if (navegador) await navegador.close(); } catch (e) { /* já saiu */ } await desligarTodos(); }
const ruins = resultado.filter((r) => !r.ok);
console.log('\n' + (resultado.length - ruins.length) + ' de ' + resultado.length + ' testes passaram em ' + Math.round((Date.now() - t0) / 1000) + ' s (jobs ' + JOBS + (SERVIDOR_NOVO ? ', servidor novo' : '') + '). Logs completos em ' + LOGS);
if (MEDIR) console.log('Pico de memória (servidores + navegador + testes): ' + Math.round(pico) + ' MB');
if (ruins.length) console.log('Falharam: ' + ruins.map((r) => r.t).join(', '));
process.exit(ruins.length ? 1 : 0);
