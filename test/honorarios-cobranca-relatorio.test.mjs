// Fase E: "Cobrar" dentro de cada cartão de honorário (cobra só aquele registro) e relatório de honorários em PDF/impressão por cliente.
// Grupo 'principal':  node test/rodar.mjs honorarios-cobranca-relatorio
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.96' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86400000).toISOString().slice(0, 10);
const agora = new Date().toISOString();
const limpar = async () => { for (const c of ['casos', 'clientes']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-HC /.test(d.data.cliente || d.data.nome || '')) await api('DELETE', '/api/db/' + c + '/' + d.id); };
await limpar();
const NOME = 'TESTE-HC Maria Aparecida';
const idC = (await api('POST', '/api/db/clientes', { nome: NOME, telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [] })).j.id;
const caso = (extra) => ({ tipo: 'inicial', cliente: NOME, clienteIds: [idC], numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora, ...extra });
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação de Cobrança contra o Banco X', valorHonorarios: 6000, formaPagamento: 'parcelado', avista: null, parcelas: [{ numero: 1, valor: 2000, data: dia(-40), pago: true, dataRecebimento: dia(-40) }, { numero: 2, valor: 2000, data: dia(-5), pago: false }, { numero: 3, valor: 2000, data: dia(30), pago: false }] }));
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação de Rescisão Contratual', valorHonorarios: 4000, formaPagamento: 'avista', avista: { data: dia(-3), pago: false }, parcelas: null, doProcesso: true, contrato: true, minutaId: 'hc-m1' }));
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação H quitada', valorHonorarios: 1500, formaPagamento: 'avista', avista: { data: dia(-60), pago: true, dataRecebimento: dia(-58) }, parcelas: null }));

const br = await chromium.launch(); const erros = [];
for (const [vn, w, h, cel] of [['celular', 390, 844, true], ['desktop', 1280, 900, false]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\.|viacep/, x => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.fill('input[name=senha]', SENHA); await p.click('button[type=submit]'); await p.waitForTimeout(3800);
  const txt = (s) => p.locator(s).innerText().then(x => x.replace(/\s+/g, ' '));
  const abrirHon = async () => { await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show'))); await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idC); await p.waitForTimeout(1000); await p.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await p.waitForTimeout(400); };
  await abrirHon();
  if (vn === 'celular') {
    check(await p.locator('#perfilBody .hn-card [data-pf="doccobrar"]').count() === 2, 'os cartões com valor a receber têm o botão "Cobrar" (o quitado não tem)');
    // cobrar só o contrato
    await p.locator('#perfilBody .hn-card:has-text("Rescisão") [data-pf="doccobrar"]').click(); await p.waitForTimeout(1200);
    const t1 = await p.inputValue('#relMuriloTexto');
    check(await p.evaluate(() => document.getElementById('overlayRelMurilo').classList.contains('show')), '"Cobrar" abre a cobrança do cliente');
    check(/4\.000,00/.test(t1) && !/2\.000,00/.test(t1), 'a mensagem cobra só o contrato (R$ 4.000,00), sem a parcela atrasada da outra Inicial');
    // cobrar só a Inicial
    await abrirHon(); await p.locator('#perfilBody .hn-card:has-text("Ação de Cobrança") [data-pf="doccobrar"]').click(); await p.waitForTimeout(1200);
    const t2 = await p.inputValue('#relMuriloTexto');
    check(/2\.000,00/.test(t2) && !/4\.000,00/.test(t2), 'cobrar a Inicial leva só a parcela dela (R$ 2.000,00)');
    // cobrar o cliente inteiro (botão do cabeçalho) continua levando tudo
    await abrirHon(); await p.click('#perfilBody .pf-acts [data-pf="cobrar"]'); await p.waitForTimeout(1200);
    const t3 = await p.inputValue('#relMuriloTexto');
    check(/2\.000,00/.test(t3) && /4\.000,00/.test(t3), 'o "Cobrar" do cabeçalho continua cobrando tudo (R$ 2.000,00 e R$ 4.000,00)');
    // relatório
    await abrirHon(); await p.click('#perfilBody .prp.on [data-pf="relfin"]'); await p.waitForTimeout(900);
    check(await p.evaluate(() => document.getElementById('overlayRpt').classList.contains('show')), '"Relatório de honorários" abre o relatório do cliente');
    const rel = await txt('#rptFolha');
    check(/Relatório de honorários: TESTE-HC Maria Aparecida/.test(rel) && /R\$\s?11\.500,00/.test(rel) && /R\$\s?3\.500,00/.test(rel) && /R\$\s?6\.000,00/.test(rel), 'o resumo traz contratado R$ 11.500,00, recebido R$ 3.500,00 e a receber R$ 6.000,00 (' + rel.slice(0, 260) + ')');
    check(/Ação de Cobrança contra o Banco X/.test(rel) && /Contrato · Ação de Rescisão Contratual/i.test(rel) && /Ação H quitada/.test(rel), 'lista os três registros (Inicial, contrato e a quitada)');
    check(/Pago/.test(rel) && /Em atraso há 5 dias/.test(rel) && /Em atraso há 3 dias/.test(rel) && /A vencer/.test(rel), 'cada parcela com a situação: Pago, Em atraso há 5 dias, Em atraso há 3 dias, A vencer');
    check(/ · R\$\s?2\.000,00/.test(rel), 'mostra quando cada pagamento foi recebido');
    await p.selectOption('#rptop_quais', 'abertos'); await p.waitForTimeout(500);
    const rel2 = await txt('#rptFolha');
    check(!/Ação H quitada/.test(rel2) && /Ação de Rescisão/.test(rel2), '"Só o que falta receber" tira o registro quitado');
    await relatar(check, vn + ': layout do relatório', await auditar(p, '#overlayRpt .rpt-modal, #overlayRpt .modal', { celular: cel, ignorar: ['.rpt-folha table', '.rpt-folha table *'] }));
  } else {
    await p.click('#perfilBody .prp.on [data-pf="relfin"]'); await p.waitForTimeout(900);
    check(/R\$\s?11\.500,00/.test(await txt('#rptFolha')), 'no desktop o relatório também abre com os totais');
  }
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
