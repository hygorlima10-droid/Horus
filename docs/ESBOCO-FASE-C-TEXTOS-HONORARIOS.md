# Esboço da Fase C: textos de cada modalidade de honorários no contrato

Rascunho **para revisão do proprietário**. Nada disso está no app ainda: depois da aprovação, os textos entram no motor de minutas (`src/minutas/contrato.js`) e passam pelo comparativo de PDFs descrito no fim.

## Decisões do proprietário (2/12/2026) e o que foi implementado

1. A = Pix, B = Cartão, C = Boleto (confirmado).
2. **Êxito devido quando o cliente recebe.** Nas modalidades com êxito **não há bloco de pagamento (Pix, cartão ou boleto) para o êxito**: o contrato traz uma cláusula que autoriza a CONTRATADA a receber o valor em dinheiro correspondente ao proveito econômico, destacar os honorários fixados e repassar o residual à CONTRATANTE (5 dias úteis, com prestação de contas). Os blocos A, B e C valem só para a **parte fixa** (modalidades valor fixo e fixo + êxito). O texto da rescisão com êxito foi aprovado e entrou como "Parágrafo Segundo".
3. **Sem honorários = não gera contrato** (e "a confirmar com o Murilo" também não: o app pede para definir a modalidade antes).
4. Documentos simples ficam para depois dos contratos: **recibo de honorários, substabelecimento, declaração de residência e notificação extrajudicial simples** (não entram: aditivo, termo de encerramento/devolução de documentos e termo de ciência/LGPD).
5. Plano de comparativo de PDFs aprovado: implementado em `test/contratos-comparativo.test.mjs` (ver `docs/DECISOES.md`).

Os textos abaixo são o rascunho original; onde falam de pagar o êxito por Pix, cartão ou boleto, vale o item 2 acima (acrescentei ainda uma frase para o caso de o cliente receber o valor direto: comunica em até 2 dias úteis e paga o êxito em até 5, com multa de 20%, IGPM/FGV e juros de 1% a.m. no atraso; é fácil tirar se preferir).

## Como ler

- Cada modalidade troca só a **primeira cláusula da seção "Do Pagamento"** (e a linha "Honorários" do quadro-resumo do início). O resto do contrato (atividades, despesas, duração, canais oficiais, IA, assinatura digital, foro) **não muda**.
- A forma de pagamento mantém só as três opções do modelo anterior: **A) Pix, B) Cartão, C) Boleto** (a ordem A, B, C é a da sua mensagem; me diga se for outra). Os textos de A, B e C são **os mesmos que o contrato já usa hoje**, só ajustados para falar da parcela fixa ou do êxito.
- `{chaves}` são preenchidas pelo app (valor e valor por extenso, número de parcelas por extenso, 1.º vencimento, percentual por extenso, nome da ação, chave Pix). O texto troca sozinho entre singular e plural quando há mais de um contratante (CONTRATANTE/CONTRATANTES, "autoriza/autorizam").
- Trechos marcados com ⚠ são **escolhas jurídicas suas**: sugeri um texto, mas quero sua decisão.

---

## Blocos de pagamento A, B e C (reaproveitados em todas as modalidades)

Aparecem como subcláusulas logo depois da cláusula principal. "O valor" é a parcela fixa, o êxito ou o valor do desfecho, conforme a modalidade.

**A) Pix**

> Os pagamentos serão realizados via PIX, na chave {chavePix}, de titularidade de {sociedade}.
>
> O comprovante de transferência deverá ser enviado obrigatoriamente para o WhatsApp do escritório ou e-mail financeiro para a devida baixa. A ausência de envio do comprovante poderá impedir a identificação do pagamento e gerar cobranças automáticas indevidas, pelas quais o escritório não se responsabiliza.
>
> Em caso de atraso do pagamento, ocorrerá o vencimento antecipado da obrigação e será cobrada multa de 20% (vinte por cento) do valor devido, mais correção monetária pelo IGPM/FGV, ou qualquer outro índice oficial que vier a substituí-lo, e juros de mora de 1% (um por cento) ao mês.

**B) Cartão de crédito**

