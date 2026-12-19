# Plano: Termo de acordo na aba Minutas + vínculo com a aba Termos de acordo (19/12/2026)

Pedido do dono: criar a minuta "Termo de acordo" (para clientes em geral) e ligá-la à aba de Termos de acordo, como o contrato de honorários já se liga à ficha do cliente/Inicial. **Só plano; nada foi implementado.** Os exemplos abaixo são inventados (os modelos anexados são de clientes reais e não entram em `docs/`).

## 1. O que estudei

Foram 4 arquivos, mas 2 são idênticos (mesmo texto, outro nome): **3 modelos distintos**, todos petições ao juízo para homologar acordo, no papel timbrado do escritório (mesmo cabeçalho/rodapé das outras minutas), com a assinatura do advogado em imagem.

| | Modelo A | Modelo B | Modelo C |
|---|---|---|---|
| Fase | cumprimento de sentença | execução | execução |
| Valor | pequeno | alto | médio |
| Como se paga | entrada por penhora SISBAJUD + 2 parcelas de um valor + 7 parcelas de outro valor | **dação em pagamento** de grãos armazenados em terceiro + saldo em transferência única futura | **compra e venda** de grãos do devedor pelo credor (parte do preço repassada ao devedor, parte retida para abater) + saldo em 2 parcelas (60%/40%) com **juros de 1% ao mês** |
| Honorários | **adicionais** ("pagará ainda"), 2 parcelas, depositados direto na conta do advogado | **inclusos** no total, repassados pelo credor mediante nota fiscal | **inclusos** no total, repassados pelo credor mediante nota fiscal |
| Particularidades | cláusula subsidiária: se o valor penhorado não for liberado, o devedor paga no prazo das parcelas | prazo para os grãos ficarem no nome do devedor; tradição antecipada se o credor pedir ou automática em data fixa; armazenagem e perdas; credor pode revender | juros "só para recompor o saldo", sem descaracterizar ato cooperativo; tradição imediata; prazo para repassar parte do preço |
| Assinam | advogado + parte | advogado + parte + **2º advogado** | advogado + parte |

**Esqueleto igual nos três** (isto vira o texto-base fixo da minuta):
1. Endereçamento ao juízo + nº dos autos + "partes já qualificadas nos autos, composição amigável".
2. Cláusula 1: devedor confessa a dívida; credor aceita receber o valor total, **desde que cumprido rigorosamente**; forma de pagamento em itens a), b), c) com subitens.
3. Honorários sucumbenciais (de 2 jeitos diferentes, ver acima).
4. Quitação plena, geral e irrevogável após o cumprimento.
5. Baixa de SERASA/SPC e protesto, com carta de anuência do credor, depois da compensação dos pagamentos.
6. Descumprimento: vencimento antecipado das parcelas + multa de 20% sobre o saldo (principal, juros, encargos e honorários), sem notificação.
7. Custas finais: pedido de isenção (art. 90, § 3º, CPC); se negado, ficam com o devedor.
8. Renúncia ao prazo de recurso e a embargos/defesa.
9. Pedido: homologar por sentença (art. 487, III, b, CPC) e **suspender** os autos até o cumprimento, quando o credor comunica e se arquiva.
10. Local, data, assinaturas.

### Defeitos que achei nos modelos (o gerador deve corrigir sozinho)
- **Tratamento misturado** na mesma frase: "Executada… Exequente… Requerido… Autora… Réu". E gênero errado ("A Executada" quando é homem), em dois modelos.
- **Concordância e digitação**: "vem" (vêm), "vencível" (vencíveis), "dívida contraídas", "epigrafe", "tranferência".
- **Conta não fecha**: no Modelo A, entrada + parcelas somam R$ 0,05 a menos que o total escrito, e os honorários R$ 0,01. No Modelo C, "60% / 40%" não bate com os valores escritos (batem só aproximadamente). → o app deve **somar as partes e mostrar a conferência**, jogando os centavos na última parcela.
- **Honorários dentro ou fora do total** mudam de um modelo para outro e ninguém avisa no texto → a ficha precisa perguntar explicitamente.
- **Custas (art. 90, § 3º)**: a regra de dispensa é para transação **antes da sentença**; no cumprimento de sentença o modelo já ressalva "se não for acolhido". O gerador deve oferecer a cláusula conforme a fase do processo (a conferir pelo advogado).

