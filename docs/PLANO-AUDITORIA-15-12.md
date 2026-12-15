# Plano de ação — relatório de auditoria (14/12, 486 telas) — aplicar em PARTES
Cada parte = 1 chamado curto: ler só o que está aqui, editar, teste direcionado, `montar.py`, DECISOES+RETOMADA, commit/push. Marcar [x] ao fechar.
Conferido no código antes de planejar (não confiar cegamente no relatório):
- CONFIRMADO: Início › Prazos mistura escopo (`cliente/agenda.js:213` usa `agAbertos()` sem `agEscopoLista` e compara `i.data`, não `agDataAgir`).
- CONFIRMADO: Quadro por urgência usa `i.data` (`agColunas`, agenda.js:778-782) em vez de `agDataAgir`/`agMotivoAtraso`.
- NÃO PROCEDE / checar na parte 1: "Atrasados6/Hojeo/7 diaso" — o código põe o número em `<small>` com espaço (agenda.js:563); provável leitura errada da imagem. Só abrir a tela e confirmar.
- NÃO PROCEDE: data `mm/dd/yyyy` — `<html lang="pt-BR">` já existe; é o Chromium sem locale. Corrigir no gerador (`locale:'pt-BR'`).
- DECIDIDO (14/12): `delegadas` continua visível para a equipe toda; não mexer em `src/politica.js`.
- Já existe `cliente/botoes-padrao.js` (ouro=criar, verde=pagar, vermelho=excluir, cinza=resto; cartão 36 px) — a parte 5 amplia/aplica, não parte do zero.
- Doc: `MUDANCAS-PARA-AUDITAR.md` diz "Minhas | Todas"; a tela usa "Minhas | Escritório".