> A CONTRATANTE autoriza o lançamento do valor em seu cartão de crédito, {à vista | em N parcelas}, e declara estar ciente de que a contestação da compra junto à operadora do cartão, sem motivo legal justificado e sem prévia comunicação ao escritório, configurará inadimplência contratual e má-fé, sujeitando-se à execução imediata do valor devido, acrescido de multa de 20%.

**C) Boleto**

> Os pagamentos serão realizados exclusivamente mediante boleto bancário emitido pela CONTRATADA e enviado ao e-mail ou WhatsApp da CONTRATANTE. O não recebimento do boleto não isenta a CONTRATANTE do pagamento, devendo solicitá-lo antes do vencimento.
>
> **Da Multa e Juros:** O atraso no pagamento de qualquer parcela acarretará multa moratória de 20% (vinte por cento), juros de 1% ao mês e correção monetária pelo IGPM.
>
> A CONTRATANTE autoriza expressamente, nos termos do art. 43, §2º do CDC, que em caso de inadimplência superior a 05 (cinco) dias corridos do vencimento de qualquer boleto, a CONTRATADA promova a imediata inclusão de seu nome nos órgãos de proteção ao crédito (SPC/SERASA/Boa Vista), bem como o protesto do título em cartório, independentemente de nova notificação, correndo todas as despesas cartorárias por conta da CONTRATANTE.

⚠ **Cartão e êxito:** como o valor do êxito só é conhecido depois, no êxito o cartão só funciona com a **autorização antecipada** acima ("autoriza o lançamento"), cobrada quando o êxito acontecer. Se preferir, nas modalidades com êxito o cartão pode ficar restrito à parte fixa (êxito só por Pix ou boleto). Diga qual.

---

## Cláusula comum às modalidades com êxito: o que é "êxito" e "proveito econômico"

Entra logo depois da cláusula principal nas modalidades 2, 3, 4 e 5.

> Para os fins deste contrato, considera-se **proveito econômico** todo valor, bem ou vantagem obtido pela CONTRATANTE em razão da demanda, seja por sentença, acórdão, acordo judicial ou extrajudicial, ou cumprimento espontâneo da obrigação, incluindo principal, correção monetária, juros, multas, indenizações, parcelas vencidas e vincendas, apurado pelo valor bruto, sem dedução de custas, despesas ou tributos.
>
> Os honorários de êxito são devidos **somente** se houver proveito econômico e se tornam exigíveis à medida que a CONTRATANTE o receba, na proporção de cada valor recebido, no prazo de 05 (cinco) dias úteis contados do recebimento ou do levantamento do alvará, RPV ou precatório.

⚠ **Quando o êxito é "devido":** sugeri **"à medida que o cliente recebe"** (mais seguro para o cliente e para a cobrança, e é como o app já controla "A receber"). A alternativa é tornar o êxito devido já na decisão favorável ou no acordo, mesmo antes do recebimento. Diga qual vale.

Também continua valendo a cláusula atual de **destaque na fonte** (alvará, RPV ou precatório, art. 22, §4º, Lei 8.906/94): quando houver, o êxito é destacado direto do valor e o resto é liberado ao cliente. Nesse caso o bloco A, B ou C só vale para o que não vier por destaque.

---

## Modalidade 1: Valor fixo (já existe hoje, mantida sem mudança)

> **Pelos serviços contratados, a CONTRATANTE pagará à CONTRATADA a quantia de {valor} ({extenso}), {em parcela única de {valor} ({extenso}), com vencimento em {data}. | em {N} ({N por extenso}) parcelas de {valor da parcela} ({extenso}) cada, vencível a primeira em {data} e as demais no mesmo dia dos meses subsequentes.}**
>
> [Bloco A, B ou C]

Quadro-resumo: *Honorários: {valor}, em {N} parcelas de {valor} cada, conforme cláusula {n}.*

---

## Modalidade 2: Fixo + êxito

> **Pelos serviços contratados, a CONTRATANTE pagará à CONTRATADA: (a) honorários fixos de {valor} ({extenso}), {em parcela única, com vencimento em {data} | em {N} ({N por extenso}) parcelas de {valor da parcela} ({extenso}) cada, vencível a primeira em {data} e as demais no mesmo dia dos meses subsequentes}; e (b) honorários de êxito correspondentes a {percentual}% ({percentual por extenso} por cento) do proveito econômico obtido na demanda.**
>
> Os honorários fixos da alínea (a) são devidos independentemente do resultado da demanda.
>
> [Cláusula comum de êxito e proveito econômico]
>
> [Bloco A, B ou C, para a parte fixa e para o êxito]

