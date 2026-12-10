# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 10/12 ALERTAS FINANCEIROS só do proprietário: `paAlertas()` em `cliente/pergunte.js` devolve vazio para estagiário/advogado/familiar (a estagiária Luiza via "Caixa previsto negativo" calculado no navegador com dados parciais). Teste em `pergunte.test.mjs` (usa `window.__paAlertas`) + 14 testes da Central de atenção passando.
- 10/12 RG OPCIONAL no cadastro (só CPF obrigatório): `cliente/cliente-ficha.js` (sem *), `qlFaltando`/`qlRepFaltando` em `cliente/qualificacao.js` (não cobram RG), servidor `src/minutas.js` (`pessoaOk`/`repOk` com `opc(rg)`), minutas `src/minutas/{contrato,modelos,partes}.js` omitem "portador do RG…" se não houver RG. Teste novo `rg-opcional` (grupo unitários) + `qualificacao` ajustado.
- 9/12 QUADRO DA AGENDA: clicar no cartão abre a ficha da tarefa (`agdAbrir`, listener `click` no `agWrap` em `cliente/agenda.js`; ignora botões/links); atalho de copiar o número do processo no cartão (`pbBtnCopiar` em `agCartaoQuadro`); arrastar entre colunas intacto. Teste `agenda-cartao-ficha` (grupo principal; `PRINTS=<pasta>` tira fotos 1440/390) + regressão `agenda quadros largura-kanban botoes-guarda agenda-detalhe toque`.
- 9/12 DECISÕES da análise (feito): passo⇄Delegada⇄Agenda nos dois sentidos (`src/passos.js`, teste `passo-sincronia`); publicação com seção única **Providências** (Agendar + Delegar tarefa/Próximo passo + Conversa, sem legendas); botão **Conversa** na folha e no leitor (`cvBotaoRev`); **planilha do Google removida** (só resta `GET /api/planilha/ligada` p/ nomes antigos); lista de processos do passo sem texto sobreposto (`flex-shrink:0`); `.pt-bt` padronizado, campo de mensagem fixo, degradê nas abas, ⋯ no cartão do passo. Detalhes: `docs/ANALISE-JURIDICO-REDUNDANCIAS.md` §7.
- 9/12 ANÁLISE do jurídico (sem mudar o app): `docs/ANALISE-JURIDICO-REDUNDANCIAS.md` — conclusões: Comentário × Conversa mantidos (falta botão Conversa dentro da folha/leitor); **defeito**: concluir Delegada/Agenda não conclui o passo (`passoId` ignorado em `delegadas.js`); 6 portas para criar tarefa; telas sem sobreposição, mas `pt-bt` destoa do `.btn`. Teste `auditoria-equipe`. Tipos da peça avulsa agora vêm do catálogo (`ptTipos`).
- 9/12 CHAMADOS 5 a 8: **passos prontos** SISBAJUD/RENAJUD/INFOJUD/SNIPER/SERP-Jud/SERASAJUD/CNIB no formulário do passo (`PP_PRONTOS`, `ppPronto2`); **decisão** na conversa (`/api/conversa/decisao`, banner `#cvDec`, bloco na ficha do processo); **conversa na Agenda** (tipo `agenda`, botão em `agenda-detalhe.js`); **Revisões de outras peças** = petição avulsa (`casoId` vazio + `tipoPeca`/`processo`; `src/peticoes.js` `enviar/nova-peca`, `protocolar`; `cliente/revisoes.js` picker Inicial/Outra peça; `ptAbrirNova`). Testes `chamados-5-7`, `pecas-avulsas` (grupo `peticoes`).
- 9/12 AJUSTES: botão flutuante 💬 usa o ícone `#ic-conversas` da aba Conversas (`CV_ICONE`); Atualização: cálculo de processo com 2+ clientes (sem cliente gravado) mostra "A ou B" no título e pede para abrir e escolher (`auClienteDoCalc`, `cliente/atualizacao.js`); sem acesso ao banco real para ver os outros cálculos (Cloudflare pede login).
- 9/12 CHAMADOS 3 e 4 (ficha do processo + Publicações): abas **Passos** e **Conversa** na ficha do processo (`prEquipe*` em `cliente/processos.js`, `ppFichaHtml`, `cvFichaHtml`); conversa tipo `processo` e tipo `pub` (`itemDe` em `src/conversa.js`; `visaoDePubs` exportada de `src/djen.js`); no detalhe da publicação: seção Equipe com **Escrever próximo passo** pré-preenchido (`ppDePublicacao`) e **Conversa**; janelas de passo/conversa abrem acima da ficha (z-index 170); testes `conversa-processo` e `conversa-pub` (grupo `peticoes`). **Próximo da fila: 5 passos prontos de execução (SISBAJUD, RENAJUD, INFOJUD…).**
- 8/12 CHAMADO 2 (botão flutuante 💬 + arquivar): `#cvFabBtn` ao lado do + (branco → laranja com número vermelho), folha compacta com lista/conversa e **Ampliar** (`cvIrPara`); subaba **Arquivadas** + botão Arquivar em cada conversa (arquivo por pessoa, `doc.arq`; mensagem nova traz de volta); rota `/api/conversa/arquivar` em `src/conversa.js`; teste `conversa-fab` (grupo `peticoes`). **Próximo: chamado 3 (ficha do processo: passos + conversas).**
- 8/12 DECISÃO (sem código): aba **Conversas** + botão flutuante 💬 ao lado do + (branco; laranja + número vermelho de mensagens não lidas; folha compacta com "Ampliar"); conversas saem da Central de atenção. Ordem em `docs/ESTUDO-CONVERSAS.md` (seção DECISÃO DO DONO). Próximo: chamado 1 (aba Conversas).