## 2. Cenários que a minuta precisa cobrir

Do mais simples ao mais complexo (cada um usa os "blocos de pagamento" da seção 3):

| # | Cenário | Exemplo |
|---|---|---|
| 1 | Pagamento único à vista | R$ 5.000,00 em 10 dias |
| 2 | Parcelas iguais | 10 × R$ 500,00, vencimento dia 10 |
| 3 | Entrada + parcelas | entrada de R$ 1.000,00 + 6 parcelas |
| 4 | **Parcelas em blocos diferentes** (Modelo A) | 2 × R$ 400,00 e depois 7 × R$ 700,00 |
| 5 | Entrada por **penhora/depósito judicial/alvará** + cláusula "se não for liberado" (Modelo A) | levantamento de valor bloqueado |
| 6 | **Desconto condicional** | pagando até a data X, abate 30%; se atrasar, volta ao valor cheio |
| 7 | Juros e correção sobre saldo parcelado (Modelo C) | 1% a.m. ou índice; "recomposição de saldo" |
| 8 | **Dação em pagamento** (Modelo B) | grãos, gado, veículo, imóvel; local, depositário, prazo de entrega, quem arca com armazenagem e perdas, poder de revenda |
| 9 | **Compra e venda com compensação** (Modelo C) | credor compra a safra do devedor, retém parte do preço, repassa o resto numa data |
| 10 | Acordo com **garantia** | manter a penhora até quitar; fiador/avalista; hipoteca; cheque/nota promissória |
| 11 | **Honorários** em 4 jeitos | (a) adicionais, direto ao advogado; (b) inclusos, repassados pelo credor com nota fiscal; (c) inclusos, pagos direto; (d) sem honorários / cada parte arca com os seus |
| 12 | **Nosso cliente é o devedor** | texto invertido: o cliente "confessa e paga"; desconto, prazo, liberação de restrições a favor dele |
| 13 | Várias partes | dois devedores solidários, sócios, espólio, empresa com representantes |
| 14 | Obrigação de fazer/não fazer/entregar coisa, quitação recíproca | devolver bem, desocupar imóvel, retirar negativação, sem reconhecimento de culpa |
| 15 | **Acordo parcial** | resolve parte do pedido; o processo segue |
| 16 | **Extrajudicial** (sem petição ao juízo) | "Termo de acordo e confissão de dívida", partes qualificadas por inteiro, 2 testemunhas (título executivo extrajudicial, art. 784, III, CPC), foro de eleição |

## 3. A minuta "Termo de acordo" (aba Minutas)

**Como o dono preenche** (uma ficha só, como o contrato de honorários; o que ensina vira bolha "i"):
1. **Processo**: nº dos autos (lista dos processos do cliente, como na procuração para vistas), vara/comarca, fase (conhecimento / cumprimento / execução / extrajudicial).
2. **Partes**: nosso cliente (cadastrado, **credor ou devedor**), parte contrária (nome, PF/PJ, sexo/gênero para a concordância, CPF/CNPJ opcional, advogado dela com OAB se for assinar). Escolha do par de termos: Exequente/Executado, Autor/Réu, Requerente/Requerido, Credor/Devedor. O texto concorda sozinho (gênero e número).
3. **Como será pago**: lista de **blocos de pagamento**, que se adicionam e se removem:
   - *Entrada* (PIX/transferência, penhora SISBAJUD, depósito judicial, alvará) + data;
   - *Parcelas* (quantidade, valor igual ou total, 1º vencimento, periodicidade; a data da última sai calculada);
   - *Parcela única futura* (valor, data);
   - *Dação em pagamento* (bem, quantidade e unidade — kg, sacas de 60 kg, toneladas, cabeças —, valor, local/depositário, prazo de entrega, despesas e riscos até a data, poder de revenda);
   - *Compra e venda com compensação* (bem, quantidade, preço, parte repassada ao devedor [valor e data] e parte retida);
   - *Desconto condicional*, *Juros/correção* (taxa, índice, texto de recomposição, e opcionalmente a ressalva de ato cooperativo).
   O app **soma os blocos, compara com o total e mostra a conferência** ("falta R$ 0,05"; botão "ajustar na última parcela"), calcula sacas a partir de kg e o preço por saca.
