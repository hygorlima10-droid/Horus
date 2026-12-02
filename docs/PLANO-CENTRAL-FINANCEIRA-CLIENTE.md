# Central financeira do cliente: contrato de honorários, Inicial e ficha do cliente

Pedido do proprietário (2/12/2026): todo contrato de honorários criado no app, na aba Minutas ou na aba Iniciais, deve ficar registrado na ficha do cliente, que passa a ser a **central financeira** dele, e as três abas (Iniciais, Minutas, Clientes) precisam conversar para saber se o valor foi pago.

## Princípio

- **A Inicial é o registro financeiro** (valor, parcelas, vencimentos, pagamentos, divisão entre advogados, repasse). Tudo o que o app já faz com dinheiro (a receber, em atraso, cobrança, relatórios, Início) lê dela.
- **A minuta do contrato é o documento** (o PDF que o cliente assina). Ela não guarda dinheiro por conta própria: guarda o que foi digitado para gerar o texto e **aponta para a Inicial**.
- A **ficha do cliente** apenas reúne os dois: já soma as Iniciais, Acordos e Alvarás vinculados ao cliente (Contratado, Recebido, A receber, Em atraso, pagamentos recebidos) e agora também mostra o contrato de cada Inicial.
- Nada é trocado em silêncio. Quando contrato e Inicial divergem, o app mostra a diferença e a pessoa escolhe qual vale.

## Como as peças se ligam (feito em 2/12/2026)

| Ligação | Onde fica | Como nasce |
|---|---|---|
| Minuta → Inicial | `minutas/<id>.casoId` | Minuta aberta a partir de uma Inicial ("Gerar minuta" no cartão, nas visões Lista e Quadro) |
| Inicial → Minuta | `casos/<id>.minutaId` | "Lançar honorários em Iniciais" na ficha do contrato: guarda a minuta, abre a Inicial já preenchida (cliente, ação, valor, parcelas geradas do 1.º vencimento, processo) e grava o número da minuta ao salvar |

Regras:
- Um contrato só pode ter uma Inicial; depois de lançado, o botão "Lançar" some (não duplica). Editar a Inicial não perde a ligação.
- Divergência (valor, nº de parcelas): a ficha do contrato avisa e oferece **"Usar os valores da Inicial"** (o contrato passa a mostrar os valores atuais da Inicial) ou **"Atualizar a Inicial com os do contrato"** (gera de novo as parcelas). A segunda **é recusada se já houver pagamento registrado** (parcela paga ou recebimento parcial): aí se ajusta pela própria Inicial (Renegociar), para não perder o histórico. Também é recusada quando a Inicial tem êxito ou valor não fixo.
- Situação financeira do contrato (lançado ou não, recebido, a receber, em atraso) aparece na lista de Minutas, na seção Minutas do perfil, na ficha do contrato e no cartão da Inicial dentro do perfil ("Contrato de honorários: PDF gerado em… · Abrir minuta").
- Contrato gerado **sem lançamento** fica marcado em amarelo na lista e gera um aviso no perfil do cliente com o botão "Lançar" (ele ainda não entra no "a receber" do cliente).
- Apagar a minuta **não** apaga a Inicial nem os pagamentos. Apagar a Inicial deixa o contrato como "sem lançamento", e ele pode ser lançado de novo.

## O que ainda falta (fases)

