# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/secretaria/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `cliente-pj` (checa "#mn_endereco", falha igual sem as minhas mudanças), `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `auditoria-final` (varredura longa: estoura os 200 s, igual sem as minhas mudanças), `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 12/12 PERFIL SECRETÁRIA + VISITAS (dono respondeu as 6 decisões): papel `secretaria` (`src/politica.js`, `cliente/papel.js` `PP_TELAS_SEC`), sub-abas **Visitas** e **Relatório** em Atendimentos (`cliente/visitas.js`, prefixo `vs`; `atTabRender` → `vsTabRender`), relatório do dia obrigatório (aviso na Central após 17:30, `vsAtencao`), guarda de 6 meses (`src/visitas.js` no cron). Testes: grupo `secretaria` (`secretaria-permissoes`, `visitas-tela`) + `visitas-guarda`. Escolhas a confirmar: ver DECISOES 12/12 "PERFIL SECRETÁRIA"
- 12/12 ESTUDO (sem mudar o app): perfil **Secretária** + sub-aba **Visitas** (entrada/saída, retorno) + relatório semanal em Atendimentos → `docs/ESTUDO-SECRETARIA-E-VISITAS.md` e esboços `esboco-secretaria-*.png`. Aguardando as 6 decisões do dono (§4); implementação só em 2027, após aprovação.
- 12/12 AUDITORIA FINAL (pedido do dono): testes rápidos 23/23 e varredura de 142 telas ok; único ajuste: rótulos dos cartões de Finanças no celular (`modulo-financeiro.js` ~89-90). Nada a apagar para liberar espaço (ver DECISOES 12/12). Sem código morto relevante.
- 11/12 SETAS NAS ABAS + DISPENSAR ALERTAS + AUDIÊNCIA SEM ASSUNTO (pedido do dono): `mdSetas` (`cliente/modulo.js`) nas fichas do processo/cliente; "Dispensar por 5 dias" em todo alerta da Central (`paChaveItem`/`paDispFiltrar`, núcleo `index.fonte.html`, localStorage por pessoa, volta em 5 dias); audiência sem campo Assunto (`agTituloAud`, `cliente/agenda.js`). Teste `abas-setas-dispensar`; `agenda.test` ajustado.
- 11/12 ESCANEADOR: RECONHECIMENTO MELHOR + LOTE (pedido do dono): `scAuto` (`cliente/scanner.js`) reescrito com candidatos por cor/brilho/saturação + pontuação (forma × preenchimento × borda que separa cores), funciona com folha colorida e fundo estampado/claro; novo **lote** (`scLoteAbrir`, câmera contínua com fila, `scFiltroTodas` aplica o filtro a todas, páginas de recorte incerto marcadas "Conferir"; sem câmera direta → `camlote`). Memória: página guarda só JPEG (`scSoltar`/`scGarantirOrig`). Reforço: candidatos por "cor pura" + borda mais rígida (folha amarela sobre carpete). Testes: `scanner-lote-tela` (novo) + `scanner-tela` + grupo documentos.
- 11/12 LER DADOS DE DOCUMENTOS (RG/CNH/CPF/comprovante → ficha do cliente, sem IA): `cliente/extrator-pessoa.js` (`exAnalisar`, módulo puro) + `cliente/ler-documento.js` (prefixo `lp`; folha "Conferir dados lidos": nada grava sem marcar, trava de pessoa, CEP conferido na base) com 4 portas (ao escanear, menu ⋯ do documento, "Ler de um documento" na minuta, "Preencher lendo um documento" no cadastro). Testes `extrator-pessoa` (Node) e `ler-documento-tela`. Dono vai testar com documentos dele e contar o que errou
- 11/12 ESTUDO (sem mudar o app): aproveitar o texto lido (OCR) para preencher a ficha do cliente e as minutas → `docs/ESTUDO-OCR-DADOS-CLIENTE.md` (extrator puro + folha "Conferir dados lidos" + 3 portas; sem IA externa por padrão). Aguardando as 5 decisões do dono (§8)
- 11/12 ESCANEADOR (pedido do dono): botão único **Scanner** (Escanear documento | Foto simples) no lugar de Fotografar; `cliente/scanner.js` (`scAbrir`: cantos, endireitar, filtros Documento/Cinza/Colorido, várias páginas), OCR → PDF pesquisável (`dkPdfTexto` em `dkPdfMontar`), texto guardado em `d.texto` e busca `?q=` (`src/documentos.js` `idsComTexto`; ficha e busca do Início). Teste `scanner-tela`
- 11/12 JANELA DE CONFERÊNCIA (visualizador interno): `cliente/visualizador.js` (`vzAbrir`, `vzPodeVer`), ligada ao botão Abrir de `arquivos.js`; foto/PDF/vídeo/áudio/Word/texto sem baixar. Testes: `visualizador-tela`, grupo documentos+info 6/6
- 11/12 AJUSTES de prints do iPhone: Hora da audiência vazava do cartão (`agenda.js` ~822, `minmax(0,1fr)`; guarda em `agenda.test`); cartões de Processos › Análises com fonte padrão dos módulos (`analises.js`, `.pan-kpi b`). Testes: agenda*/audiencias 4/4, analises*/juridico-enxuto ok.

