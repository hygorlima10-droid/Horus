# Análise do jurídico: redundâncias, retrabalho e telas (9/12/2026)

Pedido do dono: (1) Comentários da Revisão × Conversa são redundantes? (2) Próximos passos se confunde com Delegadas? (3) Olhar toda a parte jurídica (sem o financeiro, mas com cadastro de honorários e de Iniciais) atrás de ferramentas duplicadas e retrabalho; (4) conferir as telas de Revisões, Conversas e Próximos passos (botões e campos sobrepostos).
Base: leitura do código e das decisões antigas + auditoria automática de telas (`test/auditoria-equipe.test.mjs`, desktop 1280 px e celular 390 px, advogada, estagiária e revisor). **Não consegui olhar os dados reais de produção** (o acesso ao banco pede login que eu não tenho). Por isso o que está abaixo é redundância **de desenho**, não de uso; no fim há 3 números que valem ser medidos.

## 1. Comentários × Conversa — não são a mesma coisa, mas a fronteira está escondida
- **Comentário** (folha e leitor): só o revisor escreve; fica preso a um trecho e a uma versão do arquivo; tem estado (aberto → proposto → resolvido); some da vista quando a peça é aprovada. É o "histórico oficial da correção".
- **Conversa**: livre, qualquer participante, avisa no celular; serve para dúvida, combinar, decidir.
- **Onde pesa:** (a) quem fez a peça **não tem como responder a um comentário específico** (só "já corrigi"); a resposta vai parar na Conversa. (b) O botão **Conversa só existe no cartão da aba Revisões**; dentro da folha da petição e do leitor não há botão nem aviso de mensagem nova. Quem está lendo não vê a conversa.
- **Recomendação:** manter os dois. Regra de uma linha na ajuda: *"Comentário = sobre o texto da peça. Conversa = sobre qualquer outra coisa."* e pôr o botão **Conversa (com contador)** dentro da folha e do leitor. Pequeno.

## 2. Próximos passos × Delegadas — a sobreposição é real
- Hoje, o passo aprovado ("De acordo") **cria uma tarefa em Delegadas e, havendo prazo, outra na Agenda**: três registros com o mesmo título.
- **Sincronização de mão única (defeito):** concluir o passo conclui a Delegada e a Agenda; **concluir na Delegadas ou na Agenda não atualiza o passo** (o passo guarda `delegadaId`/`agendaId`, mas `delegadas.js` não lê `passoId`). O passo fica "De acordo" para sempre e continua nas listas "Em andamento".
- Na **publicação** há 4 botões que criam coisas em 3 lugares diferentes: *Criar audiência* (Agenda), *Criar tarefa* (Agenda), *Criar tarefa delegada* (Delegadas) e *Escrever próximo passo* (Próximos passos).
- **Como diferenciar (sugestão de regra):** Próximos passos = "o que fazer no processo" (a estagiária propõe, o advogado confere); Delegadas = "trabalho entregue a alguém, com cobrança"; Agenda = "data que não pode passar". O passo aprovado deveria **gerar** a Delegada/Agenda e ficar **ligado** a elas nos dois sentidos.
- **Recomendação:** (1) consertar a volta (concluir a Delegada/Agenda → passo "Feito"); (2) na Delegadas, etiqueta "veio de passo" com botão para abrir o passo; (3) decisão sua: na publicação, juntar *Criar tarefa* e *Criar tarefa delegada* em um só botão que pergunta "para você/para outra pessoa?".