4. **Honorários**: os 4 jeitos do cenário 11; valor, parcelas, conta/Pix do advogado ou da sociedade (do perfil), e se é "repassado pelo credor mediante nota fiscal".
5. **Contas de depósito**: do credor e do advogado; ficam guardadas no cadastro (cliente PJ e perfil do advogado) para não digitar de novo.
6. **Cláusulas** (liga/desliga, já ligadas como nos modelos): baixa de restrições; multa (20% editável) + vencimento antecipado + sem notificação; custas; renúncia a recurso/embargos; quitação; pedido de homologação com suspensão (art. 922 CPC) **ou** homologação e extinção. E **"Disposições específicas"**: quantas cláusulas livres o advogado quiser (numeradas sozinhas), para a particularidade de cada acordo.
7. **Assinaturas**: advogado(s) do escritório (perfil e assinatura em imagem, como hoje), linha da parte, 2º advogado se houver, testemunhas se for extrajudicial.

**Texto**: base = o dos 3 modelos, com os defeitos corrigidos; valores e datas por extenso (já existe `extenso.js`; falta o **feminino**: "duas parcelas", "uma"); cláusulas e subitens numerados automaticamente (1, 1.1, 1.2…). Sai como "texto sugerido, o advogado revisa", igual à declaração de pessoa jurídica.

**Onde mexe** (checklist dos pontos de registro, como o recibo/notificação):
`src/minutas/acordo.js` (novo; monta as cláusulas) · `src/minutas/modelos.js` (`acordo(d)`) · `src/minutas/montar.js` (`MODELOS`) · `src/minutas.js` (`validarDados`: valores, datas, soma) · `src/minutas/extenso.js` (feminino) · `cliente/qualificacao.js` (`QL_MODELOS`, `qlMontarMinuta`) · `cliente/minutas.js` (campos da ficha, blocos) · `cliente/minutas-aba.js` (cartão e filtros) · papel timbrado: o mesmo, sem mudança.

## 4. Ligação com a aba Termos de acordo (controle)

**Hoje**: a aba só controla os **honorários** do advogado no acordo (valor total, o que me cabe, parcelas, repasse a parceiro, responsáveis, renegociação). Não guarda o acordo em si.

**Proposta** (copia o que o contrato faz com a Inicial; **sem coleção nova**, então não mexe em permissões, backup nem lixeira):
1. **Ligação nos dois sentidos**: a minuta guarda `acordoId`; o registro do acordo guarda `minutaId` (como `casoId`/`minutaId` do contrato).
2. **Ao gerar o termo**, pergunta: "Cadastrar este acordo no controle de Termos de acordo?" → abre a ficha atual do acordo **já preenchida** (processo, partes, clientes, honorários e parcelas dos honorários). Também ao contrário: no cartão do acordo, menu ⋯ → **"Gerar termo de acordo"** abre a minuta com o que já está cadastrado. A ficha do processo mostra o termo ligado.
3. **Situação do termo** no cartão (selo): Rascunho → Gerado → Assinado (usa o "Anexar assinada" de Documentos, que já existe) → Protocolado → Homologado (data) → Em cumprimento → Cumprido / Descumprido.
4. **"O acordo" na ficha** (novo bloco, separado dos honorários): valor do acordo, se o cliente é credor ou devedor, **cronograma de obrigações** (entrada, parcelas, entrega de bem, repasse) com data, valor e "pago". Gera avisos na Central/Agenda ("parcela 3/9 do acordo vence em 3 dias"). **Esse cronograma é dinheiro do cliente, não receita do escritório**: fica fora dos totais de Finanças, Entradas e do resumo da aba (só os honorários entram, como hoje).
5. **Descumprimento**: botão "Registrar descumprimento" mostra o saldo restante e a multa do próprio termo (20%), usando o motor da aba Atualização.
6. **Divergência** (igual à Fase G do contrato): se o termo e o cadastro tiverem valores diferentes, escolhe "usar os cadastrados" ou "atualizar o cadastro"; com parcela de honorários **já paga**, não sobrescreve (mesma trava do contrato).
7. **Honorários inclusos "repassados mediante nota fiscal"**: entram como um recebimento único previsto; liga com a Fase 7 das notas fiscais (emitir a nota do advogado para o credor). Cuidado herdado: não contar duas vezes quando o recebimento for lançado.
8. Excluir ou arquivar a minuta **não apaga o acordo cadastrado** (só desliga a ligação), como no contrato.

