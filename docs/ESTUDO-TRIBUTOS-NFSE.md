# Estudo — alíquota na nota, 4,5%, Código Tributário de Morrinhos e reforma tributária de 2027

Pedido do dono (16/12). Pesquisa feita em 16/12/2026 no texto oficial da LC 123/2006 e da LC 214/2025 (Planalto, lidas pelo Jusratio), na página de perguntas e respostas da NFS-e Nacional (gov.br/nfse, versão 1.5 de 23/11/2026) e em notícias. **Não é parecer tributário nem contábil**: serve para o dono e o contador decidirem. Sem dados reais do escritório (valores abaixo são inventados).

## 0. Resumo em 8 linhas
1. **O 4,5% só está certo enquanto o faturamento dos últimos 12 meses (RBT12) for até R$ 180 mil.** É a alíquota da 1ª faixa do Anexo IV (advocacia). Acima disso a alíquota **efetiva** muda todo mês (ex.: R$ 400 mil → 7,10%; R$ 1 milhão → 10,22%).
2. **O 4,5% já inclui o ISS e os federais do Simples** (IRPJ, CSLL, Cofins, PIS), tudo no mesmo boleto (DAS). Na 1ª faixa o ISS é 44,5% disso (≈ 2,00 pontos) e os federais ≈ 2,50 pontos.
3. **Fica de fora do DAS** (Anexo IV): a contribuição previdenciária patronal (CPP, 20% sobre folha/pró-labore). Ela é paga à parte (LC 123, art. 13, VI e art. 18, § 5º-C). Não entra em nenhum percentual da nota.
4. **A nota do Simples não "cobra" ISS separado.** No Emissor Nacional, optante do Simples com apuração unificada (`opSimpNac=3`, `regApTribSN=1`) não informa alíquota nem valor do ISS: o ISS é apurado no PGDAS-D (FAQ gov.br 20.2). O que o Horus envia como `pTotTribSN` é só **informativo** (Lei 12.741/2012) e **facultativo** para ME/EPP quando se marca `indTotTrib=0`.
5. **Ponto de atenção no Horus:** o botão "Usar alíquota" preenche a **efetiva**; a FAQ do gov.br diz que `pTotTribSN` é a alíquota **nominal da faixa** (na 1ª faixa as duas são iguais, 4,5%; da 2ª em diante diferem). Como é informativo e dispensável, o caminho mais seguro é deixar em branco (o Horus já manda `indTotTrib=0`) ou usar a nominal, **a confirmar com o contador** (ver §3).
6. **Código Tributário de Morrinhos: não consegui ler.** O arquivo não chegou na conversa e o site da prefeitura está fora da rede desta sessão. No Simples o ISS vai dentro do DAS, então o CTM importa pouco para a nota, mas importa para: ISS fixo de sociedade de advogados, retenção pelo tomador e alíquota de quem sair do Simples.
7. **Normas da Receita/OAB específicas para advocacia:** não encontrei. Advocacia usa o código comum `17.14.01` e as regras gerais da NFS-e Nacional. Os sites da OAB estão fora da rede desta sessão; fica como pendência.
8. **Reforma (2027):** o Simples continua; PIS/Cofins viram CBS (a soma do DAS **não muda** só por isso: LC 123, art. 18, § 1º-C); o ISS vai sumindo de 2029 a 2032 (some em 2033). O escritório poderá **optar** por apurar IBS/CBS fora do Simples (regime regular), com redução de 30% para advocacia (LC 214, art. 127). A nota ganha campos novos de IBS/CBS em 2027.

## 1. Anexo IV da LC 123 (advocacia) — a base da calculadora
Alíquota efetiva do mês = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12 (LC 123, art. 18, § 1º-A). Incide sobre a receita do mês (competência), ou sobre a recebida no mês se o escritório optou pelo **regime de caixa** (art. 18, § 3º; opção irretratável no ano-calendário).

