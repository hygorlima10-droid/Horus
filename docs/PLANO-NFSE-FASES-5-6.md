# Notas fiscais — Fases 5 e 6 (registro de decisões para análise futura)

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

## Fase 6 — Notas fiscais × Finanças (sem duplicidade)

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
