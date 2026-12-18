// Ficha do cliente em abas (como a ficha do processo): cabeçalho (origem, contatos, botões, 3 números), barra de abas (Resumo, Honorários, Processos, Minutas, Atendimentos, Cobrança, Dados, Histórico),
// um assunto por aba, a aba escolhida continua depois de gravar algo, menu "⋯" e layout de cada aba no celular (390), tablet (768) e desktop (1280).
// Grupo 'principal':  node test/rodar.mjs ficha-cliente-abas
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.94' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86400000).toISOString().slice(0, 10);
const agora = new Date().toISOString();
const limpar = async () => {
  for (const c of ['minutas', 'atendimentos']) for (const d of (c === 'atendimentos' ? (await api('GET', '/api/atendimentos')).j.itens : (await api('GET', '/api/db/minutas')).j.docs) || []) { if (c === 'atendimentos' ? /TESTE-FA /.test(d.titulo || '') : /TESTE-FA /.test((d.data || {}).clienteNome || '')) await api('DELETE', c === 'atendimentos' ? '/api/atendimentos/' + d.id : '/api/db/minutas/' + d.id); }
  for (const c of ['casos', 'clientes']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-FA /.test(d.data.cliente || d.data.nome || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
const qual = { sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'casado', profissao: 'comerciante', cpf: '529.982.247-25', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Fazenda Exemplo', numero: 's/n', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' };
const NOME = 'TESTE-FA Maria Aparecida dos Santos Oliveira da Silva';
const idC = (await api('POST', '/api/db/clientes', { nome: NOME, telefone: '(64) 99999-0000', email: 'maria.aparecida@exemplo.com.br', pagador: 'cliente', obs: 'Cliente antiga, prefere WhatsApp.', arquivado: false, criadoEm: agora, atualizadoEm: agora, qual,
  notas: [{ id: 'n1', data: agora, texto: 'Ligou dizendo que paga na sexta', canal: 'ligacao' }], promessas: [{ id: 'p1', data: dia(-10), obs: 'pix até sexta', cumprida: false, criadoEm: agora }], cobrancas: [{ id: 'c1', data: dia(-5), valor: 2000, canal: 'whatsapp' }] })).j.id;
const caso = (extra) => ({ tipo: 'inicial', cliente: NOME, clienteIds: [idC], numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora, ...extra });
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação de Cobrança contra o Banco X', valorHonorarios: 6000, formaPagamento: 'parcelado', avista: null, parcelas: [{ numero: 1, valor: 2000, data: dia(-40), pago: true, dataRecebimento: dia(-40) }, { numero: 2, valor: 2000, data: dia(-12), pago: false }, { numero: 3, valor: 2000, data: dia(30), pago: false }] }));
const idCt = (await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação de Rescisão Contratual', valorHonorarios: 4000, formaPagamento: 'avista', avista: { data: dia(60), pago: false }, parcelas: null, doProcesso: true, contrato: true, minutaId: 'fa-m1' }))).j.id;
const mk = (id, extra) => api('PUT', '/api/db/minutas/' + id, { cid: idC, clienteNome: NOME, outros: [], outrosNomes: [], modelo: 'contrato', titulo: 'Contrato de honorários', processo: '', atendimentoId: '', f: { data: dia(0), acao: 'Ação de Rescisão Contratual' }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: agora, atualizadoEm: agora, geradoEm: agora, geradas: 1, ...extra });
await mk('fa-m1', {}); await mk('fa-m2', { f: { data: dia(0), acao: 'Ação sem cadastro de honorários' } });
await api('POST', '/api/db/minutas/fa-m3', {}).catch(() => { });
await api('PUT', '/api/db/minutas/fa-m3', { cid: idC, clienteNome: NOME, outros: [], outrosNomes: [], modelo: 'procuracao', titulo: 'Procuração', processo: '', atendimentoId: '', f: { data: dia(0) }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: agora, atualizadoEm: agora, geradoEm: agora, geradas: 1 });
await api('POST', '/api/atendimentos', { titulo: 'TESTE-FA Consulta sobre o contrato', clienteId: idC });

const br = await chromium.launch(); const erros = [];
const VIEWS = [['celular', 390, 844, true], ['tablet', 768, 1024, false], ['desktop', 1280, 900, false]];
const ABAS = [['resumo', 'Resumo'], ['hon', 'Honorários'], ['notas', 'Notas fiscais'], ['proc', 'Processos'], ['doc', 'Documentos'], ['atend', 'Atendimentos'], ['cobr', 'Cobrança'], ['dados', 'Dados']];   // sem a aba Histórico: a linha do tempo mora no Resumo
for (const [vn, w, h, cel] of VIEWS) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, x => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.fill('input[name=senha]', SENHA); await p.click('button[type=submit]'); await p.waitForTimeout(3500);
  const foto = async (n) => { if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/fc-' + vn + '-' + n + '.png' }); };
  const txt = (s) => p.locator(s).innerText().then(x => x.replace(/\s+/g, ' '));
  await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idC); await p.waitForTimeout(1800);
  const R = '#overlayClientePerfil .modal';
  if (vn === 'celular') {
    // cabeçalho e números
    const cab = await txt('#perfilBody .pf-cab'), ac = await txt('#perfilBody .pf-acts');
    check(/Cliente próprio/.test(cab) && /99999-0000/.test(cab) && /maria\.aparecida@exemplo\.com\.br/.test(cab), 'o cabeçalho mostra a origem e os contatos (WhatsApp e e-mail)');
    check(await p.locator('#perfilBody .pf-acts [data-pf="baixa"]').count() === 1 && await p.locator('#perfilBody .pf-acts [data-pf="minuta"]').count() === 1 && await p.locator('#perfilBody .pf-acts [data-pf="cobrar"]').count() === 1 && await p.locator('#perfilBody .pf-acts .pf-mais').count() === 1 && /Registrar pagamento/.test(ac), 'botões do cabeçalho: Registrar pagamento, Gerar minuta, Cobrar e "⋯"');
    const kp = await txt('#perfilBody .pr-kpis');
    check(/A receber/i.test(kp) && /Em atraso/i.test(kp) && /Próx\. vencimento/i.test(kp), 'três números no cabeçalho: a receber, em atraso e próximo vencimento');
    const dd = dia(30).slice(8, 10) + '/' + dia(30).slice(5, 7);
    check(/R\$\s?8\.000,00/.test(kp) && /R\$\s?2\.000,00 há 12 dias/.test(kp) && kp.includes(dd), 'a receber R$ 8.000,00 (inclui o contrato), em atraso R$ 2.000,00 há 12 dias e o próximo vencimento é ' + dd + ': ' + kp);
    const abas = await p.locator('#pfAbas [role=tab]').allInnerTexts();
    check(abas.length === 8 && !abas.some(x => /Hist/i.test(x)) && ABAS.every((a, i) => abas[i].replace(/\s+/g, ' ').startsWith(a[1])), 'a barra tem as 8 abas na ordem combinada (sem Histórico, com Notas fiscais): ' + abas.map(x => x.replace(/\s+/g, ' ')).join(' | '));
    check(await p.locator('#perfilBody .prp.on').count() === 1 && await p.locator('#perfilBody .prp.on[data-pn="resumo"]').count() === 1, 'abre na aba Resumo, com um painel só à vista');
    const res = await txt('#perfilBody .prp.on');
    check(/Precisa de atenção/.test(res) && /em atraso/.test(res) && /promessa de pagamento vencida/.test(res) && /sem os honorários cadastrados/.test(res), 'Resumo: "Precisa de atenção" lista o atraso, a promessa vencida e o contrato sem honorários cadastrados');
    check(/Próximos passos/i.test(res) && /Parcela 3\/3|Parcela 2\/3/.test(res) && /Linha do tempo recente/i.test(res), 'Resumo: próximos passos (parcelas) e linha do tempo recente');
    // cada aba mostra o seu assunto
    const confere = async (k, rot, re) => { await p.click('#perfilBody [data-pf="aba"][data-v="' + k + '"]'); await p.waitForTimeout(350); const vis = await p.locator('#perfilBody .prp.on').count() === 1 && await p.locator('#perfilBody .prp.on[data-pn="' + k + '"]').count() === 1; const t = await txt('#perfilBody .prp.on'); check(vis && re.test(t), 'aba ' + rot + ': ' + re); };
    await confere('hon', 'Honorários', /Contratado/i); check(await p.locator('#perfilBody .prp.on .hn-card').count() === 2, 'Honorários: dois cartões (a Inicial e o contrato)');
    check(/Pagamentos recebidos/i.test(await txt('#perfilBody .prp.on')), 'Honorários: pagamentos recebidos junto');
    await confere('proc', 'Processos', /Processos e atos/i);
    await confere('doc', 'Documentos', /Minutas \(3\)/); check(await p.locator('#perfilBody .prp.on [data-mnt="abrir"]').count() >= 3, 'Minutas: as 3 minutas, com Abrir');
    await confere('atend', 'Atendimentos', /Atendimentos \(1\)/);
    await confere('cobr', 'Cobrança', /pix até sexta/); check(/WhatsApp/.test(await txt('#perfilBody .prp.on')), 'Cobrança: histórico de cobranças (WhatsApp)');
    await confere('dados', 'Dados', /CPF/); check(/529\.982\.247-25/.test(await txt('#perfilBody .prp.on')) && await p.locator('#perfilBody .prp.on [data-pf="editar"]').count() >= 1, 'Dados: a qualificação e "Editar cadastro"');
    await confere('notas', 'Notas fiscais', /Notas fiscais deste cliente/i); check(await p.locator('#perfilBody .prp.on [data-nf="avcliente"]').count() === 1 && /Emitir nova nota para este cliente/i.test(await txt('#perfilBody .prp.on')), 'Notas fiscais: botão "Emitir nova nota para este cliente"');
    await p.click('#perfilBody [data-pf="aba"][data-v="resumo"]'); await p.waitForTimeout(300);
    check(await p.locator('#perfilBody .prp.on [data-pf="linha"]').count() === 1 && /Expandir a linha do tempo/i.test(await txt('#perfilBody .prp.on')) && /Anotações/i.test(await txt('#perfilBody .prp.on')) && /Ligou dizendo que paga na sexta/.test(await txt('#perfilBody .prp.on')), 'Resumo: linha do tempo recolhida com "Expandir a linha do tempo" e as anotações no fim');
    // gravar algo mantém a aba
    await p.fill('#pfNota', 'Anotação feita pelo teste'); await p.click('#perfilBody [data-pf="nota-add"]'); await p.waitForTimeout(1500);
    check(await p.locator('#perfilBody .prp.on[data-pn="resumo"]').count() === 1 && /Anotação feita pelo teste/.test(await txt('#perfilBody .prp.on')), 'adicionar uma anotação mantém a aba Resumo aberta');
    // menu ⋯
    await p.click('#perfilBody .pf-mais summary'); await p.waitForTimeout(300);
    const mn = await txt('#perfilBody .pf-menu');
    check(/Editar cadastro/.test(mn) && /Relatório de processos deste cliente/.test(mn), 'o menu "⋯" tem Editar cadastro e o Relatório de processos');
    await p.click('#perfilBody .pf-menu [data-pf="editar"]'); await p.waitForTimeout(900);
    check(await p.evaluate(() => document.getElementById('overlayClienteEdit').classList.contains('show')), '"Editar cadastro" abre o cadastro do cliente');
    await p.evaluate(() => document.getElementById('overlayClienteEdit').classList.remove('show'));
    // reabrir volta ao Resumo
    await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idC); await p.waitForTimeout(900);
    check(await p.locator('#perfilBody .prp.on[data-pn="resumo"]').count() === 1, 'reabrir a ficha volta para o Resumo');
  }
  // layout de cada aba
  for (const [k, rot] of ABAS) {
    await p.click('#perfilBody [data-pf="aba"][data-v="' + k + '"]'); await p.waitForTimeout(500);
    await foto(k); relatar(check, vn + ': layout da aba ' + rot, await auditar(p, R, { celular: cel }));
  }
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