## 5. Fases (cada uma termina testada e publicável)

| Fase | O que entrega | Testes | Pode quebrar |
|---|---|---|---|
| **0** | Decisões do dono (seção 7) + **esboço em imagem** da ficha do termo e do cartão/ficha do acordo, para o OK | — | — |
| **1. Motor do texto** (feito 19/12) + **rascunho de nota fiscal** (pedido do dono, junto da Fase 1) | `acordo.js` + `modelos.acordo` + validação; reproduz A, B e C com dados inventados e mais 10 cenários; extenso feminino; conferência de soma. **Rascunho da NFS-e avulsa**: guardar a nota preenchida e não emitida (botão "Salvar rascunho" + gravação automática ao conferir para emitir), continuar depois em Arquivadas › Avulsas | unitários (`verificar:rapido`) + comparação do texto gerado com o esqueleto | extenso masculino usado por recibo/contrato (testes atuais cobrem) |
| **2. Ficha na aba Minutas** (feito 19/12) | modelo "Termo de acordo", editor de blocos, resumo com conferência, cartão e filtros na aba; PDF pelo motor atual | teste de tela em `documentos-simples-tela` / `layout-minutas`; celular 390 px | ficha do contrato (compartilham funções `mnIn`, `mnDesenhar`) |
| **3. Vínculo com Termos de acordo** (feito 19/12: 3a vínculo+pergunta+selo, 3b crédito do cliente, 3c avisos/divergência/descumprimento/Resumo) | `acordoId`/`minutaId`, cadastro a partir do termo e do termo a partir do cartão, selo de situação, bloco "O acordo", cronograma, avisos, divergência | `minutas-aba` + teste da aba de acordos; Central | totais da aba e Entradas (não podem somar o cronograma); `rcDiv*` (divisão de honorários) |
| **4. Extrajudicial e .docx** | variante extrajudicial (qualificação completa, testemunhas, foro); **baixar em Word** (.docx) para ajustar com a outra parte (abordagem de molde já estudada em `ESTUDO-MINUTAS.md`) | idem + validação do .docx | PDF atual (não muda) |
| **5. Depois** | acordo parcial, aditivo/renegociação do termo, petição de descumprimento a partir do termo | — | — |

Regras de teste do projeto valem: só testes direcionados; nunca a suíte inteira; nome, CNPJ/CPF, contas e valores dos testes sempre inventados.

## 6. Riscos e cuidados
- **Cronograma do acordo × honorários**: o app já soma honorários em vários lugares (`computeStatsAcordos`, Entradas, Central, `src/avisos.js` `COLS_HONORARIOS`); o novo bloco deve ter nome de campo próprio e ser ignorado por essas somas.
- **Texto jurídico**: o texto-base vem dos modelos do escritório, mas o gerador monta combinações novas (credor/devedor invertido, garantia, desconto). Sai sempre como sugestão para revisão; as cláusulas de fase (custas, suspensão/extinção) ficam sob escolha do advogado.
- **Dados bancários**: contas e Pix ficam nos cadastros com as permissões atuais; nunca em exemplo, teste ou documento.
- **Cliente como devedor** muda quem "recebe" e "paga": o cronograma precisa dizer o sentido (a receber / a pagar) para não aparecer como receita.

## 7. Decisões do dono (19/12/2026) e esboços

