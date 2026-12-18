# Diagnóstico de experiência (12/12/2026) — só leitura, nada foi mudado nas telas

Feito depois da auditoria externa (ChatGPT). Percorri **todas as telas do menu** para 4 perfis (proprietário, advogada, estagiário, secretária), no celular (390 px) e no computador (1280 px), com dados inventados. Foram ~150 prints e medidas por tela (controles tocáveis, palavras, sub-abas, problemas de desenho). Refazer: `SHOTS=/pasta TEMPO_MS=1500000 node test/rodar.mjs diagnostico` (relatório em `ux-relatorio.json`). Prints de exemplo: `docs/diagnostico-ux-telas-pesadas-celular.png` e `docs/diagnostico-ux-inicio-celular.png`.

## 1. Tamanho do menu (o que aparece de verdade)
| Perfil | Itens no menu lateral | Barra de baixo (celular) |
|---|---|---|
| Proprietário | 28 (a auditoria contou 36 no código, mas 6 já estão escondidos) | 6: Início, Iniciais, Acordos, Alvarás, Finanças, Mais |
| Advogada | 26 | 6 (igual) |
| Estagiário | 18 | 6 (troca Finanças por Agenda) |
| Secretária | 12 | 5: Início, Agenda, Clientes, Atendimentos, Mais |

No celular do proprietário: 7 telas a 1 toque (barra de baixo) e 19 a 2 toques (Mais → item). Ninguém passa de 2 toques para chegar a uma tela. O custo está no que vem **dentro** das telas.

## 2. As 10 telas mais carregadas (controles tocáveis visíveis ao abrir)
Delegadas 38 (desktop; 18 no celular) · Finanças › Visão geral 30 · Divisão do mês 28 · Iniciais 19 (54 no estagiário, por causa dos botões "Avançar" de cada cartão) · Publicações 22 · Agenda 21 · Alvarás 20 · Hygor (PJ) 19 · Configurações 19 · Pessoa física 18.

## 3. O que pesa (achados, do mais para o menos importante)
1. **Dois andares de abas em quase toda tela de trabalho.** Agenda, Publicações, Alvarás e Iniciais têm "Meus / Escritório" **e**, logo abaixo, outra fileira (Resumo, Meu dia, Semana, Mês, Lista, Quadro…). São 2 escolhas antes de ver o conteúdo; a Agenda tem 6 sub-abas.
2. **Finanças com 9 sub-abas numa fileira que rola de lado** (Visão geral, Divisão do mês, PJ, PF, Despesas, Entradas, Patrimônio, Orçamento, Análises): as últimas ficam fora da tela no celular. Depois do menu enxuto, essa fileira virou o único caminho para 6 delas.
3. **Visão geral e Divisão do mês repetem o mesmo começo** (cartão "Patrimônio líquido", reserva etc.): duas abas lado a lado mostrando quase a mesma coisa.
4. **Delegadas é a tela mais pesada**: 5 abas, busca, fileira de pessoas, 2 filtros, "Só atrasadas" e "Delegar tarefa" antes do primeiro cartão (18 controles pequenos).
5. **Quatro portas para "trabalhar um caso com alguém"**: Conversas, Revisões, Próximos passos, Delegadas (mais Agenda). Cada uma tem sentido, mas o usuário novo não sabe qual usar.
6. **Subtítulo cortado em todas as telas do celular** (ex.: "Todas as suas conversas · dúvidas e deci…"): texto explicativo que não cabe e vira ruído. Candidato a sumir ou encurtar no celular.
7. **Itens repetidos no menu**: "Backup e restauração" e "Exportar lista (CSV)" aparecem no menu **e** dentro de Configurações; "Fechamento do mês" e "Relatório do Murilo" são de uso eventual e ocupam lugar no grupo Financeiro.
8. **Botões flutuantes (conversa e +)** cobrem o canto inferior direito de quase toda tela do celular e chegam a tapar botões como "ver recebimentos".
9. **Aviso de backup no topo do Início e de Configurações**: bom como alerta, mas aparece em várias telas ao mesmo tempo.

## 4. Problemas de desenho encontrados pelo verificador (a corrigir sem mudar a estrutura)
- Subtítulo cortado em todas as telas do celular (item 6).
- Delegadas (desktop): 18 botões/seletores abaixo do tamanho mínimo de toque (Cliente▾, Processo▾, responsável▾…).
- Iniciais (estagiário, desktop): 12 alvos pequenos ("Avançar ›" e "⋯").
- Alvarás: "⋯" pequeno e textos de fase espremidos ("Petição de levantamento protocolada").
- Publicações: nome do advogado cortado ("Dono Teste · 60456/GO"); Agenda: título longo cortado.
- Sem erros de JavaScript em nenhum perfil nem aparelho.

## 5. O que está bom (preservar)
Tema e identidade consistentes; barra de baixo curta e igual nos perfis; secretária e estagiário já veem um app bem menor; nenhuma tela passa de 2 toques; Configurações organizada em lista com texto de apoio.

## 6. Propostas (para você aprovar, com esboço, antes de eu mexer)
- **A. Um andar só de abas**: "Meus/Escritório" vira um filtro pequeno ao lado do título (ou chip), e fica só a fileira de sub-abas.
- **B. Finanças**: reduzir a fileira (Visão geral + Divisão do mês em uma só; PJ/PF juntas em "Contas"; Despesas/Entradas/Orçamento/Patrimônio/Análises em "Mais ›").
- **C. Delegadas**: filtros escondidos atrás de um botão "Filtrar"; só busca + "Delegar tarefa" à vista.
- **D. Menu**: tirar Backup e Exportar (já estão em Configurações); mover Fechamento do mês e Relatório do Murilo para dentro de Finanças.
- **E. Celular**: esconder os subtítulos; recuar os botões flutuantes quando houver botão no mesmo canto.
- **F. Teste-guarda de complexidade**: máximo de itens de menu e de controles por tela; quem passar precisa justificar no teste.

## 7. Depois das propostas A–F (13/12/2026, celular 390 px, medido por `test/guarda-complexidade.test.mjs`)
| Medida | Antes | Agora |
|---|---|---|
| Itens no menu (proprietário / advogada / estagiário) | 28 / 26 / 18 | 24 / 23 / 16 |
| Fileiras de abas por tela | 2 | 1 |
| Maior fileira de abas | 9 (Finanças) | 6 (Agenda); Finanças 5 |
| Controles à vista: Delegadas | 18 (celular), 38 (desktop) | 6 |
| Controles à vista: Finanças › Resumo | 30 + 28 (duas abas) | 35 numa só tela (exceção justificada) |
Exceções justificadas no teste: Finanças › Resumo (proprietário e advogada, até 36) e Iniciais do estagiário (até 46, botões "Avançar" de cada cartão). Limites: menu 26/24/18, 1 fileira de abas, 6 abas por fileira, 30 controles; o teste falha se passar.