## 3. Mapa das ferramentas jurídicas e onde se repetem
| Assunto | Onde existe hoje | Avaliação |
|---|---|---|
| **Criar uma tarefa** | Agenda (tipo tarefa), Delegadas, Próximos passos, 3 botões da Publicação, "tarefa delegada complementar" dentro do prazo da Agenda, tarefas automáticas das petições | **6 portas para 3 coleções** (`agenda`, `delegadas`, `proximosPassos`). A de maior confusão. |
| **Planilha do Google** (Configurações) | Ponte Google Sheets ⇄ Agenda ainda existe; a migração para Delegadas (16/11) desliga a ponte | Se você já migrou, o código antigo (`planilha.js`, `src/planilha.js`) é peso morto. **Conferir em Configurações › Planilha de tarefas** se está "ligada". |
| **Estado "em revisão"** | Revisões (a_corrigir, devolvida, aprovada, protocolada) e Delegadas (status "Em revisão", "Protocolada") | Dois vocabulários para a mesma ideia, sem ligação entre eles. |
| **Item em dois lugares** | Peça devolvida/aprovada de **estagiária** vira tarefa em Delegadas **e** aparece em Revisões › Comigo | Mesmo item, dois avisos. Decidir qual é a porta principal. |
| **Lista de peças** | `src/pecas.js` (peça por ato), catálogo cadastrado (`pecasAprendidas`), passos prontos (SISBAJUD etc.), tipo da peça avulsa | Catálogo e tipo da peça avulsa **agora usam a mesma lista** (ver §5). Passos prontos são outra lista (execução) e faz sentido separada. |
| **Conversa** | aba Conversas, botão flutuante 💬, botão no item, aba Conversa na ficha do processo | 4 portas para a mesma coisa, **por decisão sua** (8/12). O flutuante e a aba mostram a mesma lista; o flutuante é só atalho. Sem mudança. |
| **Avisos** | Central de atenção, selo no menu, aviso no celular, resumo das 10h | É o mesmo sinal em 4 canais, não ferramenta duplicada. Ok. |
| **Honorários** | Inicial = registro único (decisão de 2/12); contrato (Minuta), ficha do cliente e relatórios apontam para ela; Acordo e Alvará têm formulário próprio; Pagamento direto, Repasses e Redistribuir | A divergência contrato × Inicial já é tratada. Resta o **nome**: a aba "Iniciais" guarda tanto a petição inicial nova (quadro) quanto o honorário de processo já em andamento (`doProcesso`). Considerar renomear ou separar a aba no futuro. Não mexer agora. |
| **Processo digitado em texto** | Inicial, Acordo, Alvará, Agenda; as telas novas (Passos, peça avulsa) usam seletor de processo | Medição de 12/11: 10 números sem cadastro e 33 processos sem cliente; repetir a medição. |

## 4. Telas auditadas (Revisões, Conversas, Próximos passos, ficha do processo)
Medido em 14 telas × 2 larguras: botões e campos sobrepostos, botão coberto por outro elemento, texto cortado dentro do botão, rolagem lateral, altura mínima de toque (36 px) e estilo dos botões.
- **Sobreposição de campos/botões: nenhuma encontrada** nas folhas e fichas novas, nem em 390 px. Nenhuma rolagem lateral. Nenhum texto cortado. O botão Enviar da conversa fica acima da barra de baixo quando se rola até o fim.
- **Fora do padrão (nada quebra, mas destoa):**
  1. **Três famílias de botão:** `.btn` (40 px, canto 14) nas telas novas; `pt-bt` (46 px, canto 12, azul-marinho, letra 13) na **folha da petição** (antiga); "pílulas" (36–40 px, canto redondo) nos filtros e nas ações pequenas da Conversa. O padrão do app (`botoes-padrao.js`) é cartão arredondado. Recomendo trocar `pt-bt` pelo `.btn` (baixo risco).
  2. **Abaixo do toque mínimo:** "Baixar" na folha (32 px) e o link do cliente na ficha ("Cliente Um", 26 px). Já existiam antes.
  3. **Abas da ficha do processo no celular:** são 8 e só 4 cabem; "Dados" e "Histórico" aparecem cortados na borda sem indicar que dá para rolar para o lado.
  4. **Cartão do passo (advogada):** até 6 botões (De acordo, Ajustar, Dúvida, Editar, Excluir, Conversa), em 2 linhas no celular, com *Excluir* ao lado de *Conversa*. Sugiro mover Editar/Excluir para um "⋯".
  5. **Conversa na aba Conversas (celular):** o campo de mensagem fica no fim da página (conversa longa = rolagem longa). Sugiro fixar o campo no rodapé, como no WhatsApp.