## Pendências / ofertas abertas
- **Secretária (12/12):** feito e testado; falta o dono criar o usuário "secretária" quando ela chegar (Configurações › Usuários) e confirmar as escolhas (a) lê Iniciais só para cobrança (b) edita cadastro do processo (c) Delegadas/Conversas/Agenda visíveis. "Enviar relatório" usa Compartilhar/WhatsApp (o app não manda e-mail). Murilo sem perfil por ora.
- **Dono testa no celular (11/12):** (1) leitura de dados de documentos reais (RG/CNH/CPF/comprovante) e conta o que errou; (2) o novo reconhecimento da folha e o **lote** do Scanner com papéis/fundos reais; se errar, manda a foto/descrição (vira caso de teste). Ainda sem medir em documento real.
- **Próximo (ordem do estudo, `docs/ESTUDO-MINIMALISMO-E-DOCUMENTOS.md` §4):** D0 a D7 feitos (11/12). M4/M5 feitos (11/12). Etapa de minimalismo + documentos concluída; ofertas abertas só se o dono pedir. **Dono precisa:** criar o bucket `horus-documentos-copia` no painel da Cloudflare (R2) e descomentar o binding `ARQUIVOS_COPIA` em `wrangler.jsonc` para a cópia funcionar (gasta da mesma cota de 10 GB).
- **Estudo minimalismo/documentos:** decisões §5 respondidas em 10/12 (1, 3, 4; 2/5/6 seguem o sugerido, pois o dono aprovou os esboços). Arquivos do R2 não entram no backup .json (só os dados `_documentos`); a proteção dos arquivos é a cópia no 2º bucket (D5, depende do bucket criado).
- Análise do jurídico: tudo que o dono aprovou foi feito (9/12). Ofertas abertas: apagar do banco a configuração antiga da planilha (`_planilha/config`, tem uma chave secreta já inútil) e medir uso real (tarefas × passos × agenda) quando o dono liberar o acesso ao banco.
- Plano Revisões/Próximos passos/Conversa (`docs/ESTUDO-REVISOES-E-PROXIMOS-PASSOS.md`): feitos Revisões (Iniciais **e outras peças**), Próximos passos (com passos prontos), Central de atenção + avisos, Conversa (processo, publicação, agenda, decisão). Falta só: pesquisa patrimonial (dono escolhe o sistema antes) e PDF do relatório (futuro).
- **Fila combinada (8/12) — feitos 1 a 8:** restam 9 pesquisa patrimonial (dono escolhe a fonte antes) e 10 PDF do relatório. Revisão de outras peças: peça avulsa só liga a processo; não aparece no quadro de Iniciais (por decisão).
- Fase D (aditivos) e Fase H (documentos assinados): só quando o dono pedir.
- Dono deve reler o extrato do C6 depois de atualizar o app (tela ainda mostrava "lido sem modelo").
- Medir tokens reais de 2-3 tarefas com a skill e informar ao dono.
- Atualização: processo cadastrado sem cliente ligado só acha cliente pelo nome/sugestão; ligar o processo ao cliente em Processos resolve de vez.
- Dono: conferir `ANTHROPIC_API_KEY` (Console da Anthropic × segredo do Cloudflare); depois testar "Pergunte ao app".
- Leitura de RG/CNH/comprovante feita (11/12). Falta calibrar: o dono testa com documentos dele e conta quais campos vieram errados (sem enviar dados); ajustar `extrator-pessoa.js`. Fora do escopo por decisão do dono: IA externa, campos novos (nascimento, filiação…), cliente PJ/representantes (E4).

## Armadilhas que já custaram caro
- Editar `cliente/<modulo>.js`, nunca a cópia dentro de `index.fonte.html` (o `montar.py` sobrescreve). Não rodar `montar.py` com teste em andamento.
- `public/index.html` é minificado de uma linha: nunca ler. `DECISOES.md` (390 KB): só `grep`/anexar.
- Teste de extrato: chaves de conta sem `|`; CSS põe texto em maiúsculas (use `/i` ou `textContent`).




