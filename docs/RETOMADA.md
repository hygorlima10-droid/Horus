# Retomada rápida do Horus (ler isto ao começar uma conversa nova; ≤ 60 linhas)
Reescrito (não acrescentado) ao fim de cada chamado. Detalhes de cada decisão: `grep -n "tema" docs/DECISOES.md`.

## Fixo
- Dono: Hygor, advogado, não técnico (responder em português simples). Perfis: proprietario/advogado/estagiario/secretaria/familiar.
- Repo `Controle-de-Iniciais`, branch `claude/legal-financial-control-review-l0hqsr`. Commit só com testes passando, trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; **sem PR sem pedido**.
- Método: skill `horus-eficiente`. Mapa: `docs/MAPA-CODIGO.md`. Busca: `npm run achar -- "termo"`.
- Falhas antigas conhecidas (não são minhas): `delegadas` (só a checagem "conta fixa na Central do advogado"), `cliente-pj` (checa "#mn_endereco", falha igual sem as minhas mudanças), `logos-abertura`, `agenda-pronta`, `delegadas-contas`, `auditoria-final` (varredura longa: estoura os 200 s, igual sem as minhas mudanças), `familiar-inicio-tela` (depende do dia do mês: lança salário no dia 1; falha a partir do dia 2-6, confirmado sem a minha mudança).

## Últimos chamados (mais novo primeiro; 1 linha cada; manter só os 10 últimos)
- 15/12 NOTAS FISCAIS: ajustes + FASE 2. Tirado o Fechamento do mês da aba Mais; CEP automático nos dados das notas e na edição; tomador/serviço editáveis na ficha (rascunho `aj` no doc `r-<hash>`, `nfMesclarTomador`); `nfPode()` espera o papel (`horus-eu`). Fase 2 = `prototipo-nfse/` isolado (DPS 1.02 válida no XSD, assinatura XMLDSig, .pfx na memória, envio mTLS testado só contra servidor falso; `node prototipo-nfse/teste-offline.mjs`). Atalho Windows pronto (`prototipo-nfse/windows`, zip por `empacotar-windows.py`); o dono roda no PC dele e cola só `resultado.txt`. Falta: rodar com o certificado do dono + rede da Sefin de testes + confirmar no Swagger (URL, envelope, algoritmos, cTribMun Morrinhos, retenção Murilo). Fase 3 depende disso. `docs/ESTUDO-NFSE.md` §10.
- 15/12 NOTAS FISCAIS FASE 1 (só proprietário): `cliente/notas-fiscais.js` + ganchos em `entradas.js`/`index.fonte.html`; servidor `notasFiscais` NIVEL dono (`colecoes.js`, `restauracao.js`, `auditoria.js`, `documentos.js`, `index.js`). Botão Nota/Dispensar por recebimento, aviso na Central (após data de início), registrar nota emitida, envio WhatsApp/e-mail. Testes `notas-fiscais`, `notas-fiscais-permissoes`, bloco Notas em `entradas-tela`. Próximo: Fase 2 (protótipo no ambiente de testes do governo, certificado de teste fora do chat) e Fase 3 (emissão real); contador confirma alíquota Anexo IV. `docs/ESTUDO-NFSE.md` §9.
- 15/12 ESTUDO NOTAS FISCAIS (NFS-e Nacional), só pesquisa; `docs/ESTUDO-NFSE.md` §8 = conferido nos PDFs/XSD oficiais do gov.br (rede liberada p/ www.gov.br, www.nfse.gov.br, adn.producaorestrita). Dono respondeu: 4 CNPJs Simples (um por advogado), certificados A1 CNPJ + A3 PF, ISS sobre receita, 10–15 notas/mês, sem mensalidade → caminho A (API oficial). Código do serviço `171401`; regEspTrib=0; assinatura XMLDSig + certificado. Aguarda decisão das fases (§8) e 4 perguntas; nada implementado.
- 15/12 TESTES MAIS RÁPIDOS (pedido do dono): `test/rodar.mjs` reescrito — aceita caminho de arquivo, reaproveita servidor (`/__test/reset` + `/__test/semente`, `src/teste.js`, só AMBIENTE=teste e 127.0.0.1), Chromium único (`test/_navegador.mjs`), `--jobs=3` por padrão (`--serial`, `--servidor-novo`, `--medir`). leitor 300→101 s; familiar 322→124 s. Regras novas de teste em `CLAUDE.md`. Só leitor/familiar validados em paralelo.
- 15/12 PARTE 15 (fechamento dos testes): `fichas-padrao.js` — "×" com `data-…` (tirar palavra da lista) não conta como fechar a ficha; testes `aplicacoes-extrato`, `alvaras-layout`, `guarda-complexidade` ajustados; 5 testes antigos usam `autoDescartar`. Grupos telas-isoladas/familiar/leitor: 36 de 38 ok (falha restante: `familiar-inicio-tela`, datas fixas).
- 15/12 DOIS AJUSTES FINAIS (prints do iPhone): Construção com os 5 botões numa linha só no celular (CSS `.ob-tiles` em `index.fonte.html`, fonte 11 px/10 px, `!important` porque o CSS v2 vence); aba Minutas com UM botão de filtro (`mnFiltroHtml`, `.mnt-fmenu` em `minutas-aba.js`) no lugar das pílulas; `#mnDlg` ganhou `data-fp-livre` (fichas-padrao não pergunta "Descartar?" em perguntas internas). Testes: obra-layout, minutas-aba, minutas-honorarios, documentos-simples-tela, fichas-celular ok.
- 15/12 AUDITORIA PARTE 14: tema escuro neutro, dono escolheu a Opção 2 (fundo #242424, surface #2E2E2E…) em `public/tema.css` (+ `?v=2`); teste novo `tema-escuro`. Parte 14 fechada.
- 15/12 AUDITORIA PARTE 13: texto do Murilo enxuto (`gerarTextoMurilo` em `index.fonte.html`): sem título/saudação/despedida, chave Pix sozinha + "Chave PIX 👆🏽", sem botões. Testes: cobranca-texto, honorarios-cobranca-relatorio, pagamento-direto ok.
- 15/12 AUDITORIA PARTE 12: quadros de Iniciais/Alvarás no celular com abas por coluna (`qdAbas`, `quadros.js`); importação do Control Jus retirada (`agenda-importar.js`, menu ⋯, `montar.py`). Testes: quadros, agenda, agenda-enxuta, agenda-detalhe ok.
- 15/12 AUDITORIA PARTE 11 (botões): `#atencaoMais` sem achatar (`padrao-visual.js`), sem "＋" em 11 módulos, `#relMuriloWa` verde (`data-bt="ver"`) e rodapé `.rm-foot` sem quebra, Construção com 5 botões (Aporte ganhou ícone), `acao-ouro`→principal em `botoes-padrao.js`. Testes: botoes-padrao, obra-layout + 14 relacionados ok; `cliente-pj` antigo.

## Pendências / ofertas abertas

## Armadilhas que já custaram caro




