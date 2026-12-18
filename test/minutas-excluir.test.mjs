// Apagar uma minuta não pode mexer no cliente: o cliente cadastrado na própria tela da minuta continua na aba Clientes e no banco, com ou sem outras minutas.
// Grupo 'principal':  node test/rodar.mjs minutas-excluir
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.92' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const agoraISO = () => new Date().toISOString();
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const d of (await api('GET', '/api/db/clientes')).j.docs || []) if (/TESTE-EX /.test(d.data.nome)) await api('DELETE', '/api/db/clientes/' + d.id);
};
await limpar();
let k = 0; for (const f of FONTES) { const u = Buffer.alloc(4000 + k++); u.set([0, 1, 0, 0]); await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: u }); }
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(64) 3513-1414', whatsapp: '(64) 99999-9999', email: 'contato@exemplo.com.br', end: { logradouro: 'Av. Doutor Gumercindo Otero', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-079' } });
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 90000-0000', sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });

const br = await chromium.launch(); const erros = [];
const page = await (await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' })).newPage();
page.on('pageerror', (e) => erros.push(e.message)); await page.route(/fonts\.|viacep|brasilapi|awesomeapi/, x => x.abort());
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const clientesApi = async () => ((await api('GET', '/api/db/clientes')).j.docs || []).filter(d => /TESTE-EX /.test(d.data.nome));
const naLista = () => page.evaluate(() => clienteEmMemoria());
await page.evaluate(() => { window.clienteEmMemoria = () => [...document.querySelectorAll('#clientesLista, #listaClientes, #bodyClientes')].map(e => e.innerText).join(' '); });
const irAba = async (t) => { await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show'))); await page.evaluate((t) => document.querySelector('#drawer [data-tab="' + t + '"]').click(), t); await page.waitForTimeout(1200); };

// cliente novo criado na tela da minuta (como no uso real) + uma minuta guardada (rascunho)
await irAba('minutas');
await page.click('#mnWrap [data-mnt="nova"]'); await page.waitForTimeout(800);
await page.fill('#mn_cbusca', 'TESTE-EX Cliente da Minuta'); await page.click('#overlayMn [data-mna="novocli"]'); await page.waitForTimeout(900);
await page.fill('#cliTelInput, #cliTelefoneInput, #cliPhoneInput', '64999990000').catch(() => { });
await page.click('#cliSalvarBtn'); await page.waitForTimeout(1500);
let cl = await clientesApi(); check(cl.length === 1, 'o cliente novo foi gravado no banco (' + cl.length + ')');
const idCli = cl[0] && cl[0].id;
await page.evaluate(() => document.querySelector('#overlayMn [data-mna="rascunho"]').click()); await page.waitForTimeout(1200);
check(((await api('GET', '/api/db/minutas')).j.docs || []).length === 1, 'a minuta ficou guardada como rascunho');
await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(500);

// apagar a minuta pela aba Minutas
await irAba('minutas');
await page.click('#mnWrap [data-mnt="apagar"] >> nth=0'); await page.click('#mnWrap [data-mnt="apagar-ok"]'); await page.waitForTimeout(1500);
check(((await api('GET', '/api/db/minutas')).j.docs || []).length === 0, 'a minuta foi apagada');
cl = await clientesApi(); check(cl.length === 1 && cl[0].id === idCli, 'o cliente continua no banco depois de apagar a minuta (' + cl.length + ')');
// e continua na lista da aba Clientes
await irAba('clientes'); await page.waitForTimeout(800);
const txtClientes = await page.evaluate(() => document.querySelector('#bodyClientes, [id*="lientes"]') ? document.body.innerText : '');
check(/TESTE-EX Cliente da Minuta/.test(txtClientes), 'o cliente continua na lista da aba Clientes');
check(await page.evaluate((id) => (typeof window.__horusTeste.clienteById === 'function' ? !!window.__horusTeste.clienteById(id) : true), idCli), 'o cliente continua na memória do app');
// seletor da Nova minuta: sem digitar nada, o cliente cadastrado por último vem primeiro (e não só os 8 primeiros da ordem alfabética)
for (let n = 1; n <= 9; n++) await api('POST', '/api/db/clientes', { nome: 'TESTE-EX Aaa Antigo ' + n, telefone: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: '2020-01-0' + n + 'T10:00:00.000Z', atualizadoEm: agoraISO(), notas: [], promessas: [], cobrancas: [] });
await page.reload(); await page.waitForTimeout(3500); await irAba('minutas');
await page.click('#mnWrap [data-mnt="nova"]'); await page.waitForTimeout(900);
const primeiro = await page.evaluate(() => { const b = document.querySelector('#overlayMn .cli-sug-item b'); return b ? b.innerText : ''; });
check(primeiro === 'TESTE-EX Cliente da Minuta', 'na Nova minuta, sem busca, o cliente mais recente aparece no topo (' + primeiro + ')');
check(/mais recentes de \d+ clientes/.test(await page.evaluate(() => document.querySelector('#overlayMn').innerText.replace(/\s+/g, ' '))), 'e o seletor avisa quantos clientes existem e que dá para buscar pelo nome');
await page.click('#overlayMn [data-mna="fechar"]');
// recarregar a página: também aparece
await page.reload(); await page.waitForTimeout(3500); await irAba('clientes');
check(/TESTE-EX Cliente da Minuta/.test(await page.evaluate(() => document.body.innerText)), 'depois de recarregar, o cliente continua na lista');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
