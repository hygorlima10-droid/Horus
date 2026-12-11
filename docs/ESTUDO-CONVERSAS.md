# Estudo: aba "Conversas" (um "WhatsApp" dentro do Horus) — 8/12/2026, só estudo, nada implementado
Pedido do dono: uma aba nova onde apareçam todas as conversas da pessoa, cada uma ligada a processo, passo, inicial, dúvida de publicação etc., guardando dúvidas e decisões. Pergunta: é útil no dia a dia ou o que existe já basta?

## O que já existe
- Conversa dentro do Próximo passo e da Revisão de Inicial (`src/conversa.js`, `cliente/conversa.js`): id `tipo-ref`, participantes, "Chamar alguém", aviso no celular, número de mensagens novas, chip na Central de atenção, estagiária só vê as suas. O servidor carimba autor/hora; ninguém edita nem apaga.
- Comentários por trecho no leitor de petições (`peticoes-leitor.js`) e WhatsApp de mensagens prontas na Agenda (para cliente/equipe, saem do app).
- Servidor já genérico: o tipo e a referência são só texto; para um tipo novo basta ensinar `itemDe` (quem pode ver o item) e pôr o botão na tela.

## Resposta curta
**Útil sim, mas não como um WhatsApp solto.** O valor está no vínculo com o item e no registro (a decisão fica junto do processo). Uma conversa livre entre pessoas, sem item, o WhatsApp de verdade já faz melhor (áudio, foto, rapidez, todo mundo já abre) e o Horus ficaria como "mais um lugar para olhar", contra a regra combinada de uma porta só. O que falta hoje é pequeno: **uma visão única** e **mais pontos de entrada**.

## Onde ajuda de verdade (uso do dia a dia)
1. Dúvida da estagiária sobre uma publicação ("o que faço com esta intimação?") → resposta e decisão ficam na publicação, não somem no WhatsApp.
2. Combinados sobre um processo (acordo, estratégia, "não protocolar antes de falar com o cliente") → ficam na ficha do processo; quem pegar o processo depois lê.
3. Discussão de prazo/audiência na Agenda ("quem vai?", "mudou o horário") → fica no compromisso.
4. Caixa única: hoje, para saber o que está pendente de resposta, a pessoa abre passo por passo. Uma lista "Conversas" (não lidas primeiro) resolve.

## Onde NÃO ajuda
- Conversa social, recado rápido, áudio, foto, documento do cliente: WhatsApp continua melhor.
- Tempo real: o Horus atualiza a cada 60 s e avisa por push; não é instantâneo (chat em tempo real exigiria outra tecnologia no Cloudflare, mais cara e complexa; não vale para equipe pequena).
- Risco principal não é técnico, é hábito: se a equipe seguir no WhatsApp, a aba fica vazia.

## Proposta em degraus (cada degrau vale sozinho; parar quando bastar)
| Degrau | O que entrega | Esforço | Risco |
|---|---|---|---|
| 1 | Aba/lista **Conversas**: todas as minhas, não lidas primeiro, busca por nome/processo, toque abre a conversa. Só reúne o que já existe. | baixo (1 chamado) | quase nenhum |
| 2 | Botão **Conversa** em mais lugares: ficha do processo, Publicação, compromisso da Agenda, ficha do cliente. Mesma infraestrutura; cada tipo precisa de `itemDe` + permissão. | médio (1 chamado + teste de permissão por tipo) | permissões: conversa de processo só para quem vê o processo |
| 3 | **Marcar "decisão"** numa mensagem (fixa no topo e aparece na ficha). Mais valioso que o chat em si: vira memória do processo. | baixo | nenhum |
| 4 | Anexos/foto/áudio na conversa (R2) | alto | peso, privacidade; só se pedirem |
| — | Conversa livre sem item (tipo grupo) | médio | duplica o WhatsApp; **não recomendo agora** |

## Pontos de atenção
- Sigilo: conversa herda a visibilidade do item (quem não vê o processo não vê a conversa), exceto quem foi chamado. Familiar nunca.
- Volume: a lista carrega toda a coleção `conversas`; ok para escritório pequeno; se passar de ~milhares, paginar (já anotado).
- Lixeira/backup/auditoria já cobrem a coleção `conversas`.

