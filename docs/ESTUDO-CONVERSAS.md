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
