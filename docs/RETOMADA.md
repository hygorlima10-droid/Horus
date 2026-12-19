# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/secretaria/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `delegadas` (só a checagem "conta fixa na Central do advogado"), `cliente-pj` (checa "#mn_endereco", falha igual sem as minhas mudanças), `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `auditoria-final` (varredura longa: estoura os 200 s, igual sem as minhas mudanças), `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 19/12 (3) TERMO DE ACORDO FASE 2: ficha na aba Minutas (`cliente/acordo-ficha.js`, 7 seções recolhíveis; processo/cliente cadastrados; honorários parcela única; conferência da soma; contas; multa no padrão). Dono: cartão da aba Termos de Acordo FICA com cores distintas (honorários × crédito do cliente). Testes: `termo-acordo` (+ficha), `documentos-simples-tela`, minutas-* e layout-minutas ok. Falta Fase 3 (pergunta "Cadastrar este acordo na aba Termos de Acordo?", vínculo, cartão, cronograma), Fase 4 (Word).
- 19/12 (2) TERMO DE ACORDO FASE 1: motor `src/minutas/acordo.js` (modelo `acordo`, teste `termo-acordo` no verificar:rapido 28/28) + RASCUNHO da nota avulsa (`nfAvRascunhoSalvar` em `cliente/notas-fiscais.js`; `entradas-tela` ok) + ESBOÇOS v2 (`docs/esbocos/acordo-1..10`: ficha recolhível, multa no padrão, cartão minimalista). Falta: Fase 2 (ficha na aba Minutas com seletores de processo/cliente cadastrados e pergunta "Cadastrar este acordo na aba Termos de Acordo?").
- 19/12 PLANO DO TERMO DE ACORDO (`docs/PLANO-TERMOS-ACORDO.md`; dono respondeu as 6 perguntas: Word tb na Fase 4, acompanhar o acordo SEPARADO dos honorários, contas com campo manual, cível agora) + 16 ESBOÇOS em `docs/esbocos/acordo-*.png` (tela real, dados inventados). NADA implementado; aguarda OK do dono para a Fase 1 (motor do texto).
- 18/12 (noite, 4) RESUMO DAS NOTAS: linha "Dispensados" alinhada (`.nf-cal`) e frase "Faltam recebimentos…" tirada do card da faixa (segue na aba Dados); `entradas-tela` ok.
- 18/12 (noite, 3) MINUTAS: sub-abas Ativas/Arquivadas (esboço aprovado; `arquivadaEm` na minuta; Arquivar/Desarquivar; sugestão +90 dias; `cliente/minutas-aba.js`; testes `minutas-aba`+3 de minutas ok). Dono decidiu MANTER Arquivadas das notas fiscais (sem unir ao Resumo).
- 18/12 (noite, 2) LEGENDAS DO RESUMO DAS NOTAS ENXUTAS (explicações viraram "i"; `nfImpResumoHtml`; `entradas-tela` ok) + ESBOÇO EM IMAGEM da sub-aba Arquivadas das Minutas (`docs/esbocos/*.png`, NÃO implementado, aguarda OK) + PLANO DO TREMOR em `docs/PLANO-TREMOR.md` (gravador de tremor só se ainda tremer). Pendente do dono: decidir unir Arquivadas ao Resumo das notas (abas Emissão|Resumo|Dados) e OK das Minutas Arquivadas.
- 18/12 (noite) RESUMO DO MÊS PELAS NOTAS (feito: `nfResumoMes` etc.; faixa conta avulsas) + TREMOR 2 (barra de rolagem do Windows reservada: `html{overflow-y:scroll}` só com mouse; teste com barra real em `abas-fixas`). (decidido 18/12: manter) unir Arquivadas ao Resumo (abas Emissão|Resumo|Dados), (b) sub-aba Arquivadas em Minutas (esboço no chat), (c) se ainda tremer: gravador de tremor em Configurações.
- 18/12 (tarde) PDF NO DESKTOP abria o Compartilhar do Windows: `nfEntregarArquivo` só compartilha em tela de toque; teste em `entradas-tela`. ESBOÇO do novo Resumo do mês (notas emitidas + avulsas, imposto ≈ DAS dia 20) enviado ao dono, SEM implementar: aguarda OK e 3 decisões (mês pela emissão; RBT12 contar notas/avulsas; quadro "o que ficou fora").
- 18/12 NOTA RECUSADA E0008 (emissão posterior ao processamento): relógio do governo ~4 s atrás. `src/nfse/emitir.js`: `dhEmi` com folga de 90 s (`dhComFolga`) e, se vier E0008, 2ª tentativa com 6 min; teste em `nfse-emissao`. Dono precisa publicar e tentar de novo a nota.
- 17/12 TELA DO DESKTOP TREMENDO: causa = gravações diretas do app (`pbApi`/fetch) não eram vistas pelo `public/shim.js`; o vigia de 15 s achava "mudou" e redesenhava tudo (Início 4×, ~8 px). Conserto só no shim (`gravouFora` + `lerTudo` ignora versões iguais); teste em `abas-fixas` (falha sem o conserto). Grupo `principal` rodado antes do push.

## Pendências / ofertas abertas
- NFS-e liberada aos advogados em 17/12 (cofre pessoal; confirmar se algum tem PJ fora de Morrinhos/Anexo IV). Fase 5 FEITA (16/12; Cancelar/Substituir já valem para os advogados nas notas deles (17/12); confirmar corpo do evento e prazo no ambiente de testes). **Fase 6 (calculadora de impostos e alíquota automática) FEITA em 17/12; falta o contador confirmar regime de caixa e a regra de 2027**; **Fase 7** = Conferência notas × Finanças, lançar recebimento da avulsa, Emitir nota por parcela (esboço em `docs/PLANO-NFSE-FASES-5-6.md`). Falta: contador confirmar retenção do ISS pelos tomadores (CTM art. 79, XI) e se houve mudança do CTM depois de mar/2021, confirmar `pTotTribSN` (nominal × efetiva), RBT12 e `cTribMun`; produção só com autorização do dono.
- Fase 4 ainda sem: XML do mês em zip, CBS/IBS 2027, A3, vários advogados. Pendências antigas: #58 (Secretária de teste), Parte 15 (galeria 390×1280), limpar logs `[diag]` em `test/aplicacoes-extrato.test.mjs`.

## Armadilhas que já custaram caro




