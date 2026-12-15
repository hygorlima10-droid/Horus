#!/usr/bin/env node
// Roda os testes do Horus de uma vez só: sobe o servidor local certo para cada grupo, com banco novo, roda os testes e desliga.
//   node test/rodar.mjs                  todos os grupos
//   node test/rodar.mjs principal login  só esses grupos
//   node test/rodar.mjs financas-pj      só esse teste (o grupo certo é escolhido sozinho)
//   node test/rodar.mjs --lista          mostra grupos e testes
// Precisa de: Node, wrangler (npm install), Playwright instalado no computador (os testes de tela usam o Chromium).
// O Diário Oficial, o DataJud e o Claude são simulados pelos próprios testes (portas 8890, 8891, 9996 e 9998).
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), SENHA = 'senha-de-teste-123', LOGS = join(tmpdir(), 'horus-testes');
const BASE_ANTIGA = { SENHA, IMPORTAR_AUTO: '0', LOGIN_ANTIGO: '1', DJEN_URL: 'http://127.0.0.1:8890/api/v1/comunicacao', DJEN_ESPERA_MS: '0', DATAJUD_URL: 'http://127.0.0.1:8891', SIDRA_URL: 'http://127.0.0.1:8892', BCB_URL: 'http://127.0.0.1:8892' };

