# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `auditoria-final` (varredura longa: estoura os 200 s, igual sem as minhas mudanças), `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 10/12 D1 DOCUMENTOS NO SERVIDOR: `src/documentos.js` (rotas `/api/documentos`: lista/envio/abrir com Range/editar/lixeira 30 dias/restaurar/categorias; coleção reservada `_documentos`; R2 `doc/…`; tipos conferidos pelos bytes; papéis: estagiária vê todas as categorias, exclui só com "excluir"; advogado só o escopo dele; familiar 403); `FONTES_R2` soma documentos; limpeza diária `limparDocumentos`. Sem tela (D2). Teste `documentos` (porta 8825). Backup dos metadados fica para D5.
- 10/12 D0 MEDIDOR ÚNICO DO R2: `calcularUso` (src/peticoes.js) agora soma petições + áudios de atendimentos + extratos recebidos (`FONTES_R2`/`usoOutros`/`usoCompleto`; cada módulo novo de arquivo = 1 linha em FONTES_R2, ex. documentos em D1); `avisarUso` avisa o proprietário 1x por mês e nível ao passar de 8 GB (80% de 10 GB), chamado após petição, áudio e extrato; trava de novos envios em 10 GB vale para tudo. Tela: Configurações → "Armazenamento de arquivos" mostra GB por tipo. Teste `peticoes-uso` (16 verificações).
- 10/12 MINIMALISMO M1+M2+M3 (aprovado pelo dono; ordem 1,8,9): **componente "i"** `cliente/info.js` (`infoHtml`, `infoAplicar`, bolha única; teste `info`); **Agenda enxuta** `agRenderIn` (barra única: vistas + lupa + funil + Novo + ⋯; "Minha agenda|Escritório" no título via `esTituloPor` em `responsaveis.js`; cartão do quadro = 1 botão + ⋯; Resumo sem subtítulos; defeito Carga por pessoa corrigido; teste `agenda-enxuta`); **Finanças enxutas** (`mfResumo` com "Mais indicadores", Orçamento sem "Como funciona", PJ/PF/Extratos/Obra com "i"; teste `financas-enxutas`). Regressão ampla ok (ver DECISOES). Decisões do dono: estagiária vê TODAS as categorias de documento; aviso ao proprietário se R2 passar de 8 GB (entra no D0); vídeo/áudio de prova (D7) na ordem recomendada.
- 10/12 ESBOÇOS do minimalismo p/ aprovação (sem mudar o app): deck "Esboços do minimalismo — Horus" https://claude.ai/artifact/GrSwifyVwAA5muEvMpiSpE (15 slides antes×depois: Agenda quadro/resumo/celular, Finanças visão/orçamento/PJ, Extratos, Publicações, Delegadas, Alvarás). Gerado por `test/esbocos-minimalismo.test.mjs` (ferramenta de apoio, injeta CSS sobre a tela real; `SO=cena FOTOS=/tmp/esbocos`). AGUARDA APROVAÇÃO do dono; depois M1 (componente "i") + Agenda.
- 10/12 ESTUDO (sem mudar o app): minimalismo das telas + arquivos no R2 → `docs/ESTUDO-MINIMALISMO-E-DOCUMENTOS.md` (ordem: M1 componente "i" → D0 medidor R2 → D1 servidor `src/documentos.js` → D2 aba Documentos no cliente → D3 Minutas → D4 processo → D5 cópia/backup → M2 Agenda → M3 Finanças → D6 celular → M4/M5 → D7 grandes). Ferramenta nova: `test/auditoria-minimalismo.test.mjs` (grupo `auditoria`, `FOTOS=<pasta>`). Aguarda decisões do dono (§5 do estudo).
- 10/12 ALERTAS FINANCEIROS só do proprietário: `paAlertas()` em `cliente/pergunte.js` devolve vazio para estagiário/advogado/familiar (a estagiária Luiza via "Caixa previsto negativo" calculado no navegador com dados parciais). Teste em `pergunte.test.mjs` (usa `window.__paAlertas`) + 14 testes da Central de atenção passando.
- 10/12 RG OPCIONAL no cadastro (só CPF obrigatório): `cliente/cliente-ficha.js` (sem *), `qlFaltando`/`qlRepFaltando` em `cliente/qualificacao.js` (não cobram RG), servidor `src/minutas.js` (`pessoaOk`/`repOk` com `opc(rg)`), minutas `src/minutas/{contrato,modelos,partes}.js` omitem "portador do RG…" se não houver RG. Teste novo `rg-opcional` (grupo unitários) + `qualificacao` ajustado.
- 9/12 QUADRO DA AGENDA: clicar no cartão abre a ficha da tarefa (`agdAbrir`, listener `click` no `agWrap` em `cliente/agenda.js`; ignora botões/links); atalho de copiar o número do processo no cartão (`pbBtnCopiar` em `agCartaoQuadro`); arrastar entre colunas intacto. Teste `agenda-cartao-ficha` (grupo principal; `PRINTS=<pasta>` tira fotos 1440/390) + regressão `agenda quadros largura-kanban botoes-guarda agenda-detalhe toque`.
- 9/12 DECISÕES da análise (feito): passo⇄Delegada⇄Agenda nos dois sentidos (`src/passos.js`, teste `passo-sincronia`); publicação com seção única **Providências** (Agendar + Delegar tarefa/Próximo passo + Conversa, sem legendas); botão **Conversa** na folha e no leitor (`cvBotaoRev`); **planilha do Google removida** (só resta `GET /api/planilha/ligada` p/ nomes antigos); lista de processos do passo sem texto sobreposto (`flex-shrink:0`); `.pt-bt` padronizado, campo de mensagem fixo, degradê nas abas, ⋯ no cartão do passo. Detalhes: `docs/ANALISE-JURIDICO-REDUNDANCIAS.md` §7.
- 9/12 ANÁLISE do jurídico (sem mudar o app): `docs/ANALISE-JURIDICO-REDUNDANCIAS.md` — conclusões: Comentário × Conversa mantidos (falta botão Conversa dentro da folha/leitor); **defeito**: concluir Delegada/Agenda não conclui o passo (`passoId` ignorado em `delegadas.js`); 6 portas para criar tarefa; telas sem sobreposição, mas `pt-bt` destoa do `.btn`. Teste `auditoria-equipe`. Tipos da peça avulsa agora vêm do catálogo (`ptTipos`).

## Pendências / ofertas abertas
- **Próximo (ordem recomendada do estudo, `docs/ESTUDO-MINIMALISMO-E-DOCUMENTOS.md` §4):** (D0 e D1 feitos em 10/12) D2 aba Documentos na ficha do cliente → D3 Minutas → D4 processo → D5 cópia/backup → D6 celular → M4/M5 (jurídico, fichas e formulários; o que restou de legendas) → D7 grandes (vídeo/áudio).
- **Estudo minimalismo/documentos:** decisões §5 respondidas em 10/12 (1, 3, 4; 2/5/6 seguem o sugerido, pois o dono aprovou os esboços). Lacuna: arquivos do R2 não entram no backup (D5).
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




