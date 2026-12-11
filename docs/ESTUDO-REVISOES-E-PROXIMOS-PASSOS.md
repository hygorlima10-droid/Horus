# Estudo: Revisões de peças, Próximos passos e Conversa (8/12/2026) — só estudo, nada implementado
Página com esboços: https://claude.ai/artifact/XR59dqA9syTcxKz66mSw3c (privada). Pedido do dono: corrigir peças diversas da inicial (agravo, apelação, interlocutória, peças delegadas), guardar o relatório de próximos passos das estagiárias (PDF `processos_2026.pdf`: 11 processos; polos, situação, última movimentação, providências, prazo estimado, medidas de execução) e criar conversa registrada entre equipe/advogados/proprietário/Murilo; futuro: pesquisa patrimonial e ligações de devedores.

## Como a correção de iniciais é hoje (`src/peticoes.js`, `cliente/peticoes.js`, `cliente/peticoes-leitor.js`)
- Presa ao cartão da Inicial: rota `POST /api/peticoes/enviar/<casoId>` exige `caso.tipo === 'inicial'`; uma petição ativa por Inicial; cada passo move o cartão (A corrigir → Devolvida → Aguardando protocolo → Protocolado); cria/conclui tarefas em Delegadas (se autor é estagiário); chips da Central de atenção.
- Estados: a_corrigir, devolvida, aprovada, protocolada. Arquivos no R2 (`pet/<id>/v<n>`), 25 MB, plano gratuito 10 GB contado só sobre `_peticoes`.
- Tabela `_peticoes` é reservada: FORA do backup e da API genérica. Estagiário vê todas; advogado só do que participa.
- Reaproveitável: leitor (Word/PDF, comentário ancorado, reencontro em nova versão, propor/confirmar resolução), avisos push, guarda-arquivos, Delegadas. O leitor chama sempre `/api/peticoes/…` e lê `ptS.itens` (precisa de "base" parametrizável).

## Proposta recomendada
- **A. Revisões** (menu novo, separado de Iniciais): módulo irmão com coleção/rotas novas (`revisoes`, `/api/revisoes`), ligada ao NÚMERO do processo, estados próprios (com revisor, devolvida, aprovada, pronta p/ protocolo, protocolada), tipo de peça e prazo fatal (Agenda). Leitor reaproveitado com base parametrizada (padrão = atual). Não toca `_peticoes` nem o quadro de Iniciais. Conta de espaço R2 passa a somar os dois.
- **B. Próximos passos**: coleção comum `proximosPassos` (com backup/lixeira/auditoria), campos: processo, tipo do ato, nº do movimento, resumo, pontos favoráveis/atenção, providências[], prazo estimado, medidas de execução (SISBAJUD, RENAJUD, INFOJUD, SNIPER, SERP-JUD, SERASAJUD, natureza jurídica…), status (a conferir → de acordo/ajustar/dúvida → em execução → feito). Aba "Próximos passos" na FICHA DO PROCESSO + tela de conferência no menu + PDF no papel timbrado (motor de Minutas). Pode pré-preencher a partir de Publicações (`src/pecas.js` já dá natureza, peça e prazo). "De acordo" cria tarefa em Delegadas e prazo na Agenda.
- **C. Conversa**: coleção `conversas` ligada a um item (revisão, passo, processo); destinatário, aviso push, Central de atenção, sino com caixa de entrada; só acrescenta, ninguém apaga.
- **D. Futuro**: pesquisa patrimonial/ligações como tipo de item de Próximos passos (seções, fonte e data de cada dado, anexos); definir antes regra de dados pessoais de terceiros (LGPD, fonte lícita, quem lê).
- Ordem: 1) Próximos passos + conferência; 2) Conversa + sino; 3) Revisões; 4) PDF e leitura do relatório pronto; 5) pesquisa patrimonial.
- Segurança da Inicial: coleções novas, rotas `/api/peticoes` intactas, testes de Iniciais/Delegadas a cada etapa (ex.: `peticoes-delegadas-tela`).

## Decisões pendentes do dono
Nomes dos menus; quem revisa peças diversas; quem confere passos (qualquer advogado do processo ou só Hygor/Murilo); visibilidade das conversas; relatório digitado no app ou Word lido pelo app; como entra o arquivo de quem faz peça fora do sistema; regra de dados da pesquisa patrimonial.