Quadro-resumo: *Honorários: {valor} fixos, em {N} parcelas, mais {percentual}% sobre o proveito econômico (êxito), conforme cláusula {n}.*

---

## Modalidade 3: Só êxito (percentual)

> **Pelos serviços contratados, a CONTRATANTE pagará à CONTRATADA honorários exclusivamente de êxito, correspondentes a {percentual}% ({percentual por extenso} por cento) do proveito econômico obtido na demanda, nada sendo devido a título de honorários contratuais caso não haja proveito econômico, ressalvadas as despesas da cláusula {despesas} e o disposto na seção "Da Duração e Rescisão".**
>
> [Cláusula comum de êxito e proveito econômico]
>
> [Bloco A, B ou C]
>
> *(Se houver êxito parcelado, como na Inicial:)* O pagamento do êxito poderá ser feito em até {N} ({N por extenso}) parcelas mensais, iguais e sucessivas, vencendo a primeira no prazo de 05 (cinco) dias úteis do recebimento.

Quadro-resumo: *Honorários: {percentual}% do proveito econômico, somente em caso de êxito, conforme cláusula {n}.*

---

## Modalidade 4: Valor fixo no êxito

> **Pelos serviços contratados, a CONTRATANTE pagará à CONTRATADA honorários de êxito no valor fixo de {valor} ({extenso}), devidos somente se a demanda resultar em proveito econômico para a CONTRATANTE, nada sendo devido a título de honorários contratuais caso não haja proveito econômico, ressalvadas as despesas da cláusula {despesas} e o disposto na seção "Da Duração e Rescisão".**
>
> O valor é fixo e **não varia** com o montante do proveito econômico obtido.
>
> [Cláusula comum de êxito e proveito econômico]
>
> [Bloco A, B ou C]

Quadro-resumo: *Honorários: {valor} (valor fixo, somente em caso de êxito), conforme cláusula {n}.*

---

## Modalidade 5: Variável por desfecho (acordo × ação)

> **Pelos serviços contratados, a CONTRATANTE pagará à CONTRATADA honorários de êxito calculados conforme o desfecho da demanda: (a) caso a demanda seja encerrada por **acordo**, judicial ou extrajudicial, {percentual}% ({extenso}) do proveito econômico obtido | o valor fixo de {valor} ({extenso}){, em {N} parcelas}; (b) caso a demanda prossiga como **ação** e seja julgada com proveito econômico, {percentual}% ({extenso}) do proveito econômico obtido | o valor fixo de {valor} ({extenso}){, em {N} parcelas}.**
>
> O desfecho será o que ocorrer primeiro e será registrado pela CONTRATADA, com ciência da CONTRATANTE, no momento em que se tornar definitivo. Não havendo proveito econômico em nenhuma das hipóteses, nada será devido a título de honorários contratuais, ressalvadas as despesas e o disposto na seção "Da Duração e Rescisão".
>
> [Cláusula comum de êxito e proveito econômico]
>
> [Bloco A, B ou C]

Cada alternativa (acordo / ação) segue o que você cadastrar na Inicial: percentual ou valor fixo, à vista ou em N parcelas. Quadro-resumo: *Honorários: acordo, {texto}; ação, {texto}, conforme cláusula {n}.*

---

## Modalidades que **não** geram contrato de honorários com valor

- **Sem honorários:** não há o que contratar nesta cláusula. Proposta: o app **não oferece** "Gerar contrato de honorários" para esse caso (continua podendo gerar procuração e declaração). Se quiser um contrato sem valor, escrevo uma versão curta (só objeto, atividades e cláusulas de proteção).
- **Confirmar com Murilo:** o app avisa "primeiro defina os honorários" e não deixa gerar o contrato antes.

---

## Rescisão com êxito ⚠

Hoje a cláusula diz que, em revogação sem culpa do advogado, os honorários são devidos "proporcionalmente ao trabalho realizado". Nas modalidades com êxito, proponho acrescentar:

