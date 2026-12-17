# Notas fiscais — Fases 5, 6 e 7 (registro de decisões para análise futura)

> **Decisão do dono (16/12): a antiga Fase 6 virou FASE 7.** A nova **Fase 6 = calculadora de impostos** (antes de emitir: quanto de imposto resulta de cada honorário ou valor avulso). Base: `docs/ESTUDO-TRIBUTOS-NFSE.md`. **O esboço da Fase 6 só será feito depois que o dono ler o estudo.** Nas seções abaixo, onde está escrito "Fase 6", leia "Fase 7" (Conferência notas × Finanças, lançar recebimento da avulsa, Emitir nota por parcela).

Pedido do dono (15/12): depois da aba **Notas fiscais** (Fase 4), analisar e implementar (5) **cancelamento e exclusão** de notas e (6) a **ligação das notas com as Finanças**, sem duplicidade de lançamentos. Nada abaixo foi implementado: é o roteiro para decidir com calma.
Sem dados reais (nomes, CNPJs, valores) neste arquivo.

## Fase 5 — Cancelamento e exclusão de notas

**Por que é uma fase à parte:** uma nota emitida em produção **não se apaga**: ela só pode ser **cancelada** (evento oficial no Sefin Nacional) ou **substituída** por outra. As regras (prazo, motivo, quem decide) dependem do município e do Emissor Nacional; é preciso ler o manual oficial antes de desenhar a tela.

**Perguntas para analisar (ler nos documentos oficiais e confirmar com o contador):**
1. Eventos do Sefin Nacional: cancelamento pelo próprio emitente (prazo e motivos aceitos), cancelamento por substituição (a nota nova aponta a antiga), e o pedido de análise fiscal quando o prazo passou. Em Morrinhos, quem autoriza o cancelamento fora do prazo?
2. Efeito no imposto: nota cancelada sai do faturamento do mês e do Simples? Como o contador quer saber (relatório mensal já previsto).
3. **Nota de TESTE** (ambiente de testes): não vale; pode simplesmente ser **apagada do Horus** (só some do nosso registro). Hoje ela fica gravada para sempre; precisa de um "Apagar teste" com confirmação.
4. **Registro manual** (a nota que o advogado emitiu em outro sistema e só anotou no Horus): "desfazer" já existe e só tira o registro do Horus; não cancela nada no governo. Deixar isso claro na tela.

**Desenho provável (a decidir):**
- Nota emitida pelo Horus ganha o botão **Cancelar nota**: pede motivo (lista oficial), senha do certificado (jeito A, como na emissão) e confirmação digitada ("CANCELAR"); grava o resultado de cada tentativa (como a emissão) e o XML do evento.
- Nota cancelada: aparece em **Arquivadas › Canceladas** (nova divisão), com o motivo, quem cancelou e quando; o recebimento **volta para "Sem nota"** (se ainda precisa de nota) ou vai para "Dispensada", à escolha do advogado.
- **Substituir nota**: emite a nova já ligada à antiga (a antiga fica "substituída por nº …").
- Auditoria (quem, quando, motivo) e lixeira para qualquer apagamento do registro local.
- Só proprietário no começo, como a emissão; produção só com confirmação.

**Ainda para esta fase:** DANFSe (PDF da nota) com o QR do governo e envio por WhatsApp/e-mail; relatório ao contador por XML (zip do mês); CBS/IBS em 2027; certificado A3 local; vários advogados.

## Fase 7 (antes chamada Fase 6) — Notas fiscais × Finanças (sem duplicidade)

*(A nova Fase 6, calculadora de impostos, tem esboço desde 17/12: ver a seção "Fase 6 — Calculadora de impostos e correções na emissão" no fim deste arquivo.)*

**Objetivo:** a nota e o dinheiro recebido contam a mesma história; nada fica sem nota por esquecimento e nada é lançado duas vezes.

**Como está hoje (fatos conferidos no código):**
- A aba **Entradas** (Finanças) reúne os lançamentos da PJ e da PF, inclusive os **derivados de processos cadastrados** (honorários, acordos, alvarás).
- Cada **recebimento registrado** (inclusive cada **parcela paga** de um contrato de honorários) já vira um item "Sem nota" com a **data do pagamento**; a nota é por recebimento, e o estado ("Sem nota", "Nota nº", "Dispensada") aparece em Entradas.
- A **nota avulsa** (sem recebimento cadastrado) **não** tem ligação com nenhum lançamento: ela só existe na aba Notas fiscais. É aqui que mora o risco de duplicidade ou de esquecimento.

