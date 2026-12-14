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
## Parte 9 — Fichas e modais (estrutural, risco médio) [ ]
Uma só rolagem; cabeçalho e rodapé (Salvar/Cancelar) fixos; corpo = `calc(100dvh − …)`; celular bottom sheet; desktop 600–720 (complexas 760–900); teclado virtual (visualViewport); confirmar perda de dados. Dono (14/12): há sobreposição de quadros e textos fora dos quadros CONFIRMADA nas fichas do celular → reproduzir TODAS as fichas (Cliente, Processo, Inicial, Acordo, Alvará, Despesa, Receita, Conta, Tarefa, Audiência, Documento, Construção + as de Agenda/Delegadas/Publicações) a 390 px com prints e lista de defeitos ANTES de corrigir. Mexe no modal global → rodar grupos `telas-isoladas` e `permissoes` completos; percorrer as 12 fichas do roteiro.
## Parte 10 — Fechamento (baixa) [ ]
Remover cálculo morto de `#subtitle`; corrigir doc "Minhas | Escritório"; regerar galeria (4 perfis × 390/1280), rodar `telas-isoladas`+`permissoes` (pendentes desde 14/12), roteiro de homologação do relatório §16; iPhone/Android reais = só o dono.

## Economia de tokens
- Ordem NOVA (dono, 14/12): 1 → 5 (esboço aprovado) → 2 → 4 → 3 → 6 → 7 → 8 → 9 → 10 (bugs primeiro; UX grande só com esboço aprovado).
- Partes 1–4 podem ir juntas num mesmo dia, mas em chamados separados; 6–9 uma por conversa/`/compact`.
- Testes direcionados por parte; grupo completo só nas partes 9 e 10. Galeria: só as telas afetadas (`TELAS=`).