1. **Word**: PDF primeiro, **mas o Word também é necessário** (Fase 4; o botão "Gerar Word" já aparece nos esboços).
2. **Acompanhar o pagamento do acordo**: sim, com **separação total** entre (a) honorários, que já vão para as finanças de cada advogado, e (b) o crédito do credor, que é só controle e eventual cobrança futura, fora de qualquer total de Finanças.
3. **Os 4 jeitos de honorários**: bastam por enquanto; outros entram depois.
4. **Escopo**: cível agora; extrajudicial na Fase 4; trabalhista e família ficam de fora.
5. **Contas de depósito**: guardar no cadastro (cliente PJ e perfil dos advogados), **com preenchimento manual também**, em campos fixos: banco, agência, conta (e tipo), chave Pix, titular, CPF/CNPJ do titular.
6. **Corrigir os defeitos dos modelos** (gênero, concordância, centavos): pode.

**Esboços** (versão 2, 19/12: telas reais do app com dados inventados; ficha em seções recolhíveis), em `docs/esbocos/`:
- `acordo-1-ficha-processo-*`: modelo, processo cadastrado (puxa autos e vara), fase e tratamento das partes; seções recolhidas mostram um resumo.
- `acordo-2-ficha-partes-*`: nosso cliente (credor/devedor) e parte contrária.
- `acordo-3-ficha-pagamento-*`: blocos de pagamento e conferência da soma.
- `acordo-4-ficha-honorarios-*`: 4 jeitos de honorários e parcelas (1 = parcela única, 2, 3, outro).
- `acordo-5-ficha-clausulas-*`: cláusulas, multa no campo padrão do app, pedido ao juízo.
- `acordo-6-pergunta-*`: "Cadastrar este acordo na aba Termos de Acordo?" ao gerar.
- `acordo-7-contas-*`: contas para depósito no cadastro (campos fixos).
- `acordo-8-pronta-*`: minuta pronta (PDF e Word).
- `acordo-9-aba-acordos-*`: cartão minimalista (honorários e crédito do cliente sem blocos coloridos).
- `acordo-10-resumo-*`: Resumo com o acompanhamento dos acordos num cartão branco no padrão do app.
- Observação do esboço 7: hoje o cartão chama os honorários de "Valor total do acordo"; passa a se chamar "Total dos honorários neste acordo", para não confundir com o crédito do cliente.

## 8. Ajustes pedidos depois dos esboços (19/12/2026) e como ficam

1. **Ficha recolhível por partes**: cada parte da ficha (Processo, Partes, Pagamento, Honorários, Contas, Cláusulas, Assinaturas) vira um bloco que **recolhe** depois de preenchido, deixando uma linha-resumo ("Processo 0001234-56… · Cumprimento de sentença"). Só o bloco em edição fica aberto. Nasce na Fase 2 (usa o padrão `md-card` com cabeçalho clicável do app).
2. **Multa no padrão do app**: o campo da multa deixa de ser um campo solto "20 %" e passa a usar o mesmo campo e a mesma linha das outras opções (rótulo em cima, campo `field`, "%" no rótulo), dentro do bloco Cláusulas.
3. **Honorários em parcela única**: o bloco Honorários tem "Em quantas parcelas?" começando em **1 (parcela única)**; o texto sai "em parcela única, com vencimento em…". O motor já faz isso (1 a 60 parcelas).
4. **Puxar processo e cliente já cadastrados**: o bloco Processo começa por uma lista dos processos cadastrados do cliente (como na procuração para vistas): escolher preenche autos, vara/comarca e fase; as partes vêm do cadastro do cliente (e da parte contrária, quando o processo a tem), e a ficha só pede o que falta. Preenchimento manual continua possível.
5. **Pergunta ao gerar**: "Cadastrar este acordo na aba Termos de Acordo?" (texto exato do dono).
6. **Menos legendas**: texto que ensina vira bolha "i"; nada que repita o título.
7. **Cartão do acordo (decisão final do dono, 19/12, depois de ver os esboços): MANTER cores distintas** para separar "Seus honorários" de "Crédito do cliente" (volta ao visual do esboço 1: honorários em ouro/entram nas finanças; crédito do cliente em azul tracejado/só controle). A versão minimalista (`acordo-9`) fica só como alternativa descartada. Vale para a Fase 3 (o cartão ainda não foi mexido).
8. **Resumo da aba**: o quadro de acompanhamento dos acordos dos clientes usa o `md-card` branco padrão do app (não fundo azul claro).
9. **Rascunho de nota fiscal (Fase 1)**: já feito para a **nota avulsa** (a emitida a partir de um recebimento cadastrado já guardava os ajustes como rascunho). A nota avulsa preenchida é guardada em `notasFiscais` (status `rascunho`, mesmo registro que a nota emitida ocupará depois; a emissão grava por cima e apaga o rascunho), aparece em Arquivadas › Avulsas com a marca "Rascunho", **não** entra em Emitidas, nas somas de receita nem no alerta "sem nota". Gravação automática ao clicar "Conferir e emitir" (se o governo recusar ou a página fechar, o preenchimento fica).

