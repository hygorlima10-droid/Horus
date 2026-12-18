# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/secretaria/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `delegadas` (só a checagem "conta fixa na Central do advogado"), `cliente-pj` (checa "#mn_endereco", falha igual sem as minhas mudanças), `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `auditoria-final` (varredura longa: estoura os 200 s, igual sem as minhas mudanças), `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 18/12 (noite, 2) LEGENDAS DO RESUMO DAS NOTAS ENXUTAS (explicações viraram "i"; `nfImpResumoHtml`; `entradas-tela` ok) + ESBOÇO EM IMAGEM da sub-aba Arquivadas das Minutas (`docs/esbocos/*.png`, NÃO implementado, aguarda OK) + PLANO DO TREMOR em `docs/PLANO-TREMOR.md` (gravador de tremor só se ainda tremer). Pendente do dono: decidir unir Arquivadas ao Resumo das notas (abas Emissão|Resumo|Dados) e OK das Minutas Arquivadas.
- 18/12 (noite) RESUMO DO MÊS PELAS NOTAS (feito: `nfResumoMes` etc.; faixa conta avulsas) + TREMOR 2 (barra de rolagem do Windows reservada: `html{overflow-y:scroll}` só com mouse; teste com barra real em `abas-fixas`). PENDENTE de OK do dono: (a) unir Arquivadas ao Resumo (abas Emissão|Resumo|Dados), (b) sub-aba Arquivadas em Minutas (esboço no chat), (c) se ainda tremer: gravador de tremor em Configurações.
- 18/12 (tarde) PDF NO DESKTOP abria o Compartilhar do Windows: `nfEntregarArquivo` só compartilha em tela de toque; teste em `entradas-tela`. ESBOÇO do novo Resumo do mês (notas emitidas + avulsas, imposto ≈ DAS dia 20) enviado ao dono, SEM implementar: aguarda OK e 3 decisões (mês pela emissão; RBT12 contar notas/avulsas; quadro "o que ficou fora").
- 18/12 NOTA RECUSADA E0008 (emissão posterior ao processamento): relógio do governo ~4 s atrás. `src/nfse/emitir.js`: `dhEmi` com folga de 90 s (`dhComFolga`) e, se vier E0008, 2ª tentativa com 6 min; teste em `nfse-emissao`. Dono precisa publicar e tentar de novo a nota.
- 17/12 TELA DO DESKTOP TREMENDO: causa = gravações diretas do app (`pbApi`/fetch) não eram vistas pelo `public/shim.js`; o vigia de 15 s achava "mudou" e redesenhava tudo (Início 4×, ~8 px). Conserto só no shim (`gravouFora` + `lerTudo` ignora versões iguais); teste em `abas-fixas` (falha sem o conserto). Grupo `principal` rodado antes do push.
- 17/12 NOTAS FISCAIS: subabas Emitidas + Arquivadas unificadas (pedido do dono). Arquivadas ganhou o filtro **Emitidas** (padrão; mês, resumo, relatório do contador) ao lado de Avulsas/Dispensadas/Canceladas; sub-abas agora Emissão/Arquivadas/Impostos/Dados. `cliente/notas-fiscais.js` (`nfAbaValida`, `nfFiltroAtual`, `nfListaHtml`); testes `entradas-tela` e `financas-advogado-tela` ok.
- 17/12 NOTAS FISCAIS PARA OS ADVOGADOS (pedido do dono, após a 1ª nota real): caixa `notas.emitir` (padrão ligada em advogado), cofre próprio `notasFiscais@<id>` + `_nfse@<id>` (certificado A1, contador de DPS e diário de cada um; `COFRE_ADVOGADO` em `src/colecoes.js`, `escopo()`/`podeNotas` em `src/nfse.js`/`src/politica.js`); cada advogado emite com a PJ dele; Emissão mostra só o que ele recebeu (parte pela divisão, repasses confirmados). Testes: `notas-fiscais-permissoes`, `perfis-caixas`, `financas-advogado-tela` ok. Falta o dono publicar e cada advogado subir o próprio A1 em Dados.
- 17/12 NOTA Nº 1 SEM XML + CHAVE COM 48 DÍGITOS (2 defeitos): regravação do app apagava `xmlGz` (agora o servidor preserva em `src/index.js`) e a chave perdia as letras (`emitir.js`, `danfse.js`, `nfChaveLimpa` no cliente). Recuperar: botão "Buscar o XML no governo" → `POST /api/nfse/recuperar` (precisa senha; consulta GET /nfse/<chave> não confirmada ao vivo). Depois de publicar, o dono recupera a nota nº 1.
- 17/12 PDF DA NOTA (DANFSe): `src/nfse/danfse.js` + rota `GET /api/nfse/danfse/<id>` + botão "Baixar o PDF da nota" (`nfBaixarPdf` em `cliente/notas-fiscais.js`); QR do portal; sem serviço externo. Conferir os campos com a nota real nº 1 (1ª nota emitida 17/12 11:31).
- 17/12 (tarde, 4ª): 3 rodadas x 2 endereços todas caíram (6 quedas). `canal.exatos` em `src/nfse/tls.js` agora registra "derrubada após N ms; M bytes". Decisão do dono pendente: esperar ou plano B (binding mTLS Cloudflare, ele sobe o A1 com wrangler).

## Pendências / ofertas abertas
- NFS-e liberada aos advogados em 17/12 (cofre pessoal; confirmar se algum tem PJ fora de Morrinhos/Anexo IV). Fase 5 FEITA (16/12; Cancelar/Substituir já valem para os advogados nas notas deles (17/12); confirmar corpo do evento e prazo no ambiente de testes). **Fase 6 (calculadora de impostos e alíquota automática) FEITA em 17/12; falta o contador confirmar regime de caixa e a regra de 2027**; **Fase 7** = Conferência notas × Finanças, lançar recebimento da avulsa, Emitir nota por parcela (esboço em `docs/PLANO-NFSE-FASES-5-6.md`). Falta: contador confirmar retenção do ISS pelos tomadores (CTM art. 79, XI) e se houve mudança do CTM depois de mar/2021, confirmar `pTotTribSN` (nominal × efetiva), RBT12 e `cTribMun`; produção só com autorização do dono.
- Fase 4 ainda sem: XML do mês em zip, CBS/IBS 2027, A3, vários advogados. Pendências antigas: #58 (Secretária de teste), Parte 15 (galeria 390×1280), limpar logs `[diag]` em `test/aplicacoes-extrato.test.mjs`.

## Armadilhas que já custaram caro




