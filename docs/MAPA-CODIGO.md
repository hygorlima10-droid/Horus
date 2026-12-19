# Mapa do código do Horus (gerado por `cliente/mapa.py`; não edite à mão)

Como usar: ache o assunto aqui, abra só o arquivo certo e leia só a janela de linhas (`sed -n 'A,Bp'`). Procurar um nome: `npm run achar -- termo`.

- **Núcleo:** `cliente/index.fonte.html` (44586 linhas): telas e lógica que não são módulo. Os módulos `cliente/*.js` entram nele por `python3 cliente/montar.py` (entre `/*XX-INICIO*/` e `/*XX-FIM*/`): **edite o módulo, nunca a cópia dentro do núcleo**.
- **Gerado, nunca ler nem editar:** `public/index.html` (minificado, uma linha).

## Módulos do cliente (`cliente/*.js`)

| Arquivo | Linhas | Prefixo | Assunto |
|---|---|---|---|
| acordo-credito.js | 146 |  | CRÉDITO DO CLIENTE NO ACORDO (Fase 3b). O termo de acordo diz o que o devedor paga (ou entrega) ao credor; iss |
| acordo-ficha.js | 551 |  | TERMO DE ACORDO na ficha de minutas (Fase 2 do plano docs/PLANO-TERMOS-ACORDO.md). |
| acordo-vinculo.js | 217 |  | TERMO DE ACORDO ↔ aba TERMOS DE ACORDO (Fase 3a). Copia o que o contrato de honorários faz com a Inicial: |
| agenda-detalhe.js | 330 | agd | AGENDA: DETALHES AO TOCAR, ATALHOS DE STATUS, COPIAR O NÚMERO E MENSAGENS DE WHATSAPP |
| agenda.js | 1367 |  | AGENDA DE PRAZOS PROCESSUAIS, AUDIÊNCIAS E TAREFAS |
| analises.js | 137 |  | PROCESSOS › ANÁLISES: gráficos sobre a atuação do escritório |
| aplicacoes.js | 261 | ap | APLICAÇÕES NOS EXTRATOS — Conferir com o extrato, etapa 2. |
| arquivar-iniciais.js | 103 |  | Arquivar só a inicial, em lote, a partir das colunas do quadro das Iniciais, e sub-abas na tela Arquivados. |
| arquivos.js | 639 | dk | ARQUIVOS DO CLIENTE E DO PROCESSO: a aba "Documentos" das fichas (procuração, contrato, documentos pessoais, p |
| atalho.js | 155 | atl | ATALHO DO IPHONE — Configurações › Atalho do iPhone |
| atendimentos.js | 715 | at | ATENDIMENTOS: gravar a reunião com o cliente, guardar o áudio, transcrever e gerar a "Ficha de atendimento". |
| atualizacao-motor.js | 232 |  | ATUALIZAÇÃO MONETÁRIA: o motor de cálculo (só contas, sem tela; usado pela aba "Atualização" e pelos testes). |
| atualizacao.js | 714 |  | ATUALIZAÇÃO MONETÁRIA (menu: Atualização): cálculo de débito atualizado, no formato do demonstrativo do TJDFT, |
| backup.js | 77 | bk | BACKUP E RESTAURAÇÃO SEGURA |
| botoes-padrao.js | 97 |  | PADRÃO v2 (14/12, aprovado pelo dono no esboço `padrao-botoes.png`): 5 TIPOS, uma cor por função, tamanho pelo |
| calendario.js | 42 | cl | AUDIÊNCIAS NO CALENDÁRIO DO IPHONE |
| catalogo.js | 443 | cat | CATÁLOGO ÚNICO DE CATEGORIAS DE DESPESA |
| categorias.js | 308 |  | CATEGORIAS: ícones e cores, lançamentos dentro de cada categoria (Análises) |
| cliente-ficha.js | 286 |  | Ficha ampliada do cliente: a seção "Qualificação para procurações e contratos" no cadastro do cliente (sexo, n |
| cliente-pj.js | 96 |  | Cliente PESSOA JURÍDICA no cadastro (dentro de "Qualificação para procurações e contratos"): escolher Pessoa f |
| conferencia.js | 186 | cx | CONFERIR COM O EXTRATO — o caminho de VOLTA da leitura de extratos. |
| configuracoes.js | 54 | cf | CONFIGURAÇÕES: aba nova que concentra o que é de administração. |
| conflito.js | 68 | cfl | CONFLITO DE EDIÇÃO E CARGA SEM TETO — Fase 3, etapa 3.10 |
| contracheque.js | 324 | ccq | CONTRACHEQUE — perfil familiar com Finanças: salário de servidor com descontos em folha, serviços extras e con |
| conversa.js | 369 |  | CONVERSA: botão flutuante 💬 (folha compacta com "Ampliar"), dentro de um item (botão "Conversa" no cartão do P |
| delegada-agenda.js | 83 |  | Tarefa delegada criada de dentro de uma tarefa (ou prazo) da Agenda: serve para a tarefa COMPLEMENTAR (ex.: ti |
| delegada-pecas.js | 137 |  | Sugestões de peças e prazos para a TAREFA DELEGADA (publicação, Agenda e a ficha da aba Delegadas). |
| delegada-pub.js | 83 |  | Tarefa delegada criada de dentro da publicação (terceiro botão ao lado de "Criar audiência" e "Criar tarefa"). |
| delegadas.js | 907 | dg | DELEGADAS — a "planilha" de tarefas delegadas da equipe, dentro do app (substitui a do Google Sheets). |
| despesas.js | 110 | dsp | SUB-ABA "DESPESAS" — Finanças › Despesas (depois da PF; no familiar, depois de "Salário e fixos") |
| documentos.js | 299 | dcm | DOCUMENTOS — "Enviar documentos": além do extrato, o app lê boleto, Pix "copia e cola" e comprovante de pagame |
| duplicidade.js | 82 | dup | TAREFA OU PRAZO JÁ EXISTENTE — antes de cadastrar, o app olha o MESMO PROCESSO e avisa se já há algo parecido: |
| entradas.js | 131 | ent | SUB-ABA "ENTRADAS" — Finanças › Entradas (depois de Despesas; o familiar não tem) |
| escritorio.js | 218 |  | Configurações › Advogados e escritório (só o proprietário muda): a qualificação de cada advogado para as procu |
| extrator-pessoa.js | 219 |  | Extrator de dados pessoais a partir do texto lido de um documento (RG/CIN, CNH, CPF, comprovante de residência |
| extratos-contas.js | 180 | exc | EXTRATOS: CONTAS COM LOGO E RECONHECIMENTO EM 3 NÍVEIS — Fase 3, etapa 3.9 |
| familiar-fin.js | 103 | ffn | FINANÇAS DO FAMILIAR — o familiar com o módulo "Finanças pessoais" liberado vê só a parte pessoal (PF): |
| familiar-inicio.js | 108 | fmi | INÍCIO DO FAMILIAR — tela enxuta: saudação + Central de atenção com os próximos vencimentos (esboço aprovado e |
| familiar.js | 27 | fam | FAMILIAR — conta de um familiar do proprietário (ex.: irmão) só com os módulos liberados (Construção e/ou Fina |
| fatura.js | 340 | fat | FATURA DO CARTÃO DE CRÉDITO — Extratos › aba "Cartão de crédito" |
| fichas-padrao.js | 88 |  | FICHAS (Parte 9 da auditoria, 14/12): regras comuns a todas as fichas (.overlay > .modal). |
| fichas.js | 37 |  | FICHAS DE CADASTRO — Onda 3b |
| financas-botoes.js | 30 |  | Finanças: todos os botões no padrão de cartão do app (36 px, cantos arredondados, cor pela função; nenhum só d |
| futuro.js | 136 | fut | FUTURO — Fase 3, etapa 3.7 (Análises > Futuro; só o proprietário) |
| icones.js | 92 | ic | BANCO CENTRAL DE ÍCONES — base técnica, sem efeito visual (Fase 2, etapa 2.1) |
| importacao.js | 567 | imp | IMPORTAR PROCESSOS DO DIÁRIO OFICIAL |
| info.js | 117 |  | "i" ÚNICO do app (10/12, decisão do proprietário: legenda que ensina a usar vira um "i" com bolha; nada de tex |
| leitor-geral.js | 798 |  | LEITOR GERAL DE DOCUMENTOS (objeto LeitorGeral) — lê extrato, boleto e comprovante SEM modelo por banco, para  |
| ler-documento.js | 330 | ld | Ler dados de um documento (RG/CIN, CNH, CPF, comprovante de residência) e preencher a ficha do cliente.  Prefi |
| ligacoes.js | 158 | lg | LIGAÇÃO ENTRE OS ATOS E O PROCESSO — correções da análise de interligação (12/11/2026) |
| linha-cliente.js | 219 | lc | LINHA DO TEMPO DO CLIENTE — tudo o que aconteceu com o cliente, numa tela só. |
| lote-agenda.js | 202 | lt | AÇÕES EM VÁRIOS ITENS DA AGENDA |
| minutas-aba.js | 252 |  | Aba MINUTAS (menu lateral): as minutas geradas ou guardadas como rascunho, com busca e filtro por modelo, e o  |
| minutas.js | 519 |  | Gerar minuta: a FICHA DA MINUTA (folha aberta pelos atalhos de todos os lugares e pela aba Minutas): procuraçã |
| modulo-financeiro.js | 488 | mf | FINANCEIRO E CONSTRUÇÃO — Fase 2, etapa 2.4 (só o proprietário enxerga estas telas) |
| modulo-juridico.js | 229 | mj | RESUMO DOS MÓDULOS JURÍDICOS — Fase 2, etapa 2.3 |
| modulo.js | 430 | md | PEÇA PADRÃO DO MÓDULO — Fase 2, etapa 2.2 |
| notas-fiscais.js | 1364 | nf | NOTAS FISCAIS (NFS-e Nacional) — Fase 1. O proprietário e cada advogado com a caixa "Notas fiscais" (notas.emi |
| notificacoes.js | 170 |  | NOTIFICAÇÕES NO IPHONE (Web Push): resumo do que vence hoje, às 10h, e alertas novos do app |
| obra7.js | 448 |  | CONSTRUÇÃO 7B e 7C: financiamento, medições, juros de obra, caixa próprio, checklist, |
| orcamento.js | 150 | orc | ORÇAMENTO POR CATEGORIA — Fase 3, etapa 3.5 (só o proprietário) |
| padrao-visual.js | 38 |  | Padrão visual: chave liga/desliga igual à do iPhone + três reparos de layout vistos no celular (20/11). |
| pagamento-direto.js | 250 | pd | PAGAMENTO SEPARADO — processos em que o pagador (ex.: o Murilo) paga a parte de cada advogado, direto a cada u |
| papel.js | 146 | pp | O APLICATIVO POR PAPEL — Fase 5, etapa 5.7. |
| pdf-simples.js | 54 |  | PDF SIMPLES (sem biblioteca): páginas A4 com texto pesquisável (Helvetica e Helvetica-Negrito, codificação Win |
| pendencias.js | 56 | pd | PENDÊNCIAS — Onda 2 da auditoria |
| pergunte.js | 438 |  | PERGUNTE AO APP + ajustes de uso (alertas, metas com plano, busca ampliada, atalhos dinâmicos, desfazer) |
| peticoes-leitor.js | 558 | pl | LEITOR DE PETIÇÃO — comentários no texto (nível 2) |
| peticoes.js | 284 | pt | PETIÇÃO PARA CORREÇÃO/REVISÃO — aba Iniciais |
| prazos.js | 290 | dx | DIAS SEM EXPEDIENTE e CONTAGEM DE PRAZOS. |
| processos.js | 1186 |  | PROCESSOS: cadastro dos processos (com ou sem honorários) em uma lista única |
| proximos-passos.js | 334 |  | Aba PRÓXIMOS PASSOS (menu lateral): o que fazer em cada processo, escrito pela equipe e CONFERIDO por advogado |
| publicacoes.js | 1011 |  | PUBLICAÇÕES DO DIÁRIO OFICIAL (DJEN) + PRAZOS PROCESSUAIS |
| quadros.js | 135 | qd | QUADROS E BOAS-VINDAS |
| qualificacao.js | 307 |  | Qualificação do cliente para procurações, declarações e contratos (parte pura, sem tela: testada em Node). |
| redistribuir.js | 163 |  | Redistribuir saldo — parcelas dos honorários (ficha da Inicial) e do Acordo. |
| relatorios.js | 238 |  | RELATÓRIOS PARA IMPRIMIR (ou salvar em PDF) |
| repasses.js | 275 | rc | DIVISÃO DOS HONORÁRIOS E REPASSES ENTRE ADVOGADOS — Fase 5, etapa 5.6 |
| repetir.js | 133 | rp | TAREFAS QUE SE REPETEM |
| responsaveis.js | 234 | es | ADVOGADOS RESPONSÁVEIS E ESCOPO "MEUS / ESCRITÓRIO" — Fase 5, etapa 5.4 |
| revisao-diario.js | 218 |  | Revisão de ligações assistida pelo Diário Oficial. |
| revisoes.js | 202 |  | Aba REVISÕES (menu lateral): um lugar só para tudo que está em conferência. |
| saude.js | 433 | sd | SAÚDE DOS DADOS — Configurações › Saúde dos dados. |
| scanner.js | 640 | sc | ESCANEADOR — "Scanner › Escanear documento": a câmera do celular vira um scanner. |
| seguranca.js | 178 | sg | LIXEIRA E REGISTRO DE AÇÕES — telas de Configurações |
| simulador.js | 226 | sim | SIMULADOR FINANCEIRO — Fase 3, etapa 3.6 (Análises > Simulador; proprietário, advogado e familiar) |
| tela-iphone.js | 19 |  | TELA DO IPHONE (app na tela de início, 1/12): depois de fechar o teclado, o Safari às vezes deixa a "área da p |
| terceiros.js | 97 | ter | COMPRAS PARA TERCEIROS — "alguém me pede para comprar alguma coisa e me paga por Pix" |
| usuarios.js | 267 | us | USUÁRIOS E CONVITES: Configurações › Usuários (só o proprietário) |
| visitas.js | 383 | vs | VISITAS AO ESCRITÓRIO: sub-abas "Visitas" e "Relatório" dentro da aba Atendimentos (não existe aba nova). |
| visualizador.js | 166 | vz | VISUALIZADOR DE ARQUIVOS — "Conferir": abre o documento DENTRO do app (sem baixar e sem sair para outra aba). |

## Servidor (`src/*.js` e `src/minutas/*.js`)

| Arquivo | Linhas | Assunto |
|---|---|---|
| src/acesso.js | 391 | Acesso individual do Horus: e-mail + senha, sessões guardadas no banco (cada uma pode ser encerrada), bloqueio |
| src/advogados.js | 47 | Advogados participantes: grava, em cada processo, Inicial, Acordo e Alvará, quais dos NOSSOS advogados (as OAB |
| src/atalho.js | 97 | Atalho do iPhone: extrato do banco enviado pelo celular, com código e caixa de entrada por pessoa. |
| src/atendimentos.js | 215 | ATENDIMENTOS: gravação da reunião com o cliente (áudio no R2) + transcrição (src/transcricao.js). |
| src/auditoria.js | 134 | Registro de ações (rotas /api/auditoria) e a lixeira de 30 dias (rotas /api/lixeira). |
| src/avisos.js | 168 | Avisos no celular de cada pessoa e rastro da equipe (Fase 5, etapa 5.8). |
| src/calendario.js | 121 | Audiências no calendário do iPhone (e Google Agenda / Outlook): um link de calendário (.ics) só de leitura, po |
| src/capacidades.js | 111 | CAPACIDADES (perfis personalizados): a lista de caixas de seleção que o proprietário marca em Configurações ›  |
| src/colecoes.js | 53 | Tabela de coleções do banco: quem pode abrir cada uma pela API /api/db (e /api/lote). |
| src/conversa.js | 179 | Conversa dentro de um item (próximo passo, revisão de Inicial, processo ou publicação): uma conversa por item, |
| src/datajud.js | 96 | DataJud (CNJ): dados da capa de um processo a partir do número CNJ |
| src/djen.js | 514 | Publicações do Diário de Justiça Eletrônico Nacional (DJEN/CNJ) |
| src/documentos.js | 442 | Documentos do cliente e do processo (arquivos no R2) — D1 do estudo docs/ESTUDO-MINIMALISMO-E-DOCUMENTOS.md |
| src/google.js | 28 | Entrar com o Google (OAuth "authorization code" com PKCE). Só entra quem já tem acesso cadastrado no Horus: o  |
| src/index.js | 821 | Servidor do Horus (Cloudflare Worker + banco D1). |
| src/indices-atualizacao.js | 56 | Índices oficiais da ATUALIZAÇÃO MONETÁRIA (aba "Atualização"), buscados sozinhos no Banco Central (SGS) e guar |
| src/indices.js | 69 | Índices oficiais de custo da construção, buscados sozinhos (usados na Construção › Calculadora). |
| src/lote.js | 61 | Gravação em lote, tudo ou nada: POST /api/lote { ops: [ { acao: 'gravar', colecao, id, dados } / { acao: 'excl |
| src/migracao.js | 21 | Migrações de dados que rodam sozinhas, uma vez, na primeira requisição depois da atualização. Cada uma é uma ú |
| src/minutas.js | 280 | Minutas (procuração, procuração para vistas, declaração de hipossuficiência, contrato de honorários) em PDF. |
| src/nfse.js | 355 | Rotas da emissão de NFS-e pelo Horus (Fase 3). O PROPRIETÁRIO e o ADVOGADO com a caixa `notas.emitir` (a tabel |
| src/paginas.js | 90 | Páginas de entrada do Horus (login, criar acesso, recuperar). Uma só moldura para as três. */ |
| src/passos.js | 38 | Próximo passo ⇄ tarefa (Delegadas) ⇄ compromisso (Agenda). |
| src/pecas.js | 240 | PEÇA SUGERIDA PARA CADA ATO, DESPACHO OU DECISÃO (CPC) |
| src/peticoes.js | 430 | Petição para correção/revisão (aba Iniciais) — arquivos no R2, controle no banco. |
| src/planilha.js | 17 | Planilha do Google (Controle de Petições): a ligação foi DESATIVADA por decisão do dono (9/12) — hoje as taref |
| src/politica.js | 298 | Política de acesso (Fase 5): o que cada papel pode ler e gravar. Tudo é decidido aqui, no servidor; a tela só  |
| src/push.js | 54 | Notificações push (Web Push, RFC 8030/8291/8292) para o app instalado na tela de início. |
| src/responsaveis.js | 156 | Advogados responsáveis (Fase 5, etapa 5.4): |
| src/restauracao.js | 182 | Restauração segura de backup (rotas /api/restaurar/...). |
| src/resumo-atendimento.js | 151 | FICHA DE ATENDIMENTO: resumo do caso narrado pelo cliente, feito a partir da transcrição. |
| src/teste.js | 38 | Rotas SÓ para os testes automáticos (test/rodar.mjs): limpam o D1 e o R2 e recarregam a semente, para reaprove |
| src/transcricao.js | 64 | TRANSCRIÇÃO DE ÁUDIO (atendimentos): provedores intercambiáveis. |
| src/usuarios.js | 186 | Usuários e convites (Fase 5, etapa 5.2): rotas /api/usuarios, só do proprietário. |
| src/visitas.js | 20 | VISITAS AO ESCRITÓRIO (coleções `visitas` e `relatoriosVisitas`): quem foi ao escritório, o que queria, quem p |
| src/minutas/acordo.js | 365 | Termo de acordo: monta as cláusulas a partir de BLOCOS de pagamento. Dois tipos: JUDICIAL (petição ao juízo pa |
| src/minutas/base.js | 244 | versaletes: letra por letra (o texto é escapado depois de separar as letras; senão o "amp" de "&amp;" virava l |
| src/minutas/contrato.js | 202 | percentual por extenso: 30 → "trinta"; 12,5 → "doze vírgula cinco" */ |
| src/minutas/extenso.js | 33 | feminino: "uma", "duas", "duzentas" (parcelas, vezes); só para números abaixo de um milhão, que é o que cabe e |
| src/minutas/modelos.js | 163 | Declaração de hipossuficiência de pessoa jurídica: a declarante é a empresa, por seus representantes (texto su |
| src/minutas/montar.js | 31 | arquivos que o papel timbrado e o texto usam (as fontes são da Microsoft e ficam no R2; as imagens são do escr |
| src/minutas/paginado.js | 178 | Documentos de várias páginas (contrato) no Worker (portado de docs/poc-minutas/motor-paginado.mjs): paginação  |
| src/minutas/partes.js | 42 | As partes de uma minuta (outorgantes, contratantes, declarante): pessoa física ou jurídica. |
| src/minutas/rodape.js | 28 | Rodapé do papel timbrado, montado com os dados do cadastro do escritório (documento "firma" da coleção `escrit |

## Testes

Rodar: `node test/rodar.mjs <teste> [<teste>…]` (o runner sobe o servidor do grupo certo). Lista: `node test/rodar.mjs --lista`. Log de cada teste: `/tmp/horus-testes/<teste>.txt` (`grep FALHA`).