## Parte 1 — Coerência dos números (bug, alta) [x] feita 14/12 (agenda.js agRenderInicio e agColunas; teste agenda-coerencia; chips "Atrasados 2" conferidos: o relato "Hojeo" era leitura errada da imagem)
Início › Prazos processuais usa `agEscopoLista(agItens())` + `agDataAgir` (mesma regra do Meu dia); Quadro por urgência usa `agDataAgir`/`agMotivoAtraso` (data fatal vira info secundária do cartão); confirmar chips "Atrasados 6/Hoje 0" na tela. Teste: novo `agenda-coerencia` (mesmo prazo no Início, Resumo, Meu dia, Lista, Quadro; escopo Minha×Escritório; trabalhar≠fatal) + `agenda`, `agenda-enxuta`, `meu-dia`.
## Parte 2 (DEPOIS da 5, por decisão do dono) — Toques pequenos e respiro (média) [x] feita 14/12 junto com a 5 (tudo ≥ 40/32 px; respiro já existia e agora é testado)
min-height 36 px (celular) / 32 (desktop) em: Dispensar, Dispensar por 5 dias, `pbSeloFora`, filtros Cliente▾/Processo▾/responsável da Delegadas, Avançar ›/Concluir/⋯ do Quadro; `:focus-visible` onde só há hover; `padding-bottom` da lista no celular (último card não fica sob `#btbar`). Gerador: `locale:'pt-BR'` + filtro `TELAS=` para refazer só as telas afetadas. Teste: `toque`, `titulos-celular`, `homologacao-celular`.
## Parte 3 — Textos cortados (média) [x] feita 14/12 (CSS; galeria 12→4 alertas, restam os do calendário/Parte 6)
Quebrar em 2 linhas (sem tooltip): comarca/vara em Processos›Lista; Nome·OAB em Publicações; chip "Aguardando documentação" em Iniciais; partes em Acordos; Alvarás›Fases (colunas largura mín. + rolagem interna, sem rótulo vertical de 16 px); "Patrimônio líquido" em Finanças›Resumo. Teste: auditar com `test/_layout.mjs` nas telas citadas + testes dos módulos.
## Parte 4 — Dois defeitos que o dono relatou (alta; reproduzir ANTES de mexer) [x] feita 14/12 (4a delegadas.js; 4b processos.js prSugVer; testes novos)
(a) Delegadas: digitar/colar número de processo já cadastrado não puxa o cliente (o caminho de `delegadas.js:226` só cobre a escolha na lista da tabela; conferir ficha/celular e número com pontuação). (b) Cadastro de processo novo: a busca de clientes para vincular não funciona (achar a ficha em `cliente/processos.js`/`fichas.js`/`ligacoes.js`). Um teste novo para cada.
## Parte 5 (ANTES da 2) — Padrão único de botões [x] feita 14/12 (esboço aprovado; `cliente/botoes-padrao.js` v2; teste `botoes-padrao`). Falta só o dono olhar no celular/computador.
1) Levantamento automático (script em `auditoria/`) listando todos os botões por classe/cor/altura nas 486 telas. 2) Regra escrita em `botoes-padrao.js` + `docs/` (primário=ouro, secundário=cinza, perigo=vermelho, confirmar=verde; alturas 44 celular essenciais / 36 secundários / 32 desktop; ícone sem "+" no texto). 3) Aplicar a todos (inclui "+ Novo" bege claro do Meu dia × "+ Novo processo" bege escuro). 4) Teste que reprova botão fora do padrão e texto começando com "+". **Perguntar ao dono só 1 coisa:** aprova trocar "+ Novo" por "Novo" (sem "+")?
## Parte 6 — Calendário e folha do dia (UX, média-alta) [x] feita 14/12 (agenda.js agVistaMes/agDiaAbrir; teste agenda-calendario)
Células 132–145 px (desktop)/80–90 px (celular); até 2 chips curtos + "+N"; celular só marcadores+"2 itens"; tooltip com título completo; prioridade fatal>audiência>atrasado; células viram `button`/`role` com Tab/Enter/Espaço + alternativa de teclado ao arrastar (menu "Mover para…"); `agSoltarDia` só com string `YYYY-MM-DD`. Folha do dia: desktop painel lateral 600–680 px; celular bottom sheet 85–90dvh; cabeçalho fixo; grupos Fatais/Trabalhar até/Audiências/Tarefas; "Novo neste dia" fixo no rodapé 44 px. Mostrar esboço ao dono antes (ele aprova esboços).
## Parte 7 — Meu dia em 3 níveis (UX, média) [x] feita 14/12 (agenda.js agMeuDiaHtml; teste meu-dia)
Topo: data + Atrasados/Hoje/7 dias; Hoje dominante (título até 2 linhas, cliente/processo secundário, hora em chip); Atrasado recolhível por tipo; "Próximos 7 dias" recolhido; dinheiro/contas em seção secundária; círculo de concluir 36–44 px sem coluna vazia. Esboço antes.
## Parte 8 — Quadro (média-baixa) [x] feita 14/12 (agenda.js agVistaQuadro/agCartaoQuadro; testes agenda, largura-kanban)
Colunas 230–260 px com rolagem horizontal interna; cartão enxuto (título, data/urgência, responsável; resto ao expandir); menu "mudar situação/data" além do arrastar; Concluir/⋯ 36 (desktop) / 44 (toque).
## Parte 9 — Fichas e modais (estrutural, risco médio) [x]
Uma só rolagem; cabeçalho e rodapé (Salvar/Cancelar) fixos; corpo = `calc(100dvh − …)`; celular bottom sheet; desktop 600–720 (complexas 760–900); teclado virtual (visualViewport); confirmar perda de dados. Dono (14/12): há sobreposição de quadros e textos fora dos quadros CONFIRMADA nas fichas do celular → reproduzir TODAS as fichas (Cliente, Processo, Inicial, Acordo, Alvará, Despesa, Receita, Conta, Tarefa, Audiência, Documento, Construção + as de Agenda/Delegadas/Publicações) a 390 px com prints e lista de defeitos ANTES de corrigir. Mexe no modal global → rodar grupos `telas-isoladas` e `permissoes` completos; percorrer as 12 fichas do roteiro.
## ACRÉSCIMO DO DONO (15/12, 22 prints do iPhone + texto) — Partes 10 a 13 entram ANTES do fechamento (agora Parte 14)
Conferido no código antes de planejar. Lição: o teste da Parte 5 só pegava "+" comum; o app usa o "＋" de largura inteira (U+FF0B) em ~20 botões; e o teste da Parte 9 roda no Chromium, que desenha `input[type=date]` diferente do Safari do iPhone.
## Parte 10 — Sobreposição e conteúdo fora da ficha (bug, alta; reproduzir ANTES de mexer) [x] feita 15/12 (padrao-visual.js: data sem aparência nativa + cartões com espaço; relatorios.js rptCartoes; testes fichas-celular, sobreposicao-telas, relatorios; dono confirma no iPhone)
(a) CAMPOS DE DATA saindo pela direita da ficha no iPhone (8 prints: Calculadora de prazos "Disponibilização no DJe"; Novo item da agenda "Prazo fatal" e "Trabalhar na peça até"; Minuta "Data"; Contrato de mão de obra "Previsão de término"; Construção › Novo item "Prazo"; Extratos "Importar lançamentos a partir de"; Dias sem expediente "Data"). Causa provável: no Safari o campo de data vazio tem largura própria e ignora `width:100%`; hoje só alguns campos têm a correção (`padrao-visual.js:21`, `prazos.js:290`, `visitas.js:376`). Correção: UMA regra global para date/time/month/datetime-local (`-webkit-appearance:none; appearance:none; display:block; width:100%; min-width:0; max-width:100%; box-sizing:border-box`) + varrer as 73 ocorrências de `type="date"`. Honestidade: não tenho Safari aqui (só Chromium); o teste mede no Chromium que nenhum campo passa da borda da ficha, e o dono confirma no iPhone.
(b) CARTÕES SOBREPOSTOS: Finanças › Resumo ("Entenda sua divisão mensal" cortado por cima do cartão Receitas × Despesas, `.fv-entenda`/`.fin-detalhes`) e Extratos › Cartão ("Faturas lançadas": o 2º cartão cobre o 1º, `fatura.js:242`). Hipótese: cartão encolhendo dentro de coluna flex (falta `flex-shrink:0`/altura automática). Reproduzir a 390 px, corrigir e criar um varredor automático "caixas irmãs que se sobrepõem" para rodar em todas as telas do gerador de galeria.
(c) RELATÓRIO DA AGENDA desformatado no celular (`relatorios.js rptTabela`, 5 colunas estouram; coluna "Tipo" vira letra por letra): no celular cada compromisso vira um cartão empilhado (hora · tipo / título / cliente · processo / situação); no computador e na impressão continua a tabela. Teste em 390 px sem rolagem lateral e imprimir ok.
## Parte 11 — Botões fora do padrão (média) [x] feita 15/12
(1) "Ver todos (24)" do Início achatado (`#atencaoMais`, `btn-text` sem padrão, texto quebra em 3 linhas): botão cinza 36/44 px, uma linha. (2) Tirar todo "＋"/"+" dos botões e dos textos de ajuda: Enviar para revisão, Novo passo, Nova minuta, Novo cálculo (+ "Adicionar" da lista), Novo contrato de honorários, Adicionar representante, Criar tarefa delegada, Outro advogado, Cadastrar novo cliente, Comentar a página, "processo novo"/"mesmo…" da importação (vai sair, ver Parte 12). O teste `botoes-padrao` passa a reprovar `+`, `＋` e `✚` no começo do texto. (3) Fichas "Cobrança de cliente" e "Relatório para o Murilo" no padrão v2: Exportar CSV/Copiar/Compartilhar = cinza, Enviar pelo WhatsApp = verde cheio, Dar baixa/Adiar atrasadas = cinza, rodapé fixo, seletores Cliente/Tom com a altura padrão. (4) Construção › barra de 5 botões (Gasto, Aporte, Liberação, Devolver, Saldo): padrão v2, ícone em TODOS (Aporte está sem), grade que não corta "Liberação" (5 colunas no computador, 3+2 no celular).
## Parte 12 — Quadros no celular e retirar o Control Jus (média) [x] feita 15/12
(1) Quadros de Iniciais e de Alvarás › Fases no celular: sem rolagem horizontal; igual ao da Agenda (`ag-qabas`/`qativa` em `agenda.js:20609`): fileira de abas com o nome e a contagem de cada coluna, uma coluna por vez, "Avançar ›/⋯ Mudar situação" nos cartões. Computador continua em colunas (arrastar só lá). Reaproveitar o CSS/JS da Agenda numa função comum em vez de copiar. Teste: 390 px sem rolagem lateral, trocar de aba, avançar cartão.
(2) RETIRAR a importação do Control Jus: apagar `cliente/agenda-importar.js` (329 linhas, `agiAbrir`), a linha do `montar.py:157`, o botão "Importar" do menu da Agenda (`agenda.js:325` e o item no menu `agenda.js:409`), `test/agenda-importar.test.mjs` (e sua entrada em `rodar.mjs` grupo principal) e atualizar `docs/MAPA-CODIGO.md`. NÃO apagar dados: compromissos antigos com `origem:'controljus'` continuam aparecendo (o rodapé "Importado do Control Jus" em `agenda-detalhe.js:140` fica). Sem mexer no servidor (não há rota própria).
## Parte 13 — Relatório do Murilo enxuto + chave Pix (média) [x] feita 15/12 — ESBOÇO DO TEXTO PARA O DONO APROVAR ANTES
Texto novo (`gerarTextoMurilo`, `index.fonte.html` ~12458; sem "Prestação de contas", sem "Murilo, segue…", sem despedida). Exemplo com dados inventados:
```
*1) A receber até 31/12/2026*
*Petições iniciais*
• Ana Souza Lima — Ação de Rescisão Contratual c/c Despejo
   Honorários à vista — R$ 300,00
• Bruno Alves Reis — Ação anulatória, Proc. 0000000-00.2026.8.09.0000
   Parcela 4/7 — R$ 2.000,00

*2) Já recebido em dezembro de 2026*
• 10/12 — Bruno Alves Reis (inicial, parcela 3/7) — R$ 2.000,00
• 10/12 — Espólio de Carlos Dias (inicial, parcela 3/3) — R$ 400,00
Total já recebido no mês (não entra no total a passar): R$ 2.400,00

*TOTAL A PASSAR: R$ 2.300,00*

00.000.000/0001-00
Chave PIX 👆🏽
```
Mantém: seção "Mês seguinte" e "Sem previsão" só quando marcadas (viram "3)" e "4)"), agrupamento por tipo (Petições iniciais, Acordos, Alvarás…), parcela n/N, nº do processo quando houver. A chave Pix sai SOZINHA numa linha com o rótulo embaixo (como no modelo do dono).
DECIDIDO (dono, 15/12): texto aprovado como está acima; SEM botão "Copiar chave Pix" e SEM "Enviar a chave em outra mensagem" (só aumentariam botões sem utilidade). A chave fica só como linha do texto. Teste `cobranca-texto` reescrito com o formato novo.
## Parte 14 — TEMA ESCURO neutro (baixa-média) [x] feita 15/12 (dono escolheu a Opção 2: fundo #242424) — dono NÃO gostou do azulado; pediu cinza-escuro neutro tipo #121212. Esboço A (#121212) e B (#1A1A1A) enviados; aguardar a escolha
Só mudam fundos, bordas e o cinza do texto de apoio em `:root[data-theme="dark"]` (`index.fonte.html:49`); botões, destaques e padrão visual ficam IGUAIS. Opção A: `--bg #121212`, `--surface #1E1E1E`, `--surface-2 #2A2A2A`, `--border #3A3A3A`, `--ink-soft #A8A8A8`. Opção B (mais clara): `#1A1A1A / #262626 / #333333 / #454545 / #B0B0B0`. Conferir cores fixas azuladas (`.ag-qaba.on #1c2a3a`, `ini-hero`, gráficos, `--sw-off`) e regerar a galeria no escuro.
## Parte 15 — Fechamento (baixa) [ ] (era a Parte 10) — ORDEM DO DONO (15/12): grupos completos de teste SÓ aqui; nas Partes 10–14 rodar apenas os testes específicos afetados
Remover cálculo morto de `#subtitle`; corrigir doc "Minhas | Escritório"; regerar galeria (4 perfis × 390/1280, claro e escuro), rodar `telas-isoladas`+`permissoes`+`principal`+`familiar` (pendentes desde 14/12), consertar o teste `publicacoes` (✓ × ⋯), ajustar testes que digitam e cancelam (`.fp-desc [data-fp=descartar]`) e os que dependem de abrir no Início após `reload` (volta à aba no computador), roteiro de homologação do relatório §16; iPhone/Android reais = só o dono.

## Economia de tokens
- Ordem NOVA (dono, 14/12): 1 → 5 (esboço aprovado) → 2 → 4 → 3 → 6 → 7 → 8 → 9 → 10 → 11 → 12 → 13 → 14 → 15 (10–14 vieram dos prints de 15/12; 13 e 14 só depois do esboço aprovado) (bugs primeiro; UX grande só com esboço aprovado).
- Partes 1–4 podem ir juntas num mesmo dia, mas em chamados separados; 6–9 uma por conversa/`/compact`.
- Testes direcionados por parte; grupo completo só nas partes 9 e 10. Galeria: só as telas afetadas (`TELAS=`).


- [x] Parte 15 (fechamento dos testes) — feita em 15/12; resta galeria por perfil e roteiro de homologação §16.