**Conferências propostas:**
1. **Entradas → notas** (já existe em parte): todo recebimento lançado em Entradas tem nota ou dispensa. Acrescentar o caminho inverso no mesmo painel: toda **nota emitida de recebimento cadastrado** aponta para um lançamento existente (nota sem lançamento = alerta).
2. **Notas avulsas → Finanças** (novo): toda nota avulsa emitida deve ter um **lançamento de recebimento** correspondente (mesmo valor e data, ou vínculo manual). Sem lançamento, o Horus avisa "nota avulsa sem recebimento nas Finanças" com o botão **Lançar recebimento desta nota** (preenche valor, data, tomador e já grava o vínculo `rk`). Com lançamento, o vínculo evita que o mesmo dinheiro conte duas vezes (receita avulsa × nota avulsa).
3. **Chave única de vínculo:** hoje o recebimento tem uma chave (`rk`) por recebimento; a nota avulsa terá `rkLancamento` quando ligada. Uma tela "Conferência" em Finanças › Mais lista: sem nota / nota sem lançamento / valores diferentes / dispensados.
4. **Valores e datas divergentes** (nota de R$ X para recebimento de R$ Y; nota em mês diferente do pagamento): mostrar a diferença e deixar o advogado decidir; não corrigir sozinho.

**Honorários parcelados (contratos já cadastrados no processo):**
- Hoje: cada parcela **paga** vira um item para nota, com a data do pagamento. **Falta:** botão **Emitir nota** na própria parcela (ficha de honorários do processo e aba Honorários do cliente); descrição da nota com "parcela n/N" e o número do contrato; opção de emitir **antes** do pagamento (nota da parcela a vencer) — isto depende do contador (momento de emitir: no recebimento ou no vencimento; reflexo no Simples).
- Regra pretendida: **uma nota por parcela**, com a data de pagamento visível; parcela renegociada ou antecipada mantém o vínculo com a nota já emitida.
- Perguntas ao contador: nota na parcela paga ou na vencida? nota única do contrato com recebimentos parciais é aceita em Morrinhos?

**Ordem sugerida:** 5 (cancelar/substituir + Apagar teste) → 6a (conferência Entradas × notas nos dois sentidos) → 6b (avulsa × lançamento) → 6c (botão Emitir na parcela). Cada passo com esboço e prints antes de codar.

## Esboços (16/12) — só desenho, nada implementado, aguardando OK
Prints (dados inventados): `docs/esboco-notas-fiscais-fase5-celular.png`, `…-fase5-computador.png`, `…-fase6-celular.png`, `…-fase6-computador.png`.

**Fase 5.** (1) Ficha da nota emitida ganha **Cancelar nota** e **Substituir nota**; registro manual só tem "Desfazer registro". (2) Cancelar: motivo (Erro na emissão / Serviço não prestado / Outros), explicação obrigatória, **senha do certificado digitada** (jeito A), palavra CANCELAR, e escolha do recebimento (volta para "Sem nota" ou "Dispensado"). (3) **Arquivadas › Canceladas** (motivo, quem, quando, "substituída pela nº"); nota cancelada sai do relatório do mês (linha à parte). (4) **Apagar teste** só em nota de teste (lixeira 30 dias). (5) Computador: tela **Substituir** em duas colunas (atual × nova), motivo da lista do governo, "emitir e substituir" num passo só.
**Fato conferido (busca 16/12, fontes secundárias; confirmar no manual oficial/NT):** cancelamento = evento `e101101` com motivos 1 Erro na emissão, 2 Serviço não prestado, 9 Outros; substituição = evento `e105102` (motivos 01 desenquadramento do Simples, 02 enquadramento, 03 imunidade/isenção retroativa, 99 outros); **o prazo é definido por cada município** (não há "24 h" nacional; fora do prazo o governo recusa — erro E0822 — e cabe pedido de **análise fiscal**). Falta ler o parâmetro de Morrinhos (`GET /parametros_municipais`).
**Fase 7 (esboço feito quando ainda era "Fase 6").** (1) Nova sub-aba **Conferência** em Notas fiscais (em vez de "Finanças › Mais", porque a aba de notas já existe e o contador/relatório moram lá; Finanças só ganha o selo na linha): filtros Nota sem recebimento / Valor diferente / Mês diferente; nada corrigido sozinho. (2) **Lançar recebimento desta nota**: preenche cliente/valor/data/conta/tipo e grava o vínculo nos dois lados (a nota avulsa não vira receita duas vezes); alternativa "Ligar a um recebimento existente" (sugere valor/data parecidos). (3) Entradas mostra "Nota nº N ✓", "valor diferente", "parcela 3/6" e **Emitir nota** na linha sem nota. (4) Parcelas do contrato: uma nota por parcela paga, botão Emitir na parcela (descrição "parcela n/N, contrato X"); parcela a vencer fica cinza ("Nota após o pagamento") até o contador decidir se emite antes.
**Decisões que o dono precisa tomar:** (a) Conferência dentro de Notas fiscais (recomendado) ou em Finanças › Mais; (b) ao cancelar, o recebimento volta para "Sem nota" por padrão (recomendado) ou fica dispensado; (c) liberar "Cancelar" só ao proprietário (recomendado, como a emissão); (d) começar pelo passo 5 (cancelar/substituir) e deixar 6c (parcelas) por último, depois das respostas do contador.
**Perguntas ao contador (Fase 7):** nota na parcela paga ou na vencida? nota única do contrato com recebimentos parciais é aceita em Morrinhos? em que mês a nota entra no Simples quando difere do recebimento? prazo de cancelamento em Morrinhos?