## Pendências / ofertas abertas
- Análise do jurídico: tudo que o dono aprovou foi feito (9/12). Ofertas abertas: apagar do banco a configuração antiga da planilha (`_planilha/config`, tem uma chave secreta já inútil) e medir uso real (tarefas × passos × agenda) quando o dono liberar o acesso ao banco.
- Plano Revisões/Próximos passos/Conversa (`docs/ESTUDO-REVISOES-E-PROXIMOS-PASSOS.md`): feitos Revisões (Iniciais **e outras peças**), Próximos passos (com passos prontos), Central de atenção + avisos, Conversa (processo, publicação, agenda, decisão). Falta só: pesquisa patrimonial (dono escolhe o sistema antes) e PDF do relatório (futuro).
- **Fila combinada (8/12) — feitos 1 a 8:** restam 9 pesquisa patrimonial (dono escolhe a fonte antes) e 10 PDF do relatório. Revisão de outras peças: peça avulsa só liga a processo; não aparece no quadro de Iniciais (por decisão).
- Fase D (aditivos) e Fase H (documentos assinados): só quando o dono pedir.
- Dono deve reler o extrato do C6 depois de atualizar o app (tela ainda mostrava "lido sem modelo").
- Medir tokens reais de 2-3 tarefas com a skill e informar ao dono.
- Atualização: processo cadastrado sem cliente ligado só acha cliente pelo nome/sugestão; ligar o processo ao cliente em Processos resolve de vez.
- Dono: conferir `ANTHROPIC_API_KEY` (Console da Anthropic × segredo do Cloudflare); depois testar "Pergunte ao app".
- Leitura de RG/CNH/comprovante de endereço sem IA (OCR no aparelho + CEP): proposta feita; dono pode enviar 3-4 exemplos para medir o acerto.

## Armadilhas que já custaram caro
- Editar `cliente/<modulo>.js`, nunca a cópia dentro de `index.fonte.html` (o `montar.py` sobrescreve). Não rodar `montar.py` com teste em andamento.
- `public/index.html` é minificado de uma linha: nunca ler. `DECISOES.md` (390 KB): só `grep`/anexar.
- Teste de extrato: chaves de conta sem `|`; CSS põe texto em maiúsculas (use `/i` ou `textContent`).



