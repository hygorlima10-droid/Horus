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