## 9. Fase 3 como ficou (19/12/2026)
- **Vínculo** (`cliente/acordo-vinculo.js`): ao gerar o PDF do termo sem acordo cadastrado, pergunta "Cadastrar este acordo na aba Termos de Acordo?" (Cadastrar e gerar PDF / Só gerar o PDF / Cancelar). Cadastrar abre a ficha de acordo já preenchida (processo, partes, honorários, parcelas). Minuta guarda `acordoId`; acordo guarda `minutaId`. Com o PDF pronto aparece "Controle do acordo" (abrir o acordo, ou cadastrar depois). No cartão: selo da situação do termo, "Gerar termo de acordo"/"Abrir o termo" e lista "Situação" (automática: rascunho, gerado, assinado, cumprido; à mão: protocolado, homologado, em cumprimento, cumprido, descumprido).
- **Crédito do cliente** (`cliente/acordo-credito.js`): cronograma do termo guardado no acordo em `credito` (centavos; itens com data, pago/pagoEm; sentido receber/pagar). Cartão com dois blocos de cores distintas: "Seus honorários" (ouro) e "Crédito do cliente" (azul tracejado). NUNCA entra em Finanças, Entradas, `computeStatsAcordos` nem avisos de honorários (testado: "Meus honorários" não muda).
- **Descumprimento**: mostra saldo que falta + multa do próprio termo (sem correção/juros) e registra (`descumprimento` no acordo, situação "Descumprido").
- **Divergência**: termo gerado × cadastro (honorários e valor do acordo): "Atualizar o cadastro com o termo" (não sobrescreve honorários já recebidos nem itens do cliente já pagos) ou "Usar os do cadastro no termo".
- **Avisos**: Central "Acordos dos clientes" (itens atrasados, vencendo em 3 dias, termos diferentes do cadastro); Resumo da aba: cartão branco "Acompanhamento dos acordos dos clientes".
- Ainda não: aviso na Agenda, contas guardadas no cadastro, motor da aba Atualização no descumprimento, honorários "repassados mediante nota fiscal" ligados à Fase 7 das notas (Fase 4+).

## 10. Fase 4 detalhada (19/12/2026, esboços `docs/esbocos/acordo-f4-*`; aguarda o OK do dono)
Pedido: esboçar a Fase 4 com telas reais; incluir a **atualização com juros e correção pela regra da calculadora** que já existe; e **gerar PDFs e Words de teste** para conferir a montagem. Ordem proposta: 4a → 4b → 4c → 4d (cada uma termina testada).

**4a. Termo extrajudicial** (esboço 1). Na seção "Processo" da ficha entra o seletor **Judicial | Extrajudicial** (termos antigos, sem o campo, continuam judiciais). No extrajudicial: some o endereçamento ao juízo, o nº dos autos, a vara e o pedido de homologação/suspensão; entram **foro de eleição**, **cidade e data**, **duas testemunhas** (nome e CPF) com linhas de assinatura, e a cláusula de que o documento, assinado pelo devedor e por duas testemunhas, vale como título executivo extrajudicial (art. 784, III, do CPC; transação, art. 840 do CC). A qualificação completa das partes vem do cadastro do cliente e da parte contrária (a mesma já usada nas outras minutas). Quitação, baixa de restrições, multa e honorários seguem iguais. Pode quebrar: textos judiciais já gerados (um teste compara a saída antiga com a nova: não pode mudar uma vírgula).