---
# PLANO REVISADO (8/12, após as respostas do dono) — vale mais que a seção "Proposta" acima
Página: https://claude.ai/artifact/XR59dqA9syTcxKz66mSw3c (versão 2).
## Decisões já tomadas pelo dono
Nomes "Revisões" e "Próximos passos" mantidos; só advogados e proprietário revisam peças; qualquer advogado do processo confere próximos passos; advogados/Murilo veem as conversas dos seus processos; a estagiária DIGITA o relatório no app (some a leitura de Word/PDF); peça delegada: quem faz precisa de acesso próprio (nenhum externo); pesquisa patrimonial: sistema privado ainda a escolher, advogados do processo + TODAS as estagiárias leem.
## Pedido novo do dono e resposta
1. As revisões de iniciais também constam na aba Revisões, sem mudar o código das iniciais: a aba lê `ptS.itens` (já carregado pelo app para a Central de atenção) e abre a mesma tela por `ptAbrir(casoId)`; etiqueta "Inicial"; sem cópia de dados. O envio de peça pergunta o tipo ("Petição inicial" leva à Inicial e ao fluxo atual).
2. Nada passa batido: tudo cai na Central de atenção do Início (novas origens 'rev', 'passo', 'conv' em `renderPainelAtencao`, `cliente/index.fonte.html`), número no menu, resumo das 10h, item parado > 2 dias úteis fica vermelho e vai ao proprietário.
3. Simplicidade: 8 regras de entrega (um assunto uma porta; uma caixa de entrada; mesmos botões De acordo/Ajustar/Dúvida e Aprovar/Devolver; só 3 campos para registrar um passo (processo, o que fazer, prazo); conversa dentro do item, sem menu; ajuda de 3 linhas e "?" em cada tela; liberar só ao proprietário, depois advogados, depois estagiárias; roteiro de 5 tarefas no celular, máx. 3 toques). Cadeia única: Publicações → Próximos passos → Agenda/Delegadas → Revisões → Protocolo.
4. Menu opcional em grupos (Dia a dia / Peças e conferência / Ferramentas), `dr-grp` já existe; hoje são 13 itens seguidos.
## Etapas (ordem de menor risco)
1 aba Revisões só com Iniciais + Início mostrando "Revisar" (risco nenhum); 2 menu em grupos (se aprovado); 3 Próximos passos digitado + conferência + tarefa/prazo; 4 Conversa; 5 Revisões de outras peças (única que mexe no leitor: base parametrizável); 6 PDF do relatório; 7 pesquisa patrimonial.
## Perguntas que restam ao dono
Menu em grupos sim/não; estagiárias veem só as conversas em que participam (recomendado) ou todas; "parado" = 2 dias úteis; começar pela etapa 1.

# RESPOSTAS DO DONO (8/12, 2ª rodada) — valem mais que o texto acima
1. **Menu em grupos: aprovado.** Dia a dia / Peças e conferência / Ferramentas (feito na etapa 1).
2. **Conversas:** estagiárias só veem as conversas de que participam, mas **qualquer pessoa pode chamar outra para a conversa** (ex.: o proprietário, falando com um advogado, inclui uma estagiária para explicar). Etapa 4 precisa de "Adicionar participante".
3. **"Parado" = 2 dias úteis sem andamento** (feito na etapa 1: `RW_PARADA_DIAS` em `cliente/revisoes.js`, usa feriados do TJGO).
4. **Começar pela etapa 1** (aba Revisões só com as Iniciais): feita em 8/12.
5. **Sem "tipos de peça" próprios nas Revisões.** Reaproveitar a lista de peças processuais já cadastrada (a das Publicações/Configurações que gera as tarefas na Agenda e em Delegadas: `src/pecas.js`, `cliente/delegada-pecas.js`, coleção `pecasAprendidas`). Ela precisa cobrir contestação, manifestação simples, embargos à execução etc.; a ficha de "peça a corrigir" usa essa lista (campo livre quando a peça não estiver nela).
6. **Ícones:** Revisões = folha com lupa e check (`#ic-revisoes`); Próximos passos = três setas enfileiradas, cada uma com um check (`#ic-passos`, já no conjunto de ícones, ainda sem uso). Nenhum ícone se repete no menu (conferido por teste).

# ETAPA 1 FEITA (8/12): aba Revisões só com as Iniciais
- `cliente/revisoes.js` (prefixo `rw`): lê `ptS.itens` (as mesmas petições da aba Iniciais; nada novo no servidor). Listas "Comigo / Em andamento / Concluídas", busca, etiqueta "Inicial", "parada há N dias úteis", botão "＋ Enviar para revisão" (escolhe a Inicial e abre `ptAbrir`), botões Revisar/Ajustar/Protocolar/Abrir e "Abrir leitor" (`leiAbrir`).
- Número vermelho no menu = quantas estão "comigo" (`rwBadge`, `menuNRevisoes`).
- Teste: `test/revisoes-tela.test.mjs` (grupo `peticoes`).

# ETAPA 3 FEITA (8/12): aba Próximos passos
- `cliente/proximos-passos.js` (prefixo `pp`) + coleção `proximosPassos` (permissões em `src/politica.js`, `checarPasso`). A estagiária digita processo / o que fazer / prazo; advogado do processo ou proprietário confere (De acordo / Ajustar com frase / Dúvida com frase); De acordo cria a tarefa em Delegadas (para quem escreveu) e o prazo na Agenda; "Marcar como feito" conclui os dois. Listas Comigo / Em andamento / Feitos, número vermelho no menu, parado = 2 dias úteis.
- Ainda NÃO feito: PDF no papel timbrado, medidas de execução (SISBAJUD etc.), pré-preencher a partir das Publicações, aba na ficha do processo, conversa dentro do passo, origem 'passo' na Central de atenção do Início, aviso push ao conferente.
- Teste: `test/proximos-passos-tela.test.mjs` (grupo `peticoes`).

# ITENS 1 e 2 FEITOS (8/12): Central de atenção + aviso no celular + Conversa
- Central de atenção do Início mostra passos esperando, revisões paradas (proprietário) e conversas com mensagem nova; aviso no celular quando um passo vai para conferência, é aprovado/devolvido ou chega mensagem; resumo das 10h ganhou uma linha.
- Conversa dentro do passo e da revisão de Inicial, com "Chamar alguém" (qualquer participante). Estagiária só vê as conversas de que participa.
- Ainda NÃO feito: pré-preencher a partir das Publicações e passos prontos de execução (item 3), aba na ficha do processo (item 4), Revisões de outras peças (item 5), pesquisa patrimonial (item 6), PDF do relatório (futuro).