**Fase B: a ficha do cliente como central dos honorários (esboço `docs/esboco-central-honorarios-fase-b.png`; **implementada em 2/12/2026**, passos 1 a 3).** Decisões do proprietário em 2/12/2026: (1) ao gerar o PDF de um contrato ainda não cadastrado, o app **pergunta** se quer cadastrar os honorários; o contrato vai direto para a ficha do cliente, que passa a ser o **centro de controle** dos honorários; a Inicial continua cadastrando honorários e mostrando parcelas a receber e recebidas; (2) **sem aditivo por enquanto**: ajuste à mão. Desenho proposto: pergunta com resumo (ação, valor, parcelas, vencimento) e "Quem recebe" (advogado titular 100% por padrão, origem pelo cliente, "Alterar" para a divisão completa), com "Cadastrar e gerar PDF" / "Só gerar o PDF"; seção "Honorários" no topo da ficha do cliente, com cada contrato, parcelas, pagamento, contrato em PDF e Inicial, e "Registrar pagamento" ali mesmo; "Editar honorários" à mão com parcela paga travada e selo "PDF desatualizado"; na Nova inicial, "Usar contrato cadastrado" para não digitar de novo. **Um registro só:** o dinheiro continua guardado onde o Início, as Finanças e os relatórios já leem, sem migrar dados; muda o ponto de entrada e de controle. Entrega em três passos: (1) pergunta ao gerar + cadastro direto; (2) seção "Honorários" na ficha do cliente; (3) "Usar contrato cadastrado" na Inicial e selo "PDF desatualizado".

**Fase C: outras modalidades de honorário no contrato.** Hoje o contrato gerado só tem valor fixo em parcelas. Faltam texto e mapeamento para: fixo + êxito, só êxito (percentual ou valor), honorários por desfecho (acordo × ação) e sem honorários. Cada modalidade precisa de cláusulas próprias (jurídico) e de mapear os campos para os da Inicial.

**Fase D: aditivos e renegociação.** Renegociar na Inicial deve poder gerar um **aditivo ao contrato** (modelo novo de minuta) ligado ao mesmo registro, e o histórico (contrato original + aditivos) aparecer na central do cliente.

**Fase E: central do cliente.** Seção "Financeiro" no perfil reunindo, por Inicial: contrato(s) em PDF, parcelas com situação, pagamentos, cobranças enviadas e promessas, com "Registrar pagamento" e "Cobrar" no mesmo lugar; relatório em PDF por cliente.

**Fase F: permissões, auditoria e segurança de dados.**
- Definir o que estagiária e advogado veem do "recebido/a receber" dentro da minuta (hoje seguem as mesmas permissões da Inicial e do perfil).
- Registrar no registro de ações quem lançou, quem atualizou a Inicial pelo contrato e quem usou os valores da Inicial.
- Lixeira e backup: conferir que restaurar minuta ou Inicial mantém `casoId`/`minutaId` coerentes (hoje a restauração segura copia os campos como estão).

**Fase G: conferência.** Relatório (e alerta na Central de atenção) com: contratos sem lançamento, contratos e Iniciais com valores diferentes, Iniciais com honorário fixo sem contrato gerado.

## Decisões do proprietário sobre a Fase B (2/12/2026)

A) Sim: "Cadastrar e gerar PDF" é o botão principal. B) O contrato ainda sem petição **não** aparece na aba Iniciais: fica na ficha do cliente. C) Abrir a **ficha completa** de honorários (origem, quem recebe, divisão), sem atalho compacto. D) Sim: parcela paga fica travada na edição à mão (desfaz o pagamento antes). E) **Sem** selo "PDF desatualizado" (o app ainda não guarda arquivos assinados; no futuro, guardar contrato, procuração e petição assinados na ficha do cliente, hoje limitado pelos 10 GB gratuitos da nuvem). F) O advogado **vinculado** ao registro registra pagamento (já é a regra do servidor; o estagiário não registra). Sem aditivo por enquanto: ajuste à mão.

Como ficou: o contrato cadastrado é um registro de honorários (o mesmo `casos` que alimenta o Início, as Finanças e os relatórios) marcado `doProcesso` (some da aba Iniciais) e `contrato` (ligado à minuta por `minutaId`). Ao salvar, a ficha de honorários grava; "Criar a Inicial" (na ficha do cliente ou na Nova inicial: "Usar este contrato") tira a marca `doProcesso` do **mesmo** registro, que passa a aparecer em Iniciais com os mesmos valores e pagamentos (nada duplica).

## Próximos passos

Ficha do cliente em abas (como a ficha do processo): esboço enviado ao proprietário. Depois: outras modalidades de honorário no contrato, guardar documentos assinados na ficha do cliente, relatório de conferência.
