# Mudanças recentes a conferir (11–14/12/2026) — tela + código

Nomes das fotos: `<perfil>-<aparelho>-<tela>.jpg` em `auditoria-saida/telas/` (ex.: `proprietario-celular-agenda-lista-faixas.jpg`). Funções em `cliente/<módulo>.js` (use `npm run achar -- "nome"`).

## A. Cabeçalho padrão e subtítulos (14/12) — `cliente/responsaveis.js`, `cliente/index.fonte.html`
- O seletor **Meus/Minhas/Minha ↔ Escritório** é a mesma pílula (`#esSel`) em Agenda, Processos, Publicações, Clientes, Iniciais, Acordos, Alvarás e Arquivados (só o proprietário vê onde o escritório inteiro faz sentido; a Agenda tem o seletor para todos).
- Celular: nome da tela em cima, pílula embaixo. Computador (≥ 701 px): pílula ao lado do nome. Nenhuma tela mostra **subtítulo** (`#subtitle` oculto; o texto ainda é calculado em JS — avalie se vale remover o código).
- Alerta no `manifesto.json`: `subtituloVisivel` deve ser `false` em todas as telas; `seletor` mostra as opções (a marcada com `*`).

## B. Agenda enxuta (14/12) — `cliente/agenda.js` (`agMotivoAtraso`, `agResumoDia`, `agCartao`, `agFaixa`, `agVistaLista`, `agVistaMes`, `agVistaSemana`, `agSoltarDia`)
1. **Regra única** de atrasado/hoje: prazo vence → conta pelo dia de *agir* (trabalhar, senão fatal); audiência que passou vira Atrasado (“foi realizada?”). Os números do menu, do Início, do Resumo, do Meu dia e da Lista têm de ser **iguais**.
2. **Faixas** na ordem Atrasado → Hoje → Amanhã → Próximos 7 dias → Mais adiante (recolhida), cada uma com contagem e cor; Atrasado separado em prazo vencido / trabalho atrasado / tarefas / audiências.
3. **Cartão compacto** de 2 linhas que abre ao tocar (datas e ações dentro; botão Detalhes). Selo de dias claro; “sem responsável” só no escopo Escritório.
4. **Sub-abas 6→4:** Resumo · Meu dia · Calendário (Mês|Semana) · Lista (Lista|Quadro); a última usada fica lembrada (localStorage `horus.subaba.v1`).
5. **Calendário grande**: compromissos dentro do dia (faixa por tipo, “Fatal:”/“Trabalhar:”, atrasado com contorno), sem lista embaixo; celular com faixas curtas e **folha do dia**; Semana = um dia por linha.
6. **Arrastar** (só computador): arrastar a faixa para outro dia muda a data; não solta no passado nem “trabalhar” depois do fatal; tem Desfazer. Procure falhas de acessibilidade (não há alternativa por teclado?) e risco de gravar data errada por fuso.
- Fotos: `…-agenda-*` (Resumo, Meu dia, Calendário (Mês/Semana), folha do dia, Lista (faixas), cartão aberto, “Mais adiante”, Quadro, escopo Escritório).

## C. Iniciais, Acordos e Alvarás sem “Recebimentos” (13/12) — `cliente/modulo.js`
Sub-abas: Iniciais = Resumo/Quadro/Lista; Acordos = Resumo/Lista; Alvarás = Resumo/Fases/Lista. Atalhos “Pendente/Vencido/ver todas” levam a **Finanças › Entradas**.

## D. Navegação (13/12) — `cliente/montar.py`, `cliente/index.fonte.html`, `cliente/papel.js`
- Menu lateral: item único **Resumo** em Finanças (Visão geral + Divisão do mês).
- Barra de baixo (celular): Início, Agenda, Processos, Publicações, Finanças, Mais; selo de não lidas em Publicações; variantes por perfil.

## E. Finanças (13/12) — `cliente/modulo-financeiro.js`
5 abas: Resumo · Contas (PJ|PF) · Despesas · Entradas · Mais (Orçamento, Patrimônio e metas, Análises, Fechamento, Relatório). Resumo sem “Mais indicadores” nem avisos de saldo; “Repasses a parceiros” só com valor a pagar > 0.

## F. Publicações e Delegadas (13/12) — `cliente/publicacoes.js` (`pbSeloFora`), `cliente/delegadas.js`
Selo “fora da sua visão” discreto (linha pequena com “ver ›”). Delegadas: busca + Filtrar + Delegar tarefa; abas Abertas | Concluídas | Mais.

## G. Outros (12/12)
Entrada com Google (só cadastrados; `docs/GOOGLE-LOGIN.md`, `paginaSocial` em `src/paginas.js`); perfis personalizados por “caixas” (`src/politica.js`, tela Usuários); perfil Secretária (Visitas, relatório diário); Documentos/Scanner/OCR; `public/sw.js` (clique da notificação só vai a endereços do Horus).

## H. Padrão de botões v2 e coerência dos números (14/12) — `cliente/botoes-padrao.js`, `cliente/agenda.js` (`agRenderInicio`, `agColunas`)
Cinco tipos de botão (atributo `data-bt` no DOM): **Principal** `pri` (ouro cheio; criar/salvar; no máximo 1 por tela), **Confirmar** `ver` (verde cheio; pagar/receber/concluir), **Secundário** `sec` (cinza com borda), **Excluir** `per` (vermelho suave), **Só ícone** `ic` (quadrado); `cmp` = botão-campo (▾). Alturas: principal/confirmar 44 px no celular e 36 no computador; demais 40 e 32. **Nenhum botão tem “+”** no texto nem como ícone (o botão flutuante do canto é a única exceção). Início › Prazos e o Quadro por urgência usam a mesma regra do Meu dia (escopo escolhido + dia de agir). Teste: `test/botoes-padrao.test.mjs`, `test/agenda-coerencia.test.mjs`.
Conferir: dois botões de mesma função com cores ou tamanhos diferentes; botão com texto cortado; mais de um Principal na mesma tela; seletor `Minhas | Escritório` (nome certo da pílula).

## Perguntas específicas para o auditor
- Há alguma tela em que o número mostrado (Atrasado/Hoje/Atrasados no menu) difere do da lista? (compare Início, Resumo, Meu dia e Lista no manifesto/fotos).
- O seletor Minha/Escritório muda de lugar entre telas ou aparece para perfis que não deveriam vê-lo?
- Algum botão importante ficou abaixo de 36 px no celular? (`problemasLayout` no manifesto.)
- A barra de baixo cobre conteúdo ou botões flutuantes em alguma tela?
- Em qualquer perfil, aparece dado que o perfil não deveria ver (valores de honorários, Finanças, Configurações)?
