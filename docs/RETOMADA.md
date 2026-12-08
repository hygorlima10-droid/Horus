# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 8/12 ETAPA 1 das Revisões: aba **Revisões** só com as Iniciais (`cliente/revisoes.js`, prefixo `rw`, lê `ptS.itens`), menu em grupos (Dia a dia / Peças e conferência / Ferramentas), ícones `#ic-revisoes` e `#ic-passos` (este ainda sem uso); teste `revisoes-tela` (grupo `peticoes`).
- 8/12 ESTUDO (sem código): Revisões de peças diversas + Próximos passos + Conversa registrada; PLANO REVISADO com as respostas do dono (Iniciais dentro da aba Revisões, uma caixa de entrada no Início, regras de simplicidade) em `docs/ESTUDO-REVISOES-E-PROXIMOS-PASSOS.md` (seção final) e https://claude.ai/artifact/XR59dqA9syTcxKz66mSw3c.
- 7/12 Atualização (3): cliente achado por palavras do nome (`auClientesPorPartes`) e botões "clientes parecidos" quando o processo cadastrado não tem cliente ligado; aviso só reescreve se mudou (`auVincNoLugar`); teste `atualizacao-tela`.
- 7/12 Atualização (2): cálculos antigos "Sem cliente" acham o cliente pelo processo (`auClienteDoCalc`, `auGravarVinculosAntigos` em `cliente/atualizacao.js`); sem cliente, a linha diz o motivo; teste `atualizacao-tela`.
- 7/12 Atualização: "Gerar PDF" agora também salva o cálculo (`auGerarPdf`→`auSalvar`); processo cadastrado só com nome das partes acha o cliente pelo nome (`auPreencherPorProcesso`); teste `atualizacao-tela`. Vínculo por número já funcionava (reproduzido); dono não mandou a ficha do processo que falhou.
- 6/12 Simulador também no perfil familiar (só conta pessoal, sem PJ/transferência/Pergunte): `simFam()` em `cliente/simulador.js`, botão liberado em `anSegBotoes`; teste `familiar-simulador-tela`. Pergunte ao app segue fora do familiar.
- 6/12 Simulador: padrão "Este mês e o próximo" com PF e PJ separadas (hoje, depois do gasto, fecha o mês) + 6/12 meses; conta em cada evento. `cliente/simulador.js` (`simPainel`, `simVeredito`), `anProjecao` (`iniC`, `pc`), teste `simulador`.
- 6/12 Pergunte ao app deu "chave do Claude recusada": é o segredo `ANTHROPIC_API_KEY` no Cloudflare (401/403 da Anthropic, `src/index.js:162`); dono precisa conferir a chave. Oferta aberta: mostrar o motivo exato na tela.
- 5/12 Compactação: skill/CLAUDE.md pedem RETOMADA em dia e leitura dela após compactar.
- 5/12 Procuração: letra 11→9 pt, espaços até 25%, exceção até 8 pt, senão 2ª página com 9 pt. `src/minutas/base.js` (`ajustarEPosProcessar`), teste `procuracao-uma-pagina`.

## Pendências / ofertas abertas
- Plano Revisões/Próximos passos/Conversa (`docs/ESTUDO-REVISOES-E-PROXIMOS-PASSOS.md`, seção "RESPOSTAS DO DONO"): etapa 1 feita. **Próxima, se o dono pedir: etapa 3 = Próximos passos** (usa `#ic-passos`; digitado no app; conferência; vira tarefa/prazo). Depois: 4 Conversa (estagiárias só nas suas; qualquer um adiciona participante), 5 Revisões de outras peças (usa a lista de peças das Publicações, não tipos novos), 6 PDF, 7 pesquisa patrimonial. Origens novas na Central de atenção ('rev','passo','conv') ainda não feitas.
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