/* Cada grupo = um servidor (porta, variáveis) + a lista de testes. "porTeste": servidor e banco novos a cada teste. */
const GRUPOS = {
  unitarios: { sem_servidor: true, testes: ['build-em-dia', 'qualificacao', 'extrator-pessoa', 'rg-opcional', 'contratos-comparativo', 'contratos-varios-advogados', 'procuracao-uma-pagina', 'documentos-simples', 'central-sem-duplicatas', 'atualizacao-motor', 'indices-atualizacao', 'pdf-simples', 'datas-fixas', 'leitor-geral', 'peticoes-uso', 'datajud', 'djen', 'push', 'pecas', 'indices', 'extratos-c6', 'transcricao', 'resumo-atendimento', 'visitas-guarda'] },
  principal: { porta: 8812, vars: { ...BASE_ANTIGA, MINUTAS_RENDERIZADOR_TESTE: '1' }, testes: ['fichas-celular', 'financas-enxutas', 'processo-cliente-busca', 'juridico-enxuto', 'agenda-enxuta', 'agenda-coerencia', 'agenda-calendario', 'info', 'login', 'agenda-cartao-ficha', 'minutas-tela', 'minutas-aba', 'minutas-iniciais', 'minutas-honorarios', 'minutas-modalidades', 'obra-saldo-manual', 'documentos-simples-tela', 'ficha-cliente-abas', 'abas-setas-dispensar', 'conferencia-contratos', 'honorarios-cobranca-relatorio', 'fase-f-seguranca', 'calculadora-prazos-atalhos', 'minutas-excluir', 'layout-minutas', 'cliente-pj', 'cliente-ficha', 'escritorio-tela', 'duplicidade', 'delegada-agenda', 'delegadas-contas', 'toque', 'fichas', 'agenda', 'processos', 'vinculo-iniciais', 'protocolar-numero', 'abas-fixas', 'revisao-ligacoes', 'quadros', 'modulo-resumo', 'datajud-processos', 'analise-abas', 'audiencias', 'processos-tela', 'relatorios', 'pecas-tela', 'pecas-aprende', 'analises', 'relatorio-cliente', 'partes-unico', 'importar-djen', 'advogados-participantes', 'agenda-importar', 'agenda-detalhe', 'icones', 'restauracao-segura', 'restauracao-tela', 'configuracoes', 'lixeira-auditoria', 'lixeira-tela', 'transferencia-atomica', 'obra7', 'analises-ultimo', 'categorias', 'catalogo', 'cobranca-texto', 'sem-honorarios-repasse', 'processo-cliente-atos', 'sessao-seta-clientes', 'financas-geral', 'financas-pj', 'entradas-tela', 'financas-pf', 'financas-patrimonio', 'metas-futuras', 'peticoes-layout', 'acordos-layout', 'alvaras-layout', 'obra-layout', 'clientes-arquivados-layout', 'obra-abater', 'adiar', 'modulo-juridico', 'modulo-financeiro', 'largura-kanban', 'logos-abertura', 'analises-semanas', 'analises-historico', 'orcamento', 'simulador', 'analises-futuro', 'obra-resumo', 'extratos-contas', 'conflito-paginas', 'integridade-aparelhos', 'extratos-ja-lancado', 'obra-calculadora', 'agenda-trabalho', 'agenda-pronta', 'prazos', 'prazos-tela', 'tarefas-repetem', 'agenda-lote', 'calendario-tela', 'homologacao', 'homologacao-celular', 'titulos-celular', 'grafico-linha'] },
  'diario-isolado': { porta: 8815, vars: BASE_ANTIGA, porTeste: true, testes: ['publicacoes', 'delegadas', 'delegadas-cliente-processo', 'publicacoes-iguais', 'publicacoes-visao', 'publicacoes-limite', 'leitura-auto', 'agenda-publicacao'] },   // dependem do estado do Diário Oficial: banco novo a cada teste
  'login-google': { porta: 8814, vars: { SENHA, IMPORTAR_AUTO: '0', GOOGLE_CLIENT_ID: 'cliente-teste.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'segredo-teste', GOOGLE_TOKEN_URL: 'http://127.0.0.1:8897/token' }, testes: ['login-google', 'login-google-tela'] },
  'acesso-individual': { porta: 8813, vars: { SENHA, IMPORTAR_AUTO: '0', BREVO_API_KEY: 'chave-teste-brevo', EMAIL_REMETENTE: 'horus@teste.local', EMAIL_API_URL: 'http://127.0.0.1:8895/v3/smtp/email' }, porTeste: true, testes: ['login-individual', 'login-tela', 'recuperar-email'] },
  permissoes: { porta: 8816, vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1' }, semente: 'test/semente-permissoes.sql', testes: ['guarda-complexidade', 'permissoes', 'escritorio-permissoes', 'minutas-permissoes', 'minutas-estagiaria-tela', 'minutas-excluir-equipe', 'honorarios-contrato-permissoes', 'minutas-rotas', 'publicacoes-acesso', 'publicacoes-seguranca', 'publicacoes-colegas-tela', 'publicacoes-estagiarias', 'padrao-visual', 'fichas-honorarios', 'redistribuir-saldo', 'delegada-publicacao', 'delegada-pecas', 'revisao-diario', 'financas-botoes', 'divisao-aporte-extra', 'despesas-aba-celular', 'arquivar-iniciais', 'desfecho-parcelas', 'financas-advogado-tela', 'divisao-varios', 'recebimentos', 'recebimentos-avisos', 'agenda-estagiaria-avisos', 'pagamento-direto', 'pagamento-direto-ficha', 'pagamento-direto-abas', 'pagamento-direto-fotos', 'agenda-resp', 'repasses', 'repasses-tela', 'papel-tela', 'saudacao-papel', 'dias-permissoes', 'agenda-lote-permissoes', 'calendario', 'avisos', 'avisos-tela', 'homologacao-papeis', 'homologacao-papeis-dono', 'usuarios', 'usuarios-tela', 'responsaveis-tela', 'agenda-pessoas'] },
  'telas-isoladas': { porta: 8816, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['auditoria-botoes', 'botoes-guarda', 'botoes-padrao', 'meu-dia', 'medir-carga', 'sync-resumo', 'repouso-pedidos', 'saude-dados', 'conferir-extrato', 'extratos-excluir', 'aplicacoes-extrato', 'linha-cliente', 'inicio-numeros'] },   // banco novo a cada teste: eles criam muitos registros e não podem mexer nos outros testes
  auditoria: { porta: 8816, vars: { SENHA, IMPORTAR_AUTO: '0' }, semente: 'test/semente-permissoes.sql', testes: ['auditoria-final', 'auditoria-honorarios', 'auditoria-compartilhadas', 'auditoria-minimalismo', 'esbocos-minimalismo'] },   // varredura de layout por papel (não faz parte da regressão normal)
  'permissoes-planilha': { porta: 8817, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['delegadas-acesso', 'responsaveis', 'cofre-advogado'] },   // banco novo só para ele: cria itens da agenda e aparelhos e mexe nos usuários que os testes de permissões esperam intactos
  peticoes: { porta: 8818, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['peticoes', 'peticoes-delegadas', 'peticoes-delegadas-tela', 'revisoes-tela', 'proximos-passos-tela', 'passo-sincronia', 'conversa-passos', 'conversa-fab', 'conversa-processo', 'conversa-pub', 'chamados-5-7', 'pecas-avulsas', 'auditoria-equipe', 'peticoes-tela', 'peticoes-leitor', 'peticoes-leitor-pdf'] },
  atendimentos: { porta: 8823, vars: { SENHA, IMPORTAR_AUTO: '0', TRANSCRICAO_TESTE: '1', RESUMO_TESTE: '1' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['atendimentos', 'atendimentos-tela', 'atendimentos-aba'] },   // transcrição e resumo simulados
  documentos: { porta: 8825, args: ['-c', 'test/wrangler-copia.jsonc'], vars: { SENHA, IMPORTAR_AUTO: '0', MINUTAS_RENDERIZADOR_TESTE: '1' }, porTeste: true, semente: 'test/semente-documentos.sql', testes: ['documentos', 'documentos-copia', 'documentos-grande', 'documentos-tela', 'visualizador-tela','scanner-tela','scanner-lote-tela','ler-documento-tela'] },   // documentos dos clientes no R2 (D1): tipos, vínculo, lixeira e papéis
  atualizacao: { porta: 8824, vars: { SENHA, IMPORTAR_AUTO: '0', BCB_URL: 'http://127.0.0.1:8897' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['atualizacao-tela', 'atualizacao-nome-cliente', 'layout-atualizacao'] },   // o Banco Central é simulado pelo próprio teste (porta 8897)
  atalho: { porta: 8819, vars: { SENHA, IMPORTAR_AUTO: '0', ENVIO_TOKEN: 'token-de-teste-com-mais-de-24-caracteres' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['atalho', 'atalho-tela', 'atalho-android'] },
  'estagiaria-inicial': { porta: 8821, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['estagiaria-cadastra-inicial'] },   // banco novo só para ele: cria registros
  leitor: { porta: 8822, vars: { SENHA, IMPORTAR_AUTO: '0' }, porTeste: true, semente: 'test/semente-permissoes.sql', testes: ['sobreposicao-telas', 'leitor-geral-tela', 'leitor-ocr-tela', 'fatura-tela', 'fatura-paga-tela', 'terceiros-tela', 'fatura-pdf-tela', 'fatura-diferenca-tela', 'fatura-duplicados-tela'] },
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

if (process.argv.includes('--lista')) { for (const [g, c] of Object.entries(GRUPOS)) console.log(g + ': ' + c.testes.join(', ')); process.exit(0); }
const pedidos = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const escolhidos = pedidos.length ? Object.entries(GRUPOS).map(([g, c]) => [g, { ...c, testes: pedidos.includes(g) ? c.testes : c.testes.filter((t) => pedidos.includes(t)) }]).filter(([, c]) => c.testes.length) : Object.entries(GRUPOS);
if (pedidos.length && !escolhidos.length) { console.error('Nada encontrado para: ' + pedidos.join(', ') + '  (use --lista)'); process.exit(2); }

mkdirSync(LOGS, { recursive: true });
const sh = (c) => { try { execSync(c, { cwd: RAIZ, stdio: 'ignore' }); } catch (e) { /* ignora */ } };
const parar = () => { sh("pkill -f 'wrangler dev --local'"); sh('pkill -x workerd'); };
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let servidor = null;
async function subir(nome, g, sufixo) {
  parar(); await espera(1500);
  const dir = join(tmpdir(), 'horus-dados-' + nome + sufixo); rmSync(dir, { recursive: true, force: true });
  const d1 = (extra) => execSync('npx wrangler d1 execute controle-juridico --local --persist-to ' + dir + ' ' + extra, { cwd: RAIZ, stdio: 'ignore' });
  d1('--file schema.sql'); for (const f of [].concat(g.semente || [])) d1('--file ' + f);
  const args = ['wrangler', 'dev', '--local', '--persist-to', dir, '--port', String(g.porta), ...(g.args || [])];
  for (const [k, v] of Object.entries(g.vars)) args.push('--var', k + ':' + v);
  const log = join(LOGS, 'servidor-' + nome + '.log'); writeFileSync(log, '');
  servidor = spawn('npx', args, { cwd: RAIZ, detached: true, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 60; i++) { try { const r = await fetch('http://127.0.0.1:' + g.porta + '/login', { redirect: 'manual', signal: AbortSignal.timeout(2000) }); if (r) return dir; } catch (e) { /* ainda subindo */ } await espera(1000); }
  throw new Error('o servidor do grupo ' + nome + ' não subiu');
}
const desligar = () => { const tinha = !!servidor; try { if (servidor) process.kill(-servidor.pid); } catch (e) { /* já saiu */ } servidor = null; if (tinha) parar(); };   // grupo sem servidor (unitários, pre-push) não mata o servidor de outro grupo em andamento
const rodarTeste = (t, env) => new Promise((ok) => {
  const arq = existsSync(join(RAIZ, 'test', t + '.test.mjs')) ? t + '.test.mjs' : t + '.mjs', saida = [];
  const p = spawn('node', ['test/' + arq], { cwd: RAIZ, env: { ...process.env, ...env } }), corte = setTimeout(() => { p.kill('SIGKILL'); saida.push('FALHA tempo esgotado (' + Math.round((Number(process.env.TEMPO_MS) || (/^auditoria-botoes/.test(arq) ? 900000 : /^(toque|layout-|documentos-tela)/.test(arq) ? 500000 : 200000)) / 1000) + ' s)'); }, Number(process.env.TEMPO_MS) || (/^auditoria-botoes/.test(arq) ? 900000 : /^(toque|layout-|documentos-tela)/.test(arq) ? 500000 : 200000));
  p.stdout.on('data', (b) => saida.push(String(b))); p.stderr.on('data', (b) => saida.push(String(b)));
  p.on('close', (cod) => { clearTimeout(corte); const txt = saida.join(''); writeFileSync(join(LOGS, t + '.txt'), txt); ok({ t, ok: cod === 0, txt }); });
});

const resultado = [], t0 = Date.now();
process.on('SIGINT', () => { desligar(); process.exit(130); });
try {
  for (const [nome, g] of escolhidos) {
    console.log('\n== grupo ' + nome + (g.sem_servidor ? '' : ' (porta ' + g.porta + ')'));
    let dir = '';
    if (!g.sem_servidor && !g.porTeste) dir = await subir(nome, g, '');
    for (const t of g.testes.filter((x) => !process.env.SO_TESTES || process.env.SO_TESTES.split(',').includes(x))) {   // SO_TESTES=a,b,c roda só esses, na ordem do grupo
      if (g.porTeste) dir = await subir(nome, g, '-' + t);
      const env = g.sem_servidor ? {} : { BASE: 'http://127.0.0.1:' + g.porta, DADOS: dir };
      const r = await rodarTeste(t, env); resultado.push({ grupo: nome, ...r });
      console.log((r.ok ? '  ok     ' : '  FALHOU ') + t);
      if (!r.ok) console.log(r.txt.split('\n').filter((l) => /FALHA|rror/.test(l)).slice(0, 8).map((l) => '           ' + l.trim()).join('\n'));
      if (g.porTeste) desligar();
    }
    if (!g.sem_servidor && !g.porTeste) desligar();
  }
} finally { desligar(); }
const ruins = resultado.filter((r) => !r.ok);
console.log('\n' + (resultado.length - ruins.length) + ' de ' + resultado.length + ' testes passaram em ' + Math.round((Date.now() - t0) / 1000) + ' s. Logs completos em ' + LOGS);
if (ruins.length) console.log('Falharam: ' + ruins.map((r) => r.t).join(', '));
process.exit(ruins.length ? 1 : 0);
