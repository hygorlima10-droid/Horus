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

**Fase B: não deixar passar.** Ao tocar em "Gerar PDF" de um contrato sem lançamento, perguntar na hora: "Lançar os honorários em Iniciais depois de gerar?" (um toque), em vez de só mostrar o bloco na ficha. Opção de lançar sozinho com o cadastro padrão (origem pelo cliente, responsáveis pelos advogados do contrato) quando o proprietário preferir, depois de decidirmos como tratar divisão e repasse sem a tela da Inicial.

**Fase C: outras modalidades de honorário no contrato.** Hoje o contrato gerado só tem valor fixo em parcelas. Faltam texto e mapeamento para: fixo + êxito, só êxito (percentual ou valor), honorários por desfecho (acordo × ação) e sem honorários. Cada modalidade precisa de cláusulas próprias (jurídico) e de mapear os campos para os da Inicial.

**Fase D: aditivos e renegociação.** Renegociar na Inicial deve poder gerar um **aditivo ao contrato** (modelo novo de minuta) ligado ao mesmo registro, e o histórico (contrato original + aditivos) aparecer na central do cliente.

**Fase E: central do cliente.** Seção "Financeiro" no perfil reunindo, por Inicial: contrato(s) em PDF, parcelas com situação, pagamentos, cobranças enviadas e promessas, com "Registrar pagamento" e "Cobrar" no mesmo lugar; relatório em PDF por cliente.

**Fase F: permissões, auditoria e segurança de dados.**
- Definir o que estagiária e advogado veem do "recebido/a receber" dentro da minuta (hoje seguem as mesmas permissões da Inicial e do perfil).
- Registrar no registro de ações quem lançou, quem atualizou a Inicial pelo contrato e quem usou os valores da Inicial.
- Lixeira e backup: conferir que restaurar minuta ou Inicial mantém `casoId`/`minutaId` coerentes (hoje a restauração segura copia os campos como estão).

**Fase G: conferência.** Relatório (e alerta na Central de atenção) com: contratos sem lançamento, contratos e Iniciais com valores diferentes, Iniciais com honorário fixo sem contrato gerado.

## Decisões que dependem do proprietário

1. Lançar automaticamente ao gerar o PDF (com cadastro padrão) ou sempre abrir a Inicial para conferir responsáveis e divisão?
2. Contrato assinado: marcar "assinado em" na minuta (e liberar a cobrança só depois)?
3. Em caso de divergência com pagamento já registrado, o que o escritório prefere: sempre aditivo, ou ajuste manual na Inicial?