## Recomendação
1. **Agora:** nada obrigatório; o que existe basta para passos e revisões.
2. **Antes de decidir mais:** usar 2–3 semanas. Eu consigo contar quantas conversas foram abertas e por quem; se a equipe usa, seguimos; se não, o degrau 2 não vale.
3. **Se quiser avançar já**, ordem: degrau 1 → degrau 2 só para Processo e Publicação → degrau 3. Cabe junto dos itens 3 e 4 do plano (ficha do processo recebe a aba "Próximos passos" e "Conversas" na mesma tela).

---
# DECISÃO DO DONO (8/12/2026) e ORDEM DE IMPLEMENTAÇÃO — registrada, nada implementado ainda
Decisão: **fazer a aba Conversas** e **tirar as conversas novas da Central de atenção** (ficaria poluída). A Central continua só com "passos esperando conferência" e "revisões paradas".
**Botão flutuante de conversa** (💬), ao lado esquerdo do `+` (`#fabNew`, `cliente/index.fonte.html:214` e celular `:1239`):
- Branco quando não há nada novo; **laranja** quando há mensagem nova, com **número vermelho dentro do botão** = quantidade de **mensagens** não lidas (não de conversas; "99+" acima de 99).
- Toque abre uma **folha menor** (atalho): lista das conversas (as com novidade primeiro) e, ao tocar numa, a mesma conversa em formato compacto.
- Na folha, botão **"Ampliar"**: vai para a aba Conversas já aberta naquela conversa.
- Não aparece para o perfil familiar.
Aba Conversas: lista de todas as conversas da pessoa (não lidas primeiro, busca), conversa ao lado (computador) ou em cima (celular), rótulo do item ("Passo · …", "Revisão · …") e botão para abrir o item.

## Ordem combinada (cada chamado fecha com testes e pode parar ali)
1. **Aba Conversas + tirar da Central.** Base de tudo. Reaproveita `cvS.docs`/`cvCarregar` e a janela de conversa; menu no grupo "Dia a dia" (logo abaixo de Início), ícone próprio, número no menu = mensagens não lidas; confere que o número do Início não conta conversas duas vezes. Remove a origem `conv` de `getPainelAtencao` (`index.fonte.html:4716`, `:4985`).
2. **Botão flutuante 💬** (`#fabChat`) com a folha compacta e "Ampliar" → aba Conversas. Depende do 1 (mesma janela de conversa). Conferir no celular (390 px): não bater na barra de baixo, não cobrir botões, tamanho de toque; `.papel-familiar` esconde.
3. **Ficha do processo: aba "Próximos passos" e "Conversas"** (item 4 do plano) + conversa do tipo `processo` (quem vê o processo vê a conversa; regra no `itemDe` de `src/conversa.js`). Primeiro ponto de entrada novo.
4. **Publicações**: botão Conversa na publicação (tipo `pub`) + **pré-preencher passo a partir da publicação** (item 3b).
5. **Passos prontos de execução** (SISBAJUD, RENAJUD, INFOJUD…) (item 3a). Independe das conversas.
6. **Marcar mensagem como "decisão"**: fixa no topo da conversa e aparece na ficha do processo (só faz sentido depois do 3).
7. (Opcional) Conversa em compromisso da Agenda (tipo `agenda`).
8. **Revisões de outras peças** (agravo, apelação…) — mexe no leitor; é o mais arriscado, por isso depois de tudo estável.
9. **Pesquisa patrimonial** — o dono escolhe antes o sistema/fonte.
10. **PDF do relatório** — futuro.
Por que esta ordem: primeiro o que o dono decidiu e que não mexe em dados novos (1 e 2); depois os pontos de entrada, do mais simples ao mais amplo (3, 4, 7); os passos prontos (5) entram quando quiser, sem dependência; o leitor (8) e o que depende de escolha do dono (9, 10) ficam por último.
Cuidados em todos: permissão por tipo no servidor (`itemDe`), aviso no celular só para participantes, lixeira/backup já cobrem `conversas`, teste de tela no celular.