| Faixa | RBT12 (R$) | Nominal | A deduzir (R$) | IRPJ | CSLL | Cofins | PIS | **ISS** |
|---|---|---|---|---|---|---|---|---|
| 1ª | até 180.000 | 4,50% | — | 18,80% | 15,20% | 17,67% | 3,83% | **44,50%** |
| 2ª | 180.000,01 a 360.000 | 9,00% | 8.100 | 19,80% | 15,20% | 20,55% | 4,45% | **40,00%** |
| 3ª | 360.000,01 a 720.000 | 10,20% | 12.420 | 20,80% | 15,20% | 19,73% | 4,27% | **40,00%** |
| 4ª | 720.000,01 a 1.800.000 | 14,00% | 39.780 | 17,80% | 19,20% | 18,90% | 4,10% | **40,00%** |
| 5ª | 1.800.000,01 a 3.600.000 | 22,00% | 183.780 | 18,80% | 19,20% | 18,08% | 3,92% | **40,00%** (máx. 5 pontos) |
| 6ª | 3.600.000,01 a 4.800.000 | 33,00% | 828.000 | 53,50% | 21,50% | 20,55% | 4,45% | — |

- A tabela embutida no Horus (`NF_FAIXAS_IV`, `cliente/notas-fiscais.js:11`) **confere** com a lei (nominais e parcelas a deduzir).
- **Teto do ISS: 5 pontos** da alíquota efetiva; o que passar vai, proporcionalmente, para os federais (art. 18, § 1º-B, I). Na 5ª faixa, acima de 12,5% efetivos, a repartição muda (nota do Anexo IV). Na 6ª faixa o ISS **sai do DAS** e passa a ser pago ao município pela lei local (também é o sublimite de R$ 3,6 mi do art. 13-A).
- Exemplo inventado, RBT12 = R$ 400.000 (3ª faixa): efetiva = (400.000 × 10,2% − 12.420) ÷ 400.000 = **7,095%**. Sobre um honorário de R$ 10.000: DAS ≈ R$ 709,50, sendo ISS ≈ R$ 283,80 (40%) e federais ≈ R$ 425,70. Sem a CPP patronal.
- Exemplo na 1ª faixa: R$ 10.000 × 4,5% = R$ 450 (ISS ≈ R$ 200, federais ≈ R$ 250).
- O que **não** está no DAS e a calculadora deve mostrar à parte, sem calcular: CPP patronal e pró-labore (INSS), imposto de renda dos sócios sobre o que retiram, retenções que o cliente fizer na fonte.

## 2. "A alíquota da nota está certa? O 4,5% inclui tudo?"
- O que a nota carrega hoje no Horus (`src/nfse/dps.js:48-60`): serviço `171401`, município 5213806, `tribISSQN=1` (tributável), `tpRetISSQN=1` (sem retenção), `opSimpNac=3`, `regApTribSN=1`, e `<totTrib><pTotTribSN>` com a alíquota digitada **ou** `<indTotTrib>0` se vazio.
- **Alíquota de ISS na nota:** o Simples não pede (e o validador do governo bloqueia) alíquota e valor de ISS nesse caso (FAQ 20.2). Portanto "alíquota errada na nota" não gera ISS a mais ou a menos: o valor devido sai do PGDAS-D pela alíquota efetiva do mês. O erro possível é de **informação**: `pTotTribSN` maior ou menor que a nominal da faixa.
- **4,5% = tributos do Simples (ISS + federais).** Nunca inclui CPP patronal. Não inclui "impostos estaduais" (advocacia não paga ICMS). Abaixo de R$ 180 mil de RBT12 o número está certo; acima, está **desatualizado** a cada virada de faixa. A tela de Dados já calcula a efetiva a partir do RBT12 informado (`nfAliqIV`); basta o RBT12 estar em dia.
- **Retenção pelo tomador** (cliente pessoa jurídica): para advocacia não há retenção obrigatória na lei federal (LC 116, art. 6º, § 2º, lista outros itens). Só vale se a lei municipal de Morrinhos exigir **e** o prestador for do mesmo município; se houver retenção, o DAS exclui aquela receita do ISS (LC 123, art. 21, § 4º, VII) e a alíquota informada deve ser a efetiva do mês anterior (art. 21, § 4º, I).
- **ISS fixo (sociedade uniprofissional):** o DL 406/68, art. 9º, §§ 1º e 3º, dá tratamento fixo a sociedade de advogados no regime comum; no Simples, o ISS está **dentro do DAS** (art. 13, VIII). Só há valor fixo no Simples por lei municipal para ME de menor porte (art. 18, §§ 18-19). A conferir com o contador se o escritório (que é sociedade) está calculando certo.

