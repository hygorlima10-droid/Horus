# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 9/12 ANÁLISE do jurídico (sem mudar o app): `docs/ANALISE-JURIDICO-REDUNDANCIAS.md` — conclusões: Comentário × Conversa mantidos (falta botão Conversa dentro da folha/leitor); **defeito**: concluir Delegada/Agenda não conclui o passo (`passoId` ignorado em `delegadas.js`); 6 portas para criar tarefa; telas sem sobreposição, mas `pt-bt` destoa do `.btn`. Teste `auditoria-equipe`. Tipos da peça avulsa agora vêm do catálogo (`ptTipos`).
- 9/12 CHAMADOS 5 a 8: **passos prontos** SISBAJUD/RENAJUD/INFOJUD/SNIPER/SERP-Jud/SERASAJUD/CNIB no formulário do passo (`PP_PRONTOS`, `ppPronto2`); **decisão** na conversa (`/api/conversa/decisao`, banner `#cvDec`, bloco na ficha do processo); **conversa na Agenda** (tipo `agenda`, botão em `agenda-detalhe.js`); **Revisões de outras peças** = petição avulsa (`casoId` vazio + `tipoPeca`/`processo`; `src/peticoes.js` `enviar/nova-peca`, `protocolar`; `cliente/revisoes.js` picker Inicial/Outra peça; `ptAbrirNova`). Testes `chamados-5-7`, `pecas-avulsas` (grupo `peticoes`).
- 9/12 AJUSTES: botão flutuante 💬 usa o ícone `#ic-conversas` da aba Conversas (`CV_ICONE`); Atualização: cálculo de processo com 2+ clientes (sem cliente gravado) mostra "A ou B" no título e pede para abrir e escolher (`auClienteDoCalc`, `cliente/atualizacao.js`); sem acesso ao banco real para ver os outros cálculos (Cloudflare pede login).
- 9/12 CHAMADOS 3 e 4 (ficha do processo + Publicações): abas **Passos** e **Conversa** na ficha do processo (`prEquipe*` em `cliente/processos.js`, `ppFichaHtml`, `cvFichaHtml`); conversa tipo `processo` e tipo `pub` (`itemDe` em `src/conversa.js`; `visaoDePubs` exportada de `src/djen.js`); no detalhe da publicação: seção Equipe com **Escrever próximo passo** pré-preenchido (`ppDePublicacao`) e **Conversa**; janelas de passo/conversa abrem acima da ficha (z-index 170); testes `conversa-processo` e `conversa-pub` (grupo `peticoes`). **Próximo da fila: 5 passos prontos de execução (SISBAJUD, RENAJUD, INFOJUD…).**
- 8/12 CHAMADO 2 (botão flutuante 💬 + arquivar): `#cvFabBtn` ao lado do + (branco → laranja com número vermelho), folha compacta com lista/conversa e **Ampliar** (`cvIrPara`); subaba **Arquivadas** + botão Arquivar em cada conversa (arquivo por pessoa, `doc.arq`; mensagem nova traz de volta); rota `/api/conversa/arquivar` em `src/conversa.js`; teste `conversa-fab` (grupo `peticoes`). **Próximo: chamado 3 (ficha do processo: passos + conversas).**
- 8/12 DECISÃO (sem código): aba **Conversas** + botão flutuante 💬 ao lado do + (branco; laranja + número vermelho de mensagens não lidas; folha compacta com "Ampliar"); conversas saem da Central de atenção. Ordem em `docs/ESTUDO-CONVERSAS.md` (seção DECISÃO DO DONO). Próximo: chamado 1 (aba Conversas).
- 8/12 SLIDE (sem código): deck de 15 telas com prints reais de Revisões, Próximos passos e Conversa (dados fictícios) para o dono decidir sobre a aba Conversas: https://claude.ai/artifact/5FZeRLGgdQpu5thJSnRQV5 (artefato privado). Aguarda decisão do dono.
- 8/12 ESTUDO (sem código): aba "Conversas" tipo WhatsApp → `docs/ESTUDO-CONVERSAS.md`. Conclusão: útil só ligada a item (processo/publicação/agenda), não conversa solta; degraus 1 lista única → 2 mais pontos de entrada → 3 marcar decisão. Aguarda decisão do dono (ou 2-3 semanas de uso).
- 8/12 ITENS 1 e 2 (Central + aviso + Conversa): Início mostra passos esperando, revisões paradas (proprietário) e conversas novas; aviso no celular (passo para conferir / aprovado / devolvido / mensagem) + linha no resumo das 10h; botão **Conversa** no passo e na revisão com "Chamar alguém" (`cliente/conversa.js` prefixo `cv`, `src/conversa.js`, coleção `conversas`, `avisarAtividade` em `src/avisos.js`); teste `conversa-passos` (grupo `peticoes`).
- 8/12 ETAPA 3 (Próximos passos): aba **Próximos passos** com coleção nova `proximosPassos` (`cliente/proximos-passos.js`, prefixo `pp`; `checarPasso` em `src/politica.js`): estagiária digita (processo, o que fazer, prazo) → advogado/proprietário confere (De acordo/Ajustar/Dúvida) → De acordo cria tarefa em Delegadas + prazo na Agenda → Feito conclui os dois; teste `proximos-passos-tela` (grupo `peticoes`).

## Pendências / ofertas abertas
- **Aguardando o dono escolher** (da análise de 9/12, ordem em `docs/ANALISE-JURIDICO-REDUNDANCIAS.md` §6): consertar passo⇄delegada, botão Conversa na folha/leitor, padronizar botões da folha, campo de mensagem fixo no celular, unir tarefa×delegada na publicação, destino da planilha do Google.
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
