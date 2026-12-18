// RG não é obrigatório: cliente sem RG (pessoa física ou representante de pessoa jurídica) passa na validação do servidor e a minuta sai sem a frase "portador do RG", sem vírgula sobrando.
// Use: node test/rodar.mjs rg-opcional   (grupo unitários; sem navegador)
import { montarHtml } from '../src/minutas/montar.js';
import { validarDados, PODERES_PADRAO } from '../src/minutas.js';
import { ADV1 } from './_documentos-simples.mjs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; return c; };
const pf = (rg) => ({ nome: 'Maria Aparecida dos Santos', nacionalidade: 'brasileira', estadoCivil: 'casada', profissao: 'produtora rural', sexo: 'F', ...(rg ? { rg } : {}), cpf: '529.982.247-25' });
const rep = (rg) => ({ nome: 'Carlos Eduardo Lima', cargo: 'sócio administrador', nacionalidade: 'brasileiro', estadoCivil: 'casado', profissao: 'empresário', sexo: 'M', ...(rg ? { rg } : {}), cpf: '123.456.789-09' });
const pj = (rg) => ({ tipo: 'pj', nome: 'A CONSTRUTORA LTDA.', cnpj: '00.000.000/0001-91', sede: 'Avenida Exemplo, n.º 100, Centro, Rio Verde-GO, CEP 75900-000', sexo: 'F', conjunta: false, representantes: [rep(rg)] });
const base = { data: '2026-12-05', local: 'Rio Verde', endereco: 'Fazenda Exemplo, n.º 10, Zona Rural, Rio Verde-GO, CEP 75900-000', poderes: PODERES_PADRAO.slice(), especial: '', objeto: '', outorgados: [ADV1()] };
const txt = (h) => h.replace(/<[^>]+>/g, '').replace(/​/g, '').replace(/\s+/g, ' ');
const casos = {
  'procuração PF': ['procuracao', (rg) => ({ ...base, outorgantes: [pf(rg)] })],
  'procuração PJ (representante)': ['procuracao', (rg) => ({ ...base, outorgantes: [pj(rg)] })],
  'declaração de residência': ['residencia', (rg) => ({ data: base.data, local: base.local, declarante: { ...pf(rg), endereco: base.endereco }, endereco: base.endereco })],
};
for (const [nome, [modelo, mk]] of Object.entries(casos)) {
  const sem = mk(''), com = mk('1234567 SSP/GO');
  check(!validarDados(modelo, JSON.parse(JSON.stringify(sem))), `${nome}: o servidor aceita sem RG`);
  const t = txt(montarHtml(modelo, sem, {}, (x) => x, ''));
  check(/inscrit[oa] no CPF/.test(t), `${nome}: sem RG, o CPF continua no texto`);
  check(!/do RG/.test(t) && !/portador/.test(t), `${nome}: sem RG, não aparece "portador do RG"`);
  check(!/,\s*,/.test(t) && !/undefined/.test(t), `${nome}: sem RG, sem vírgula sobrando nem "undefined"`);
  check(/do RG com o n\.º 1234567 SSP\/GO/.test(txt(montarHtml(modelo, com, {}, (x) => x, ''))), `${nome}: com RG, a frase continua igual`);
}
console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo'); process.exit(falhas ? 1 : 0);
