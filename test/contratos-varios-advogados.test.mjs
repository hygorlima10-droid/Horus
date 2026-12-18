// Contrato de honorários com MAIS DE UM advogado contratado (cada um com a sua sociedade e o seu CNPJ): a qualificação lista todos, "a CONTRATADA" vira "as CONTRATADAS" com os verbos
// concordando, a chave Pix é de quem foi escolhido, todas as assinaturas aparecem (com a imagem de cada advogado) e o PDF não desformata (páginas, assinaturas juntas, nada cortado).
// Use: node test/rodar.mjs contratos-varios-advogados   (grupo unitários; Chromium e pdftotext). PRANCHAS=<pasta> grava os PDFs; FULL=1 gera PDF de todas as combinações.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { montarHtml, prepararDados } from '../src/minutas/montar.js';
import { blocosContrato } from '../src/minutas/contrato.js';
import { validarDados } from '../src/minutas.js';
import { dadosContratoN, contratadosN } from './_contratos-matriz.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
let falhas = 0; const check = (c, m) => { if (!c) { console.log('  FALHA ' + m); falhas++; } return c; };
const texto = (h) => h.replace(/\u200b/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const CASOS = [['fixo', 'pix'], ['fixo_exito', 'cartao'], ['exito', 'boleto'], ['desfecho', 'boleto'], ['fixo_no_exito', 'boleto']];
let total = 0;
for (const n of [1, 2, 3, 4]) for (const partes of ['uma', 'casal', 'quatro', 'pj']) for (const [modalidade, pagamento] of CASOS) {
  const pixTitular = n > 1 ? n - 1 : undefined, nome = `${n} adv/${partes}/${modalidade}/${pagamento}`; total++;
  const dados = dadosContratoN({ partes, modalidade, pagamento, parcelas: 3, contratados: n, pixTitular, comImagem: true });
  const ev = validarDados('contrato', JSON.parse(JSON.stringify(dados))); if (!check(!ev, `${nome}: o servidor aceita os dados (${ev})`)) continue;
  const html = blocosContrato(prepararDados('contrato', dados)), t = texto(html), tl = t.toLowerCase(), cs = contratadosN(n);   // os nomes saem em versaletes: compara sem diferenciar maiúsculas
  check(!/undefined|NaN|\[object|[{}]|§DESP§/.test(t), `${nome}: sem undefined, NaN ou chaves`);
  for (const c of cs) check(tl.includes(c.sociedade.nome.toLowerCase()) && t.includes(c.sociedade.cnpj) && tl.includes(c.titular.nome.toLowerCase()), `${nome}: qualifica ${c.titular.nome} com ${c.sociedade.nome} e o CNPJ ${c.sociedade.cnpj}`);
  if (n > 1) {
    check(/Contratadas/.test(t) && !/CONTRATADA(?!S)/.test(t), `${nome}: plural "CONTRATADAS" em todo o texto, sem "CONTRATADA" sobrando`);
    check(/As CONTRATADAS deverão praticar/.test(t) && !/CONTRATADAS deverá /.test(t) && /As CONTRATADAS devem realizar/.test(t), `${nome}: verbos no plural`);
    check(/pelas CONTRATADAS/.test(t) || /às CONTRATADAS/.test(t), `${nome}: artigos no plural`);
    if (pagamento === 'boleto' && (modalidade === 'fixo' || modalidade === 'fixo_exito')) check(/emitido pelas CONTRATADAS/.test(t) && /as CONTRATADAS promovam/.test(t), `${nome}: boleto emitido pelas CONTRATADAS`);
    if (pagamento === 'pix') check(t.includes(`de titularidade de ${cs[n - 1].sociedade.nome}`) && !t.includes(`de titularidade de ${cs[0].sociedade.nome}`) , `${nome}: a chave Pix é da sociedade escolhida`);
    check(/não solicitam pagamentos/.test(t) && /objetivam/.test(t), `${nome}: demais verbos no plural`);
  } else check(/CONTRATADA(?!S)/.test(t) && !/CONTRATADAS/.test(t), `${nome}: um só advogado continua no singular`);
  check((html.match(/class="sig-img"/g) || []).length === n, `${nome}: uma imagem de assinatura por advogado (${(html.match(/class="sig-img"/g) || []).length})`);
  for (const c of cs) check(t.includes(`OAB/GO n.º ${c.titular.oab.numero}`), `${nome}: assinatura de ${c.titular.nome} com a OAB`);
  const nums = [...html.matchAll(/<b class="num">(\d+)\.<\/b>/g)].map((x) => Number(x[1])); check(nums.every((x, i) => x === i + 1), `${nome}: numeração contínua`);
}
console.log(`  ${total} combinações conferidas no texto`);
// o servidor ainda aceita o formato antigo (um só "contratado") e recusa listas vazias ou grandes demais
{ const d = dadosContratoN({ contratados: 1 }); d.contratado = d.contratados[0]; delete d.contratados; check(!validarDados('contrato', d), 'formato antigo (um só "contratado") continua aceito'); }
check(validarDados('contrato', (() => { const d = dadosContratoN({ contratados: 1 }); d.contratados = []; return d; })()), 'lista vazia de contratados é recusada');
check(validarDados('contrato', (() => { const d = dadosContratoN({ contratados: 4 }); d.contratados.push(d.contratados[0]); return d; })()), 'mais de quatro contratados é recusado');
check(validarDados('contrato', (() => { const d = dadosContratoN({ contratados: 2 }); delete d.contratados[1].sociedade; return d; })()), 'advogado sem sociedade é recusado');
check(validarDados('contrato', (() => { const d = dadosContratoN({ contratados: 2, pagamento: 'pix', pixTitular: 5 }); return d; })()), 'Pix de quem não é contratado é recusado');

// PDF no navegador
const dir = process.env.PRANCHAS || join(tmpdir(), 'horus-varios-adv'); mkdirSync(dir, { recursive: true });
const b = await chromium.launch();
const amostras = [];
for (const [n, partes, [m, f]] of [[2, 'uma', CASOS[0]], [2, 'casal', CASOS[1]], [2, 'pj', CASOS[2]], [3, 'quatro', CASOS[3]], [4, 'uma', CASOS[4]], [4, 'quatro', CASOS[0]], [4, 'pj', CASOS[1]], [4, 'casal', CASOS[3]]]) amostras.push({ n, partes, m, f });
if (process.env.FULL) for (const n of [2, 3, 4]) for (const partes of ['uma', 'casal', 'quatro', 'pj']) for (const [m, f] of CASOS) amostras.push({ n, partes, m, f });
for (const a of amostras) {
  const nome = `${a.n}adv-${a.partes}-${a.m}-${a.f}`, dados = dadosContratoN({ partes: a.partes, modalidade: a.m, pagamento: a.f, parcelas: 3, contratados: a.n, pixTitular: a.n - 1, comImagem: true });
  const p = await b.newPage(); await p.setContent(montarHtml('contrato', dados, {}, (x) => x, '')); await p.waitForSelector('body[data-pronto="1"]', { timeout: 30000 }).catch(() => check(false, `${nome}: a página não ficou pronta`));
  const f = join(dir, 'contrato-' + nome + '.pdf'); writeFileSync(f, await p.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })); await p.close();
  const pags = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }).split('\f').filter((x) => x.trim());
  const t = pags.join('\n').replace(/​/g, ''), tc = t.replace(/\s+/g, '');
  check(pags.length >= 5 && pags.length <= 12, `PDF ${nome}: número de páginas razoável (${pags.length})`);
  check(!/undefined|NaN|\[object|[{}]/.test(t), `PDF ${nome}: sem undefined, NaN ou chaves`);
  const ult = pags[pags.length - 1].replace(/\s+/g, ' '), pen = (pags[pags.length - 2] || '').replace(/\s+/g, ' ');
  const cs = contratadosN(a.n);
  for (const c of cs) check(tc.includes(c.titular.nome.replace(/\s+/g, '')) && tc.includes(`OAB/GOn.º${c.titular.oab.numero}`), `PDF ${nome}: ${c.titular.nome} e a OAB aparecem`);
  const fim = (pen + ' ' + ult);
  check(cs.every((c) => fim.replace(/\s+/g, '').includes(`OAB/GOn.º${c.titular.oab.numero}`)), `PDF ${nome}: as assinaturas dos advogados ficam nas duas últimas páginas`);
  check(/Contratante/.test(ult), `PDF ${nome}: as linhas das partes ficam na última página`);
  check(ult.length > 120, `PDF ${nome}: a última página não fica quase vazia (${ult.length} letras)`);
  const vazias = pags.slice(0, -2).map((x, k) => [k + 1, x.replace(/\s+/g, '').length]).filter(([k, len]) => k > 1 && len < 1200);
  check(!vazias.length, `PDF ${nome}: nenhuma página (fora a última) fica quase vazia (${JSON.stringify(vazias)})`);
  check(/Contratadas/.test(t) === (a.n > 1), `PDF ${nome}: título "Contratadas" só no plural`);
}
console.log(`  ${amostras.length} PDFs conferidos no navegador`);
await b.close();
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