**4b. Baixar em Word (.docx)** (esboço 2). Botão "Baixar Word" ao lado de "Baixar PDF" na tela "Minuta pronta". Recomendo gerar o .docx **a partir do mesmo texto do motor** (títulos, parágrafos, cláusulas numeradas, subitens, assinaturas), com o cabeçalho e o rodapé do escritório: assim PDF e Word dizem exatamente a mesma coisa e o Word pode ser ajustado com a outra parte. Montagem no servidor, em JavaScript puro (`src/minutas/docx.js`, empacotamento .zip próprio, sem Word), o que permite testar sem navegador. Alternativa (mais pesada): moldes .docx dos modelos do escritório, como em `docs/ESTUDO-MINUTAS.md`, que dão identidade visual idêntica ao Word dele, mas exigem converter cada modelo e manter dois caminhos de texto. Pode quebrar: PDF atual (não muda), linhas de assinatura e quebras de página no Word.

**4c. Descumprimento com juros e correção** (esboços 3, 4 e 5). Hoje o descumprimento mostra só saldo + multa. Passa a oferecer "Atualizar até [data]" com índice de correção (IPCA/INPC/IGP-M…) e o perfil de juros da própria calculadora (padrão: até 29/08/2024 Selic acumulada; depois, índice escolhido + taxa legal, Selic − IPCA, art. 406 do CC; juros simples pró-rata dia). Reaproveita o motor `auCalcular` sem mudar uma linha dele: o termo monta um cálculo do cenário "execução" com **principais = itens do crédito em aberto (data de vencimento e valor)**, multa 523 e honorários 523 desligados e **multa contratual = % do termo sobre o saldo atualizado** (como diz a cláusula de descumprimento: principal, juros e encargos). Mostra parcela a parcela (correção, juros, atualizado), a multa e o total devido na data. Botões: Registrar descumprimento (guarda o resultado em centavos em `descumprimento`), **Abrir na aba Atualização** (cria o cálculo salvo, já com processo e cliente, para gerar o PDF do demonstrativo) e Cancelar. Se os índices oficiais não estiverem carregados, avisa e registra só saldo + multa como hoje. Opcional (desligada por padrão): cláusula "Correção e juros em caso de atraso" no termo, com o índice e o perfil escolhidos, que a atualização passa a usar. Nada disso entra nas somas de honorários, Entradas ou avisos (continua só o `valorMeuHonorario`). Pode quebrar: `auCalcular` (só leitura), séries de índices indisponíveis, arredondamento (motor em reais, guardado em centavos inteiros).

**4d. Prova de montagem: PDFs e Words de teste** (só dados inventados). Um roteiro (`npm run provas:acordo`) gera, para cerca de 12 cenários (os 3 modelos do escritório com dados fictícios, extrajudicial PF×PF e PJ×PF, casal no plural, os 4 jeitos de honorários, parcela única, nosso cliente devedor, dação com sacas, descumprimento atualizado), o **PDF** e o **Word** de cada um, mais **imagens da 1ª e da última página**. Conferências automáticas: (1) o .docx abre (zip e XML válidos; abre no LibreOffice e lê no python-docx); (2) o texto do Word é igual ao texto do PDF; (3) soma das parcelas, valores por extenso e datas batem; (4) contagem de páginas e assinaturas; (5) o saldo atualizado do descumprimento bate com a calculadora. Os arquivos ficam em `docs/provas-acordo/` com um índice. Limite honesto: não tenho o Microsoft Word aqui; uso LibreOffice e leitores como substitutos, e a conferência final no Word do dono é a de 2 ou 3 arquivos.

**Padrões que assumo se o dono não disser o contrário:** Word gerado do mesmo texto (não por moldes); multa sobre o saldo atualizado (corrigido + juros); cláusula de correção e juros no termo opcional e desligada; provas guardadas no repositório (dados inventados).