> Havendo revogação do mandato sem culpa da CONTRATADA, ou renúncia justificada, os honorários de êxito permanecem devidos, em valor proporcional ao trabalho realizado até a rescisão, a ser apurado de comum acordo ou, na falta, arbitrado nos termos da Lei 8.906/94, e exigíveis se e quando houver proveito econômico na demanda.

Decida se mantém só o texto atual, ou aceita esse acréscimo (é o padrão da jurisprudência, mas é sua assinatura).

---

## Comparativo na geração de PDF (como vamos conferir que nada quebra)

Antes de entregar, rodar um comparativo automático e um conferido por você:

1. **Matriz de contratos de teste:** 5 modalidades × 3 formas (Pix, cartão, boleto) × (1 contratante, 2 contratantes, pessoa jurídica) × (à vista e parcelado, quando a modalidade permite) = cerca de 60 PDFs gerados pelo mesmo motor do app.
2. **Verificação automática de cada PDF:** não há "undefined", "NaN", `{` ou `}` soltos; valor numérico e valor por extenso batem; percentual e extenso batem; número de parcelas e 1.º vencimento batem com o cadastro; singular e plural corretos; numeração das cláusulas contínua e a referência "conforme cláusula {n}" do quadro aponta para a cláusula certa; sem cláusula de pagamento duplicada ou faltando; rodapé e paginação (sem página quase vazia e sem assinatura sozinha na última página).
3. **Comparação com o contrato atual:** para a modalidade 1 o PDF novo tem que ser **idêntico** ao de hoje (linha a linha), garantindo que nada do que já funciona mudou (já existem `comparar-linhas.py` e `comparar-pdf.py` em `docs/poc-minutas`).
4. **Prancha de conferência para você:** uma folha por modalidade com as 3 formas lado a lado, só a seção "Do Pagamento", para você ler e aprovar sem abrir 60 PDFs.
5. **Teste de fluxo:** gerar o contrato pela aba Iniciais e pela aba Minutas em cada modalidade e conferir que o lançamento em Iniciais (valor, parcelas, êxito) bate com o texto do PDF (a regra "uma coisa só" da Fase A).

---

## Outros documentos simples para a aba Minutas (para você escolher)

Hoje a aba tem **procuração, declaração de hipossuficiência (PF e PJ) e contrato de honorários**. Candidatos, do mais simples e mais usado ao menos:

| # | Documento | Para que serve | Dados que já temos |
|---|---|---|---|
| 1 | **Recibo de honorários** | Comprova pagamento de parcela ou êxito | Cliente, valor, forma, data e referência vêm do pagamento registrado na ficha (botão "Gerar recibo" ao lado de cada parcela paga) |
| 2 | **Substabelecimento** (com ou sem reserva de poderes) | Passar a causa a outro advogado | Advogados e processo cadastrados |
| 3 | **Termo de ciência e consentimento (LGPD)** | Autorização de uso de dados, que o contrato já cita em parte | Qualificação do cliente |
| 4 | **Declaração de residência** | Documento comum para juntar à petição | Qualificação e endereço do cliente |
| 5 | **Notificação extrajudicial simples** | Cobrança ou aviso antes de ajuizar | Cliente (notificante) e dados do notificado digitados |
| 6 | **Termo de encerramento e devolução de documentos** | Fim do atendimento ou do processo | Cliente, processo e documentos entregues |
| 7 | **Aditivo ao contrato de honorários** | Já pedido, mas **adiado por você** (Fase D) | — |

Sugestão: começar por **1, 2 e 4** (usam dados que já existem e quase não têm texto jurídico novo), e deixar 3, 5 e 6 para uma segunda rodada.

---

## O que preciso de você

1. Confirmar **A = Pix, B = Cartão, C = Boleto**.
2. Ler os textos acima e marcar o que muda (principalmente os trechos ⚠: êxito "à medida que recebe", cartão no êxito, rescisão com êxito).
3. Dizer o que fazer com **sem honorários** (não gerar contrato, ou versão curta).
4. Escolher quais documentos simples entram agora.

Depois da aprovação eu implemento, rodo o comparativo de PDFs e mostro a prancha de conferência.