## Fase 5 — FEITA (16/12), respostas do dono aplicadas
- **Sem palavra de confirmação.** A senha do certificado digitada é a confirmação; a tela só pergunta "Tem certeza que quer cancelar (ou substituir) esta nota?".
- **Recebimento sempre volta para "Sem nota"** ao cancelar (sem opção de "dispensado").
- **Só o proprietário por enquanto.** Todos os advogados vão poder cancelar, mas a liberação fica para junto da ferramenta completa (as rotas seguem na tabela `nfse: ['proprietario']` de `src/index.js`).
- **Fase 7 (antes Fase 6) e contador:** a Fase 7 (Conferência, lançar recebimento da avulsa, Emitir nota por parcela) fica para depois, junto com as parcelas; as perguntas ao contador deixam de bloquear.
- Cancelar: `POST /api/nfse/cancelar` (evento `e101101`, motivos 1/2/9, explicação 15 a 255 letras; leiaute conferido no XSD oficial 1.02 em `prototipo-nfse/xsd/1.02`). Substituir: `POST /api/nfse/emitir` com `substitui` (a DPS leva `<subst>`; o governo cancela a antiga sozinho, evento `e105102`). Nota cancelada vai para `notasFiscais/c-<chave>` (status `cancelada`); o registro de origem sai (ficam só os ajustes de rascunho) e o recebimento volta para "Sem nota". Nota de teste: Cancelar o teste, Substituir e Apagar teste (lixeira de 30 dias).
- **A confirmar no ambiente de testes do governo (primeiro uso real):** o nome do campo do corpo (`pedidoRegistroEventoXmlGZipB64`), o código/resposta do prazo vencido e o prazo de Morrinhos. Cada tentativa fica no diário (`GET /api/nfse/tentativas`, `tipo: cancelamento`), com o texto do governo, para ajustar sem adivinhar.

## Fase 6 — Calculadora de impostos e correções na emissão (ESBOÇO de 17/12, atualizado no mesmo dia; nada implementado)
Prints (dados inventados): `docs/esboco-notas-fiscais-fase6-impostos-{computador,celular}.png` (aba **Impostos › Resumo do mês**), `…-calculadora-{computador,celular}.png` (aba **Impostos › Calculadora**) e `…-dados-{computador,celular}.png` (Dados corrigido + linha nova na ficha de emissão). *(Os `…-fase6-computador/celular.png` antigos são da Conferência, hoje Fase 7.)*

**Decisões do dono (17/12):** (1) **sem retenção pelo cliente**: o ISS fica dentro do boleto do Simples, como já é (`tpRetISSQN=1` fixo); (2) o Código Tributário de Morrinhos **não mudou** depois de 2021; (3) na nota vai a **alíquota efetiva**; (4) **Anexo IV como padrão**, revisão em 2027; (5) **código municipal de Morrinhos**: o dono mandou o print do sistema da Prefeitura (SIG – Nota Fiscal Eletrônica): serviço do município **17.14.01 – Advocacia**, LC 116 **17.14 – Advocacia**, CNAE **6911701**, NBS **1.1301.20.00** (serviços de representação e consultoria jurídica), local do serviço Morrinhos; (6) **receita de 12 meses calculada pelo Horus** (recebimentos da PJ + valor informado para os meses antes do Horus) está aprovada; (7) aba **Impostos entre Arquivadas e Dados** aprovada; (8) **aviso de faixa quando faltar menos de 10% do limite** aprovado; (9) o simulador de honorário é **trocado por uma calculadora livre, no estilo da calculadora da aba Construção** (campos para digitar, estimativa ao vivo; vale para qualquer valor, não só para honorários cadastrados); (10) imposto **pela data de recebimento** (como o Horus emite hoje).
*Nota para o contador:* contar pelo recebimento coincide com o **regime de caixa** do Simples (opção irretratável no ano-calendário, LC 123 art. 18 § 3º); confirmar que o escritório optou por ele.

