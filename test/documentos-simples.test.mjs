// Documentos simples (recibo de honorários, substabelecimento, declaração de residência, notificação extrajudicial): o servidor aceita os dados, o PDF sai no Chromium
// e o texto confere (valores por extenso, singular/plural, com e sem reserva de poderes, prazo por extenso, assinaturas, sem undefined/NaN/chaves).
// Use: node test/rodar.mjs documentos-simples   (grupo unitários; precisa do Chromium e do pdftotext). PRANCHAS=<pasta> grava os PDFs.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { montarHtml } from '../src/minutas/montar.js';
import { validarDados } from '../src/minutas.js';
import { DOCS } from './_documentos-simples.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
let falhas = 0; const check = (c, m) => { if (!c) { console.log('  FALHA ' + m); falhas++; } return c; };
const dir = process.env.PRANCHAS || join(tmpdir(), 'horus-docs-simples'); mkdirSync(dir, { recursive: true });
const b = await chromium.launch();
const T = {};
for (const [nome, [modelo, dados]] of Object.entries(DOCS)) {
  const e = validarDados(modelo, JSON.parse(JSON.stringify(dados))); check(!e, `${nome}: o servidor aceita os dados (${e})`);
  const p = await b.newPage(); await p.setContent(montarHtml(modelo, dados, {}, (x) => x, '')); await p.waitForSelector('body[data-pronto="1"]', { timeout: 20000 }).catch(() => check(false, `${nome}: a página não ficou pronta`));
  const f = join(dir, nome + '.pdf'); writeFileSync(f, await p.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })); await p.close();
  const pags = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }).split('\f').filter((x) => x.trim());
  const t = pags.join('\n').replace(/​/g, '').replace(/\s+/g, ' '); T[nome] = t;
  check(pags.length >= 1 && pags.length <= 3, `${nome}: número de páginas razoável (${pags.length})`);
  check(!/undefined|NaN|\[object|[{}]/.test(t), `${nome}: sem undefined, NaN ou chaves`);
}
await b.close();
const colado = (x) => x.replace(/\s+/g, '').toLowerCase();   // o PDF separa as versaletes e alguns números: compara sem espaços
const tem2 = (n, txt, m) => check(colado(T[n]).includes(colado(txt)), `${n}: ${m}`);
const tem = (n, re, m) => check(re.test(T[n]), `${n}: ${m}`);
// recibo
tem('recibo-pf', /RECIBO DE HONORÁRIOS ADVOCATÍCIOS/, 'título');
tem('recibo-pf', /R\$ 2\.333,33 \(dois mil trezentos e trinta e três reais e trinta e três centavos\)/, 'valor por extenso');
tem('recibo-pf', /da pagadora acima identificada/, 'concordância (pagadora)');
tem('recibo-pf', /via PIX no dia 1 de dezembro de 2026/, 'forma e data do pagamento');
tem2('recibo-pf', 'sócio proprietário da pessoa jurídica Lima Advogados', 'sociedade do advogado que recebe');
tem('recibo-pf', /quitação/, 'quitação');
tem('recibo-pj', /pessoa jurídica de direito privado, inscrita no CNPJ sob o n\.º 00\.000\.000\/0001-91/, 'pagadora pessoa jurídica');
tem('recibo-pj', /por transferência bancária/, 'forma por transferência');
tem2('recibo-pj', 'sócia proprietária da pessoa jurídica Souza Advocacia', 'advogada com sociedade própria (CNPJ de cada advogado)');
tem('recibo-pj', /22\.222\.222\/0001-22/, 'CNPJ da sociedade da advogada');
tem('recibo-casal', /Pagadores/, 'plural: pagadores');
tem('recibo-casal', /dos pagadores acima identificados/, 'plural masculino misto');
tem('recibo-casal', /em espécie/, 'forma em dinheiro');
// substabelecimento
tem('substabelecimento-com', /COM reserva de iguais poderes/, 'com reserva');
tem('substabelecimento-com', /continua a exercê-los concorrentemente/, 'efeito da reserva');
tem2('substabelecimento-com', 'nos autos n.º 0000123-45.2026.8.09.0004', 'autos');
tem('substabelecimento-com', /Substabelecente.*Substabelecido/, 'partes');
tem2('substabelecimento-com', 'procurador da Maria Aparecida', 'concordância (procurador da cliente)');
tem('substabelecimento-sem-externo', /SEM reserva de poderes/, 'sem reserva');
tem('substabelecimento-sem-externo', /ficam exonerados do encargo/, 'efeito da ausência de reserva (plural)');
tem('substabelecimento-sem-externo', /Substabelecentes.*Substabelecido(?!s)/, 'plural dos substabelecentes e singular do substabelecido');
tem2('substabelecimento-sem-externo', 'Carlos Eduardo Prado, brasileiro, casado, advogado inscrito na OAB/GO n.º 34567', 'advogado de fora qualificado');
tem('substabelecimento-sem-externo', /exclusivamente na audiência de instrução/, 'observação');
// residência
tem('residencia', /DECLARAÇÃO DE RESIDÊNCIA/, 'título');
tem('residencia', /Lei n\.º 7\.115\/83/, 'base legal');
tem('residencia', /resido e sou domiciliada na Rua das Flores/, 'endereço e concordância');
tem('residencia', /em nome de Roberto Prado \(cônjuge\)/, 'comprovante em nome de terceiro');
tem('residencia', /art\. 299 do Código Penal/, 'falsidade declarada');
// notificação
tem('notificacao-pf', /NOTIFICAÇÃO EXTRAJUDICIAL/, 'título');
tem('notificacao-pf', /prazo de 10 \(dez\) dias/, 'prazo por extenso');
tem('notificacao-pf', /Notificante NOTIFICA o Notificado/i, 'verbo no singular');
tem('notificacao-pf', /Desde agosto de 2026/, 'segundo parágrafo dos fatos');
tem('notificacao-pf', /por carta com aviso de recebimento e por WhatsApp/, 'via de envio');
tem('notificacao-pf', /Ciente em/, 'campo de ciência do notificado');
tem('notificacao-pj', /prazo de 05 \(cinco\) dias/, 'prazo de 5 dias');
tem('notificacao-pj', /neste ato representada por seus advogados/, 'pessoa jurídica feminina representada por advogados');
tem('notificacao-pj', /serão adotadas as medidas judiciais cabíveis/, 'consequência padrão quando em branco');
tem('notificacao-pj', /Hygor Lima.*Ana Beatriz Souza/, 'os dois advogados assinam');
console.log(`  ${Object.keys(DOCS).length} documentos conferidos`);
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