## 3. Pendência no Horus que o estudo achou (não mexi no código)
`nfc_pal` ("Usar alíquota") preenche `nfAliqIV(...).efetiva`. A FAQ do gov.br (v1.5, 23/11/2026) diz que `pTotTribSN` é a **nominal da faixa vigente**, informativa (Lei 12.741, Dec. 8.264/2014, art. 9º), e facultativa a ME/EPP com `indTotTrib=0`. Opções para o dono decidir com o contador: (a) deixar vazio (já manda `indTotTrib=0`); (b) enviar a nominal; (c) manter a efetiva. Na 1ª faixa não há diferença. Antes de mudar o código, conferir a redação exata da pergunta na FAQ.

## 4. Código Tributário de Morrinhos
- Não recebi o arquivo (só as duas imagens). O site da prefeitura e o das leis municipais não abrem nesta rede, e a base de legislação do Jusratio só devolveu leis de outras cidades.
- Fontes secundárias (não confirmadas): LC municipal 005/2000 (CTM) e alterações (ex.: LC 082/2018); notícia da prefeitura sobre redução do ISSQN de 5% para 2% para representantes comerciais e tecnologia; agregadores falam em 2% a 5% (5% como mais comum). **Não use isso como base.**
- O que ler no CTM quando chegar: (1) alíquota de ISS do item 17.14 (advocacia); (2) regime de sociedade uniprofissional (ISS fixo por profissional?); (3) retenção na fonte; (4) obrigatoriedade/prazo de cancelamento de NFS-e; (5) penalidades por nota; (6) `cTribMun` (código tributário municipal do serviço), se houver; (7) benefícios para ME/EPP.
- Para a calculadora do Simples o CTM **não altera a conta** (o ISS vai no DAS pela repartição do Anexo IV); ele passa a importar se o escritório deixar o Simples ou ultrapassar o sublimite.
- O gov.br publica as alíquotas de ISSQN de todos os municípios em ZIP/CSV (https://www.gov.br/nfse/pt-br/biblioteca/aliquotas, versão de 03/09/2026). Não consegui abrir o ZIP; vale baixar e ver a linha de Morrinhos/17.14.

## 5. Normas técnicas e orientações da Receita e da OAB
- NFS-e Nacional (ambiente CGNFS-e/Receita): Notas Técnicas 004, 005, 007 (07/02/2026), 008 v1.03 (DANFSe), 009 v1.02 (23/10/2026) e Anexo VIII v1.02.00 (relaciona item de serviço, NBS, `cClassTrib` e indicador de operação). **Nenhuma é específica para advocacia.**
- FAQ gov.br v1.5: ME/EPP do Simples devem emitir pelo Emissor Nacional a partir de 01/11/2026 (20.1); campos de IBS/CBS são **obrigatórios para optante do Simples só em 2027** (20.4).
- OAB: não consegui abrir os sites (oabsp, conselho federal) nesta rede. Pendência: procurar informativo da OAB/ESA sobre NFS-e e Simples. Se o dono tiver o link ou o PDF, mande.

## 6. Reforma tributária (a partir de 2027)
Base: LC 214/2025 (IBS, CBS, IS), LC 227/2026 (Comitê Gestor do IBS, ajustes à LC 214 e à LC 123), Dec. 12.955/2026, EC 132/2023.

**Linha do tempo (o que está no texto):**
- **2026 (ano de teste):** CBS 0,9% e IBS 0,1% só informativos, compensados com PIS/Cofins; **não se aplicam a optantes do Simples** (LC 214, art. 348).
- **2027:** CBS começa e PIS/Cofins somem; IBS a 0,05% estadual + 0,05% municipal em 2027-2028 (art. 344). Alíquotas de referência são fixadas pelo Senado (arts. 349-369).
- **2029-2032:** o ISS (e o ICMS) caem aos poucos; o IBS sobe. **2033:** ISS extinto (EC 132; confirmar no texto do ADCT).

**Para quem está no Simples (LC 214, art. 517 altera a LC 123, efeitos a partir de 2027):**
- IBS e CBS entram na lista de tributos do Simples (art. 13, IX e X). Continua um boleto só (DAS), com split payment possível (art. 21, § 3º-A).
- Mudança de conta: o RBT12 passa a contar os 12 meses **antes do mês anterior** ao da apuração (art. 18, §§ 1º e 1º-A).
- ISS: teto efetivo de 5 pontos continua; o que passar vai aos federais **e ao IBS** (art. 18, § 1º-B, I).
- PIS/Cofins virando CBS **não muda** alíquota nominal nem efetiva do Anexo; só a repartição interna, por lei ordinária (art. 18, § 1º-C).
- **Escolha (art. 13, §§ 9-10):** o optante pode apurar IBS e CBS pelo **regime regular** (fora do DAS). Opção por semestre (janeiro e julho), irretratável por semestre, feita em setembro e março (o texto traz duas redações; conferir com a regra do CGSN, Resolução 186/2026). Página gov.br: "Escolher regime de apuração de IBS e CBS".
- **Crédito para o cliente (art. 23):** cliente pessoa jurídica **não optante** só se credita do que o escritório paga **dentro do Simples** (percentuais do Anexo na nota). Cliente pessoa física não usa crédito. Se muitos clientes são empresas grandes, o regime regular pode ficar mais vantajoso; se são pessoas físicas, o Simples tende a ser melhor. **Só dá para decidir com a conta do contador.**

**Advocacia no regime regular (LC 214, art. 127; Dec. 12.955, art. 202 para a CBS):** redução de **30%** nas alíquotas de IBS e CBS para advogado (pessoa física ou sociedade), com requisitos: sócios habilitados, sem sócio pessoa jurídica, sem participação em outra sociedade, sem atividade diversa, serviços prestados pessoalmente pelos sócios. A norma **não menciona o Simples**; não sei se o benefício vale dentro do DAS (provavelmente o Anexo já define o percentual) — pergunta ao contador.
- Ordem de grandeza (conhecimento geral, **não conferido nesta sessão**): o governo estimou ~26,5% de alíquota combinada (CBS ~8,8% + IBS ~17,7%); com a redução de 30%, ~18,5%. O Senado ainda fixa o número definitivo. No regime regular, o escritório teria créditos pelas compras (poucos), então a conta é bem diferente do DAS. **Não usar esses números no sistema.**

**NFS-e em 2027:** a DPS ganha o grupo IBS/CBS (`cClassTrib`, `cIndOp`, NBS etc., conforme NT 007/009 e Anexo VIII). Para optante é obrigatório em 2027 (FAQ 20.4). Preparar o Horus: (1) campo de **regime de apuração do IBS/CBS** em Dados (Simples ou regular); (2) tabela de `cClassTrib`/NBS da advocacia (vem do Anexo VIII); (3) versão do leiaute por ano.

## 7. O que a calculadora de impostos (nova fase 6) vai precisar
**Entradas:** valor do honorário/avulsa, data (ou mês de competência/recebimento), RBT12 em dia (hoje digitado em Dados; o ideal é somar as notas/recebimentos dos últimos 12 meses), competência × caixa, tomador PF ou PJ (retenção/crédito).
**Saídas:** alíquota efetiva do mês, valor do DAS atribuível, parte ISS × federais, "líquido que sobra", aviso de mudança de faixa e de teto de 5 pontos do ISS, e (em 2027+) parte IBS/CBS.
**Cuidados:** (a) o DAS é calculado sobre o **total do mês**, não sobre cada honorário; a calculadora dá uma **estimativa por nota**, a faixa só muda no mês seguinte; (b) não inclui CPP patronal nem imposto de renda dos sócios; (c) parametrizar por **ano** (tabelas 2026 × 2027+) para a reforma não exigir reescrever; (d) guardar a tabela num módulo único com a fonte (art. e anexo) em cada linha. O esboço só será feito depois que o dono ler este estudo.

## 8. Perguntas para o contador (para confirmar antes de usar na prática)
1. Em que faixa o escritório está hoje e o RBT12 está em dia no Horus (Dados)?
2. `pTotTribSN`: deixar em branco, nominal ou efetiva? (FAQ diz nominal informativa.)
3. O escritório (sociedade) paga ISS dentro do DAS ou fixo ao município? Qual a alíquota/regra do item 17.14 no CTM de Morrinhos?
4. Competência ou caixa? Qual o efeito do parcelamento de honorários na nota e no DAS?
5. Sucumbência e honorários recebidos por alvará entram na receita bruta do Simples? Como emitir nota?
6. Em 2027: o escritório fica no DAS (IBS/CBS dentro) ou apura IBS/CBS pelo regime regular? Qual a mistura PF/PJ dos clientes?
7. O benefício de 30% do art. 127 da LC 214 se aplica a sociedade optante do Simples?
8. A CPP patronal (pró-labore/folha) está sendo calculada fora do DAS?