**Correções no módulo de emissão (o que o estudo pediu):**
- **C1. Alíquota automática por nota.** Hoje `nfc_pal` (Dados) é um número digitado que fica velho quando o RBT12 muda. Passa a valer a **efetiva do mês da data de recebimento da nota** (`nfAliqIV`), mostrada na ficha ("5,91% · faixa 2 · receita 12 meses R$ …"). O campo digitado vira **ajuste manual** (chave "só se o contador mandar"); a emissão continua exigindo uma alíquota (`conferir`, `src/nfse/dps.js:69`). O cliente calcula e manda a alíquota no corpo de `POST /api/nfse/emitir` (o servidor não vê os recebimentos); o servidor só valida 0 a 34% (`src/nfse.js:255` hoje usa `p.aliq`).
- **C2. RBT12 calculado, não digitado.** Soma dos recebimentos da PJ (honorários + avulsas, `nfItens`) dos 12 meses anteriores ao mês da nota, mais um valor informado para os meses anteriores ao Horus (campo único com "ver mês a mês"). Parametrizado por **ano** (a regra muda em 2027: 12 meses antes do mês anterior, LC 123 art. 18 §§ 1º-A, redação da LC 214 art. 517).
- **C3. Aviso de faixa** na ficha e na aba Impostos, destacado quando faltar menos de 10% do limite. Fato: a alíquota efetiva é **contínua** na virada de faixa (180 mil → 4,50% nos dois lados; 360 mil → 6,75%): sobe aos poucos, sem salto.
- **C4. Código municipal: nada a digitar.** O código do município no sistema da Prefeitura (**17.14.01**) é o mesmo que o Horus já envia como `cTribNac` (`171401`, `src/nfse/dps.js:59`). Em Dados passa a aparecer só como informação ("igual ao sistema da Prefeitura", CNAE 6911701). `cTribMun` (3 dígitos) continua vazio: a nota de teste passou sem ele. Se o governo exigir, volta o assunto. **NBS 1.1301.20.00:** guardar em Dados (campo já preparado) e enviar quando for exigido, em 2027 (FAQ 20.4); confirmar o lugar no leiaute (NT 007/009) antes de enviar.
- **C5. Retenção.** Nada muda no envio (`tpRetISSQN=1`, "ISS tributável, não retido"); a tela não terá opção de retenção. Sai da calculadora a chave "o cliente vai reter?" do estudo §7.
- **C6. `pTotTribSN` = efetiva** (decisão 3; a FAQ do gov.br diz nominal, mas é informativo; na faixa 1 as duas são iguais).

**Aba Impostos (só proprietário, entre Arquivadas e Dados), com barra "Resumo do mês | Calculadora" (como Construção tem Resumo … Calculadora):**
- **Resumo do mês:** entrou no mês, alíquota efetiva, **boleto do Simples (DAS) estimado** (vence dia 20 do mês seguinte), o que sobra; barra de **onde vem o boleto** (ISS de Morrinhos, IRPJ, CSLL, Cofins, PIS pela repartição do Anexo IV da faixa; teto do ISS 5 pontos; na faixa 6 o ISS sai do boleto: avisar); **Sua faixa** (receita de 12 meses, barra, quanto falta); lembrete do que fica **fora** do boleto (CPP patronal e INSS do pró-labore, IR dos sócios).
- **Calculadora (estilo da calculadora da Construção: aviso no topo, cartão "Seus dados" com campos e unidade, cartão "Estimativa de hoje" ao vivo):** botões "Quanto vou pagar" (sobre um valor que eu cobrar) e "Quanto cobrar" (para sobrar um valor líquido; X = Y ÷ (1 − efetiva)); campos livres **Valor a cobrar**, **Receita dos últimos 12 meses** (já vem a do Horus, editável, com "Voltar ao do Horus") e **Já entrou neste mês** (opcional); resultado: alíquota efetiva e faixa, imposto, parte ISS e parte federais, **sobra**, e o **efeito no boleto do mês**; cartão "Como a alíquota muda com a receita" (180 mil, a sua, 360 mil, 720 mil, 1,8 milhão). **Não grava nada e não lança nota**; usa a mesma função do cálculo da nota. Regra: DAS do mês = receita do mês × efetiva do RBT12; por nota é só estimativa (o boleto é sobre o total do mês).
- Na ficha de emissão: linha "Alíquota desta nota … imposto estimado … sobra …".
**Implementação prevista (quando aprovado):** funções puras novas em `cliente/notas-fiscais.js` (tabela `NF_ANEXO_IV` por ano, `nfImpostoMes`, `nfRbt12`, `nfCobrarParaSobrar`), testadas em `test/notas-fiscais.test.mjs`; telas no teste `test/entradas-tela.test.mjs` (seção 7). Ordem: 6a funções puras + testes → 6b Dados (RBT12 calculado, ajuste manual, NBS) + alíquota automática na emissão → 6c aba Impostos (Resumo e Calculadora) → 6d linha na ficha e avisos.

**Ainda aberto:** (a) OK final do desenho atualizado; (b) para o contador: confirmar o regime de caixa (nota acima) e a regra de 2027 para o RBT12.
