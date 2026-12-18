// Secretária: aba Atendimentos com as sub-abas Visitas e Relatório (sem Reuniões), "Registrar visita" sem "+", cartões, "Saiu", retorno, relatório do dia obrigatório (aviso na Central até enviar),
// menu sem as abas que ela não usa; proprietário vê as três sub-abas e só acompanha. Celular (390 px) e desktop. Só dados inventados.
// Grupo 'secretaria':  node test/rodar.mjs visitas-tela
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8826';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', sara: 'tok-sec-sara-0000000000000000000000008' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = async (q, m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[q], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const SHOT = async (p, nome) => { if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/vs-' + nome + '.png' }); };
const hojeLocal = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const limpar = async () => {
  for (const d of (await api('sara', 'GET', '/api/db/visitas')).j?.docs || []) if (/^TESTE-VIS /.test(d.data.nome)) await api('sara', 'DELETE', '/api/db/visitas/' + d.id);
  await api('sara', 'PUT', '/api/db/relatoriosVisitas/dia-' + hojeLocal(), { tipo: 'dia', data: hojeLocal(), total: 0, enviadoEm: '', enviadoPor: '' });
};
await limpar();
const idCli = (await api('dono', 'POST', '/api/db/clientes', { nome: 'TESTE-VIS Joana Pereira Lima', telefone: '(64) 98888-1111', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: new Date().toISOString() })).j?.id;

const br = await chromium.launch(); const erros = [];
for (const [vn, w, h, cel] of [['celular', 390, 844, true], ['desktop', 1280, 900, false]]) {
  console.log('\n══ ' + vn + ' ══');
  await limpar();
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel }); await ctx.addCookies([{ name: 'sessao', value: TOK.sara, url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\.|viacep/, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(2500);
  check(await p.evaluate(() => window.__papel) === 'secretaria', vn + ': entrou como secretária');

  // menu: o que ela abre e o que não abre
  const vis = await p.evaluate(() => { const o = {}; for (const t of ['processos', 'clientes', 'agenda', 'minutas', 'atendimentos', 'delegadas', 'publicacoes', 'peticoes', 'revisoes', 'passos', 'acordos', 'alvaras', 'atualizacao', 'financeiro']) { const e = document.querySelector('#drawer [data-tab="' + t + '"]'); o[t] = !!e && getComputedStyle(e).display !== 'none'; } return o; });
  for (const t of ['processos', 'clientes', 'agenda', 'minutas', 'atendimentos']) check(vis[t], vn + ': o menu da secretária tem ' + t);
  for (const t of ['publicacoes', 'peticoes', 'revisoes', 'passos', 'acordos', 'alvaras', 'atualizacao', 'financeiro']) check(!vis[t], vn + ': e não tem ' + t);
  check(await p.evaluate(() => (() => { const o = window.__horusTeste.ppItemAtencaoOk; return o({ origem: 'promessa' }) && o({ origem: 'visita' }) && o({ origem: 'upcoming', ehPrazo: false }) && !o({ origem: 'upcoming', ehPrazo: true }) && !o({ origem: 'pet' }) && !o({ origem: 'atend' }) && !o({ origem: 'revpar' }); })()), vn + ': a Central só mostra o que cabe à secretária');

  await p.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await p.waitForTimeout(500);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/vs-' + vn + '-inicio-cheio.png', fullPage: true });
  check(await p.locator('#inicioPrazos').isHidden(), vn + ': o Início da secretária não traz o cartão de prazos');
  check(/minutas/.test(await p.getAttribute('#buscaGlobalInput', 'placeholder')), vn + ': a busca geral fala de clientes, processos e minutas');
  await SHOT(p, vn + '-inicio');
  // a aba
  await p.evaluate(() => document.querySelector('#drawer [data-tab="atendimentos"]').click()); await p.waitForSelector('#atWrap .md-abas', { timeout: 15000 }); await p.waitForTimeout(800);
  const abas = await p.locator('#atWrap .md-abas button').allInnerTexts();
  check(abas.join('|') === 'Visitas|Relatório', vn + ': só as sub-abas Visitas e Relatório (' + abas.join('|') + ')');
  const bt = (await p.locator('#atWrap [data-vs="novo"]').innerText()).trim();
  check(bt === 'Registrar visita', vn + ': botão "Registrar visita" sem "+" (' + bt + ')');
  check(!(await p.locator('#atWrap [data-att="novo"]').count()), vn + ': sem o botão de gravar reunião');

  // registrar (cliente do cadastro: telefone vem sozinho)
  await p.click('#atWrap [data-vs="novo"]'); await p.waitForSelector('#overlayVs.show #vsNome');
  relatar(check, vn + ': layout da folha Registrar visita', await auditar(p, '#overlayVs .modal', { celular: cel }));
  await SHOT(p, vn + '-folha-vazia');
  await p.fill('#vsNome', 'TESTE-VIS Joana Pereira Lima'); await p.dispatchEvent('#vsNome', 'change'); await p.waitForTimeout(300);
  check((await p.inputValue('#vsTel')) === '(64) 98888-1111', vn + ': telefone do cliente cadastrado preenchido sozinho');
  await p.click('#overlayVs [data-vs="motivo"][data-v="Pagamento"]');
  const nomesProc = await p.locator('#vsProc option').allInnerTexts(); check(nomesProc.includes('Secretária'), vn + ': lista de "quem procurou" tem opções');
  await p.selectOption('#vsProc', 'Secretária'); await p.click('#overlayVs [data-vs="salvar"]'); await p.waitForTimeout(1200);
  check(!(await p.locator('#overlayVs.show').count()), vn + ': a folha fecha ao salvar');
  check(/TESTE-VIS Joana Pereira Lima/.test(await p.locator('#atWrap').innerText()), vn + ': a visita aparece na lista');
  check(/Pagamento/.test(await p.locator('#atWrap .vs-card').first().innerText()), vn + ': com o motivo');
  let kp = await p.locator('#atWrap .vs-kpis b').allInnerTexts(); check(kp.join(',') === '1,1,0', vn + ': Hoje 1 · Aqui agora 1 · A retornar 0 (' + kp + ')');
  const saved = (await api('sara', 'GET', '/api/db/visitas')).j.docs.find((d) => /TESTE-VIS Joana/.test(d.data.nome));
  check(!!saved && saved.data.clienteId === idCli && saved.data.motivo === 'Pagamento' && saved.data.procurou === 'Secretária' && !!saved.data.criadoPor, vn + ': gravou no servidor, ligada ao cliente e com quem registrou');

  // saída
  await p.click('#atWrap [data-vs="saiu"]'); await p.waitForTimeout(1000);
  kp = await p.locator('#atWrap .vs-kpis b').allInnerTexts(); check(kp[1] === '0', vn + ': depois de "Saiu", ninguém mais aqui agora');

  // segunda visita: novo contato, com retorno
  await p.click('#atWrap [data-vs="novo"]'); await p.waitForSelector('#overlayVs.show #vsNome');
  await p.fill('#vsNome', 'TESTE-VIS Carlos Sem Cadastro'); await p.fill('#vsTel', '(64) 97777-2222'); await p.click('#overlayVs [data-vs="tipo"][data-v="novo"]');
  await p.click('#overlayVs [data-vs="motivo"][data-v="Quer abrir uma causa"]'); await p.check('#vsRet'); await p.waitForSelector('#vsRetAte');
  await p.click('#overlayVs [data-vs="salvar"]'); await p.waitForTimeout(1200);
  kp = await p.locator('#atWrap .vs-kpis b').allInnerTexts(); check(kp.join(',') === '2,1,1', vn + ': 2 hoje · 1 aqui · 1 a retornar (' + kp + ')');
  check((await p.locator('#atWrap a.vs-tel[href="tel:64977772222"]').count()) === 1, vn + ': o telefone é um link para ligar');
  await SHOT(p, vn + '-visitas');
  relatar(check, vn + ': layout da aba Visitas', await auditar(p, '#bodyAtendimentos', { celular: cel }));
  await p.click('#atWrap [data-vs="filtro"][data-v="retornar"]'); await p.waitForTimeout(300);
  check((await p.locator('#atWrap .vs-card').count()) === 1, vn + ': filtro "A retornar" mostra só quem precisa de retorno');
  await p.click('#atWrap [data-vs="retfeito"]'); await p.waitForTimeout(1000);
  kp = await p.locator('#atWrap .vs-kpis b').allInnerTexts(); check(kp[2] === '0', vn + ': "Retorno feito" zera os retornos');
  await p.click('#atWrap [data-vs="filtro"][data-v="hoje"]');

  // relatório do dia: aviso na Central até enviar (relógio e dia útil forçados na página)
  await p.evaluate(() => { window.__horusTeste.vsForcar('00:00', true); window.__horusTeste.renderPainelAtencao(); });
  check(/Relatório de visitas de hoje não foi enviado/.test(await p.locator('#atencaoLista').innerText()), vn + ': Central avisa que o relatório do dia não foi enviado');
  await p.evaluate(() => document.querySelector('#drawer [data-tab="atendimentos"]').click()); await p.click('#atWrap .md-abas button:has-text("Relatório")'); await p.waitForTimeout(500);
  await SHOT(p, vn + '-relatorio');
  relatar(check, vn + ': layout da aba Relatório', await auditar(p, '#bodyAtendimentos', { celular: cel }));
  check(/Ainda não enviado/.test(await p.locator('#atWrap').innerText()), vn + ': mostra que ainda não foi enviado');
  await p.click('#atWrap [data-vs="rel-ver"][data-v="dia"]'); await p.waitForSelector('#overlayRpt.show'); await p.waitForTimeout(400);
  const folha = await p.locator('#rptFolha').innerText();
  check(/Relatório de visitas/.test(folha) && !/Murilo/.test(folha) && /TESTE-VIS Joana/.test(folha) && /TESTE-VIS Carlos/.test(folha) && /\(64\) 97777-2222/.test(folha), vn + ': a folha do relatório traz as visitas e o telefone, sem nome de advogado no título');
  await p.click('#rptX'); await p.waitForTimeout(300);
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: async () => { }, configurable: true }); });
  await p.click('#atWrap [data-vs="enviar"]'); await p.waitForTimeout(1500);
  check(/Enviado às/.test(await p.locator('#atWrap').innerText()), vn + ': depois de enviar, mostra "Enviado às…"');
  const rel = (await api('dono', 'GET', '/api/db/relatoriosVisitas')).j; const rd = ((rel && rel.docs) || []).filter((d) => d.id === 'dia-' + hojeLocal()).map((d) => d.data)[0];
  check(!!rd && !!rd.enviadoEm && rd.total === 2, vn + ': o servidor guardou o envio (2 visitas)');
  await p.evaluate(() => window.__horusTeste.renderPainelAtencao());
  check(!(await p.locator('#atencaoSection').isVisible()) || !/Relatório de visitas de hoje/.test(await p.locator('#atencaoLista').innerText()), vn + ': o aviso some da Central depois de enviar');
  // semanal opcional
  await p.click('#atWrap [data-vs="rel-ver"][data-v="semana"]'); await p.waitForSelector('#overlayRpt.show'); await p.waitForTimeout(300);
  check(/TESTE-VIS Joana/.test(await p.locator('#rptFolha').innerText()), vn + ': relatório da semana (opcional) abre com as visitas');
  await p.click('#rptX');
  await ctx.close();
}

// proprietário: as três sub-abas, só acompanha
{
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push('dono: ' + e.message)); await p.route(/fonts\.|viacep/, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('#drawer [data-tab="atendimentos"]').click()); await p.waitForSelector('#atWrap .md-abas', { timeout: 15000 });
  const abas = await p.locator('#atWrap .md-abas button').allInnerTexts(); check(abas.join('|') === 'Reuniões|Visitas|Relatório', 'proprietário: três sub-abas (' + abas.join('|') + ')');
  await p.click('#atWrap .md-abas button:has-text("Visitas")'); await p.waitForTimeout(1200);
  check(/TESTE-VIS Joana/.test(await p.locator('#atWrap').innerText()) && !(await p.locator('#atWrap [data-vs="novo"]').count()), 'proprietário: vê as visitas e não tem o botão de registrar');
  await ctx.close();
}
await limpar(); await br.close();
if (erros.length) { console.log('erros de página:', erros.slice(0, 5)); falhas++; }
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
