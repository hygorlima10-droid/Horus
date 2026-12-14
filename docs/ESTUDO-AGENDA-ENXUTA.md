# Estudo: Agenda mais clara (14/12/2026) — só esboço, nada alterado no app
Pedido do dono: (1) Meu dia e Lista confundem atrasados, hoje e outros dias; (2) calendário grande com as tarefas dentro de cada dia, sem lista embaixo, bonito e funcional (o ControlJus que ele usava era feio); (3) ver o que é redundante nas sub-abas e enxugar.
Esboços (dados fictícios): `docs/esboco-agenda-subabas.png`, `docs/esboco-agenda-listas-a-d.png`, `docs/esboco-agenda-calendario.png`.

## Achados da auditoria (celular 390 px, 17 itens de teste)
- Cartões todos iguais e altos (~170 px, 4 ações à mostra): a Lista tem 4 telas de rolagem.
- Cabeçalho de "Hoje" pequeno e igual ao dos outros dias; sem contagem por faixa.
- Ordem diferente: Meu dia põe Atrasado por último; Lista e Semana põem primeiro.
- Números diferentes para a mesma agenda: Resumo "Atrasados 2", Meu dia "4", menu lateral 5 (Resumo/menu contam só pela data fatal; Meu dia conta também o "trabalhar até").
- Selo de dias ("5 dias úteis") é do fatal mas parece do trabalho; "sem responsável" em quase todo cartão; audiência que passou fica em bloco à parte.

## Propostas (A–D: listas; E/F ainda não pedidas)
- **A** mesma ordem em todas as telas: Atrasado → Hoje → Amanhã → Esta semana → Mais adiante.
- **B** faixas coloridas com contagem; "Mais adiante" recolhida.
- **C** cartão compacto de 2 linhas; ao tocar abre com datas e ações; bolinha ✓ continua.
- **D** regra única: atrasado = passou o dia de agir (trabalhar até; sem ele, o fatal) e não foi feito; menu = atrasados + hoje; Resumo e Meu dia iguais; números do Resumo abrem a Lista filtrada.
- **E** (oferta) juntar "audiência que passou" aos atrasados e separar "prazo vencido" de "trabalho atrasado". **F** (oferta) tirar "sem responsável" fora do modo "todos"; selo de dias diz o que mede.

## Sub-abas: de 6 para 4 (recomendado)
Resumo · Meu dia · **Calendário** (botão Mês|Semana dentro) · **Lista** (botão Lista|Quadro dentro, filtros Atrasados/Hoje/Semana/Tudo). Resumo perde só "Próximos compromissos" (repete a Lista). Sub-aba lembrada: "semana"/"mês" abrem o Calendário; "quadro" abre a Lista em Quadro. Alternativa de 3 (sem Resumo) descrita no esboço; não recomendada (Iniciais/Acordos/Alvarás têm Resumo primeiro).

## Calendário grande
Desktop: mês inteiro, faixas de 1 linha por tipo (prazo vermelho, audiência azul, tarefa âmbar, peça pronta verde, feito riscado cinza, atrasado com contorno vermelho e "!"), até 3 por dia + "+N mais", hoje com contorno dourado, feriado/recesso com etiqueta. Clicar na faixa abre o cartão; clicar no vazio cria compromisso na data; arrastar para mudar data é opcional. Celular: faixas curtas (hora ou 1ª palavra); tocar no dia abre a "folha do dia" (cartões compactos + "Novo neste dia"); Semana = um dia por linha. Sem lista embaixo.

## Aguardando o dono
Aprovar A–D, a redução 6→4 e o calendário (e se quer E, F e o arrastar). Código afetado: `cliente/agenda.js` (agVistaSemana/Mes/Lista, agMeuDiaHtml, agCartao, agAtualizarBadge, abas em `agMontarTela`), `agenda-detalhe.js`; testes agenda-pronta, agenda-enxuta, agenda-trabalho, agenda, agenda-lote, agenda-detalhe, titulos-celular precisarão de ajuste.
