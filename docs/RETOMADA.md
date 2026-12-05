# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `logos-abertura`, `agenda-pronta`, `delegadas-contas`.

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 5/12 Procuração: letra 11→9 pt, espaços até 25%, exceção até 8 pt, senão 2ª página com 9 pt. `src/minutas/base.js` (`ajustarEPosProcessar`), teste `procuracao-uma-pagina`.
- 5/12 Skill `horus-eficiente` + `CLAUDE.md` + `cliente/mapa.py` + `test/achar.mjs` instalados.
- 4/12 Fatura do cartão unificada: pergunta "paga?" (`fatS.paga`, `cliente/fatura.js`); despesa de cartão cadastrada some.
- 4/12 Obra: saldo manual (`obraAjustarSaldo`, botão `#obraSaldoBtn`, movimentos `ajuste`).
- 4/12 Compras para terceiros (extratos `tipo:'terceiro'`, `cliente/terceiros.js`).
- 4/12 Procuração em 1 folha; excluir extrato não conferido; quadro-resumo dos contratos; extrato C6.
- 3-4/12 Contrato com vários advogados; documentos simples (recibo, substabelecimento, declaração, notificação); Fase C (modalidades de honorário).

## Pendências / ofertas abertas
- Fase D (aditivos) e Fase H (documentos assinados): só quando o dono pedir.
- Dono deve reler o extrato do C6 depois de atualizar o app (tela ainda mostrava "lido sem modelo").
- Medir tokens reais de 2-3 tarefas com a skill e informar ao dono.

## Armadilhas que já custaram caro
- Editar `cliente/<modulo>.js`, nunca a cópia dentro de `index.fonte.html` (o `montar.py` sobrescreve). Não rodar `montar.py` com teste em andamento.
- `public/index.html` é minificado de uma linha: nunca ler. `DECISOES.md` (390 KB): só `grep`/anexar.
- Teste de extrato: chaves de conta sem `|`; CSS põe texto em maiúsculas (use `/i` ou `textContent`).
