/* As partes de uma minuta (outorgantes, contratantes, declarante): pessoa física ou jurídica.
   Pessoa física: { tipo?: 'pf', nome, nacionalidade, estadoCivil, profissao, sexo, rg, cpf, endereco? }
   Pessoa jurídica: { tipo: 'pj', nome (razão social), cnpj, sede, sexo ('F' = "a empresa/cooperativa"; 'M' = "o sindicato/banco": só concorda o texto),
                      conjunta (os representantes agem em conjunto), representantes: [{ cargo, nome, nacionalidade, estadoCivil, profissao, sexo, rg, cpf, endereco? }] }
   O texto de cada parte é montado aqui para os quatro modelos; `e` diz o estilo do modelo: { nome: (s) => html do nome, txt: (s) => html do texto }. */
export const ehPJ = (p) => !!p && p.tipo === 'pj';
const fem = (p) => p.sexo === 'F';
const art = (p, m, f) => (fem(p) ? f : m);

/* pessoa física sem o endereço: "Fulano, brasileiro, casado, …, portador do RG com o n.º …, inscrito no CPF sob o n.º …" */
export const qualPF = (p, e) => e.nome(p.nome) + e.txt(`, ${[p.nacionalidade, p.estadoCivil, p.profissao].filter(Boolean).join(', ')}${p.rg ? `, portador${art(p, '', 'a')} do RG com o n.º ${p.rg}` : ''}, inscrit${art(p, 'o', 'a')} no CPF sob o n.º ${p.cpf}`);
const resid = (p, end) => `, residente e domiciliad${art(p, 'o', 'a')} na ${end}`;

/* pessoa jurídica: "COMPLEM, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º …, com sede na …, neste ato representada, em conjunto, por seu Presidente, FULANO, …, e por seu Vice-Presidente, BELTRANO, …" */
export function qualPJ(p, e) {
  const reps = p.representantes || [], conj = !!p.conjunta && reps.length > 1;
  const quem = reps.map((x, k) => e.txt(`${k === 0 ? '' : (k === reps.length - 1 ? ', e por ' : ', por ')}${art(x, 'seu', 'sua')} ${x.cargo}, `) + qualPF(x, e) + (x.endereco ? e.txt(resid(x, x.endereco)) : '')).join('');
  return e.nome(p.nome) + e.txt(`, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º ${p.cnpj}, com sede na ${p.sede}, neste ato representada${conj ? ', em conjunto,' : ''} por `) + quem;
}

/* o parágrafo de qualificação das partes. Só pessoas físicas: o texto de sempre ("ambos residentes e domiciliados na …", endereço único). Com pessoa jurídica: cada parte com a sua frase. */
export function partesTexto(ps, endereco, e) {
  if (!ps.some(ehPJ)) {
    if (ps.length === 1) return qualPF(ps[0], e) + e.txt(`, residente e domiciliad${art(ps[0], 'o', 'a')} na ${endereco}.`);
    const todas = ps.every(fem);
    return ps.map((p) => qualPF(p, e)).join(e.txt(' e ')) + e.txt(`, ${todas ? 'ambas residentes e domiciliadas' : 'ambos residentes e domiciliados'} na ${endereco}.`);
  }
  return ps.map((p) => (ehPJ(p) ? qualPJ(p, e) : qualPF(p, e) + e.txt(resid(p, p.endereco || endereco)))).join(e.txt(' e ')) + e.txt('.');
}

/* quem assina: cada pessoa física, e cada representante da pessoa jurídica (com o cargo e a razão social embaixo do nome) */
export function assinantes(ps) {
  return ps.flatMap((p) => (ehPJ(p) ? (p.representantes || []).map((r) => ({ nome: r.nome, sub: `${r.cargo} da ${p.nome}` })) : [{ nome: p.nome, sub: '' }]));
}

/* parte qualificada de forma simples (recibo, substabelecimento, notificação): só o nome e o CPF ou o CNPJ.
   Pessoa física: { nome, cpf, sexo }; pessoa jurídica: { tipo: 'pj', nome, cnpj, sexo }. */
export const qualLeve = (p, e) => (ehPJ(p)
  ? e.nome(p.nome) + e.txt(`, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º ${p.cnpj}`)
  : e.nome(p.nome) + e.txt(`, inscrit${art(p, 'o', 'a')} no CPF sob o n.º ${p.cpf}`));
/* várias partes simples: "A, inscrito…, e B, inscrita…" */
export const partesLeves = (ps, e) => ps.map((p) => qualLeve(p, e)).join(e.txt(' e '));