- Imagens da auditoria: pasta de testes (`PRINTS=…`); relatório em JSON no mesmo lugar.

## 5. O que corrigi agora
- **Tipo da peça avulsa (chamado 8):** eu tinha escrito uma lista própria de tipos, contra a sua decisão de 8/12 ("reaproveitar a lista de peças já cadastrada"). Agora o campo "Que peça é" usa o catálogo do sistema + as peças que o escritório cadastrou (`ptTipos` em `cliente/peticoes.js`). Teste em `pecas-avulsas`.

## 6. Ordem sugerida
1. Passo ⇄ Delegada/Agenda nos dois sentidos (§2). 2. Botão Conversa dentro da folha e do leitor (§1). 3. Padronizar `pt-bt` e os dois toques pequenos; fixar o campo de mensagem no celular; indicar rolagem das abas (§4). 4. Decisões suas: unir "tarefa" e "tarefa delegada" na publicação; porta principal da peça de estagiária (Delegadas × Revisões); destino da planilha do Google.
**Para medir com dados reais** (preciso que você autorize o acesso ao banco, ou me diga): quantas Delegadas × Passos × tarefas da Agenda foram criadas no último mês; se a planilha do Google ainda está ligada; quantos passos "De acordo" estão parados.

## 7. Decisões do dono (9/12) e o que foi feito
- **Conversa × Comentário:** manter os dois; botão **Conversa** dentro da folha da petição e do leitor, **sem texto explicativo** na tela (`cvBotaoRev` em `cliente/conversa.js`).
- **Menos botões que criam coisas:** na publicação, de 5 botões (Criar audiência, Criar tarefa, Criar tarefa delegada, Escrever próximo passo, Conversa) para 3 numa seção só, **Providências**: **Agendar** (o editor da Agenda já escolhe audiência/prazo/tarefa), **Delegar tarefa** (advogado/proprietário) ou **Próximo passo** (estagiária, que precisa de conferência) e **Conversa**. Sem textos explicativos. `pbProvidenciasHtml`, `pbAgendar` em `cliente/publicacoes.js`.
- **Passo ⇄ tarefa ⇄ Agenda nos dois sentidos:** concluir a tarefa em Delegadas **ou** o item da Agenda conclui o passo e a outra ponta (servidor, `src/passos.js`). Cancelar na Agenda não conclui o passo. Teste `passo-sincronia`.
- **Revisões → Delegadas:** já é assim no servidor (`src/peticoes.js`): peça de estagiária devolvida ou aprovada cria a tarefa "Ajustar…"/"Protocolar…" em Delegadas, vale também para peça avulsa; conclui sozinha ao reenviar ou protocolar. Nada a mudar.
- **Planilha do Google:** removida (tela de Configurações, "Também na planilha" da Agenda, endereço `/api/planilha-sync`, `cliente/planilha.js`, 4 testes). Ficou só a leitura do mapa de nomes antigo (`src/planilha.js`, rota `GET /api/planilha/ligada`), porque tarefas antigas guardam o responsável como "n:Nome".
- **Texto sobreposto na lista de processos do Próximo passo (print do dono):** os cartões da lista encolhiam dentro da caixa com rolagem (`flex-shrink`). Corrigido em `.pp-pick-i`, `.rw-pick-i`, `.cv-pi`; o teste `auditoria-equipe` agora também acusa texto que passa da borda do botão e usa processos com nomes compridos.
- **Padronização:** botões da folha (`pt-bt`) com a mesma forma/peso do `.btn`, primário igual ao do resto; "Baixar" e o link do cliente na ficha com área de toque ≥ 36 px; campo de mensagem da conversa fixo no rodapé; abas da ficha com degradê na ponta quando há mais abas; cartão do passo com Editar/Excluir atrás do "⋯".
