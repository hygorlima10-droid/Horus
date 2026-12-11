# Prova de conceito — PDF das minutas (declaração e procurações)

Objetivo: o Horus gerar o PDF **igual ao do Word**, sem o Word. Gabarito: os PDFs exportados do Word a partir dos modelos do escritório.

## Contrato de honorários (7 páginas) — resultado
- `motor-paginado.mjs`: paginação própria ao estilo do Word (órfãs e viúvas de 2 linhas, título com "manter com o próximo", espaço antes suprimido no topo da página, tabelas inteiras na página) e papel timbrado por página (1ª página, páginas internas com etiqueta "Contrato de Honorários", curva e "k – N" no rodapé). Cada página é uma janela do mesmo fluxo; o número de páginas sai do próprio fluxo.
- `contrato.mjs` + `extenso.mjs`: molde padronizado (numeração automática das cláusulas 1, 2.1…, remissões e Quadro Resumo derivados dos mesmos dados, valores e parcelas por extenso, opção de pagamento escolhida no formulário — boleto, cartão ou PIX —, concordância de gênero/número para um ou mais contratantes, canais de comunicação vindos do cadastro dos advogados, assinatura do advogado em imagem).
- Teste contra o PDF do Word (texto do contrato antigo, dados reais só localmente): **7 páginas contra 7**; página 1 e página 7 praticamente idênticas (desvio ≤ 1 pt, inclusive curva, logo, etiqueta, rodapé, barra laranja, Quadro Resumo e bloco de assinatura); **171 de 228 linhas (75%) com a mesma quebra**; as demais diferem por 1 palavra curta (regra de compressão de espaços do Word, ver abaixo). As páginas 2 a 6 mantêm a mesma estrutura, mas o ponto onde uma página termina varia em 1 a 3 linhas.
- Assinatura: a imagem do modelo precisa de tratamento (o Word recorta 29% da base e aplica brilho/contraste, e a foto tem cantos escuros). O Horus deve guardar a assinatura já tratada (recorte + níveis, fundo branco ou transparente) no upload.

## Arquivos
- `motor.mjs` — estilos do modelo ("F Endereçamento", "F Título", "F Parágrafo", "F Cláusula Contrato", "F Lista de Check", tabela de assinatura), papel timbrado da 1ª página, hifenização e quebra de linha ao estilo do Word; imprime o PDF no Chromium.
- `modelos.mjs` — declaração de hipossuficiência, procuração (poderes gerais) e procuração para vistas, com concordância de gênero/número (casal no plural, "A/O/As/Os Outorgante(s)"), data do sistema e texto padronizado dos outorgados.
- `gerar.mjs` — `ASSETS=<pasta> node gerar.mjs <declaracao|procuracao|vistas> <dados.json> <saida.pdf>`.
- `exemplos/*.json` e `exemplos.png` — dados fictícios e o resultado.
- `comparar-pdf.py`, `comparar-linhas.py`, `comparar-igualdade.py` — comparam um PDF do Word com o gerado (palavra a palavra, linha a linha, % de linhas iguais) usando `pdftotext -bbox`.
- Fora do git (não commitar): fontes Segoe UI e imagens do papel timbrado, em `ASSETS` (`segoeui.ttf`, `segoeuib.ttf`, `segoeuii.ttf`, `image2.png` = logo, `image3.png` = barra do rodapé). As fontes vêm **dos próprios .docx do escritório** (`word/fonts/*.odttf`, ofuscadas pelo GUID do `fontTable.xml`). Dependências: `npm i playwright hyphen`.

## Resultado (mesmos dados dos modelos, só em teste local; nada disso vai para o git)
| Modelo | Palavras no mesmo lugar | Linhas com a mesma quebra | Desvio máx. |
|---|---|---|---|
| Declaração | 124/124 (hifenização incluída, com o ajuste "pro-cesso") | 15/15 no ajuste anterior; 13/15 com a calibração final | ≤ 0,9 pt |
| Procuração (poderes gerais) | 220/288 até a 1ª divergência | 33/42 | ≤ 1,2 pt nas linhas iguais |
| Procuração para vistas | **290/290** | **33/33** | 1,2 pt |

Posição vertical e horizontal de títulos, filetes, numeração, lista de check, tabela de assinatura, curva lateral e rodapé: dentro de 1 pt.

## Regra de compressão do Word (medida nos 3 PDFs)
O Word comprime os espaços de uma linha justificada em até ~0,87 pt (de 3,29 pt a 12 pt) para caber a palavra seguinte, mas **só aceita isso quando a última palavra da linha é longa** (eletrônicas, dados, exclusivos…). Palavras curtas (o, a, da, ao, e, GO,) só entram com compressão ≤ 0,33 pt. O motor usa um limite único (−0,8 pt por espaço); modelar a regra completa exigiria um quebrador de linhas próprio.

## Divergências conhecidas (quebra de linha no meio do parágrafo; o desenho é idêntico)
O Word recusa, em duas linhas, uma palavra curta que caberia comprimindo os espaços ("e" no fim da 2ª linha da procuração; "GO," em "Morrinhos-GO," na declaração). Não achei regra que explique as duas junto com as linhas que o Word aceita comprimir; o motor usa um limite único de compressão (calibrado nos 3 PDFs). Consequência: em parágrafos longos pode haver uma linha quebrada diferente do Word; o texto, a fonte, as margens e o desenho são os mesmos. O editor permitirá forçar a quebra numa linha, se necessário.

## O que foi preciso calibrar
1. Barra do rodapé passa da borda da página no Word → recortar (`overflow:hidden`); a linha horizontal do rodapé fica **atrás** da barra e emenda na ponta da curva; fios e curva a 0,5 pt em SVG.
2. Versaletes: o Word reduz a ~82% (o Chrome usa 70%).
3. Justificação: o Word comprime espaços (até ~1 pt) para caber mais texto; o Chrome só estica → `word-spacing` negativo para a quebra, e a última linha volta ao espaço natural.
4. Hífen antes de número ("291-03"): o Word quebra, o Chrome não → espaço de largura zero depois do hífen.
5. Hifenização: o Word **não** hifeniza texto "não verificar ortografia" (`noProof`, estilo F Parágrafo); no resto, só quando a sobra passa de ~30 pt (mín. 2 letras antes, 3 depois). Hifenização própria (padrões pt, biblioteca `hyphen`, ISC) com `hyphens:manual`, independente do navegador.
6. Espaço entre parágrafos: o Word usa o maior entre "depois" e "antes" (margens que se fundem); parágrafo vazio de estilo F Parágrafo também tem "depois" de 12 pt.

## Texto padronizado (corrige divergências dos modelos antigos)
Outorgados: "NOME, nacionalidade, estado civil, advogado(a) inscrito(a) na OAB/UF n.º N, com escritório profissional situado na …, sócio(a) proprietário(a) da pessoa jurídica SOCIEDADE, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º …, com sede na …" (antes variava: "devidamente inscrito", OAB-GO × OAB/GO, pessoa jurídica × empresa, nº × n.º, com sede × sediada, ";" × ".").
Procuração para vistas: removido o trecho "ad judicia et extra, para representação em todas as Instâncias e Tribunais;" que contradizia "poderes específicos e limitados" — **a confirmar com o proprietário**; "da Outorgante" passa a concordar com o sexo/número.
Casal: Outorgantes no plural, "ambos/ambas residentes e domiciliados/as", um campo de assinatura por outorgante (o modelo antigo tinha um só — **layout a aprovar**).
Poderes especiais ("Procuração válida especialmente para requerer"): só aparece se preenchido.

## Pendente
- Gerar o PDF no Cloudflare Browser Rendering (precisa de token) e repetir a comparação.
- Contrato de honorários (7 páginas, cabeçalho das demais páginas, tabelas, Quadro Resumo, assinatura em imagem).
- Integrar ao Horus (ficha do cliente, atendimentos, editor) e à entrega em .docx.

## PDF pelo Cloudflare Browser Run (verificado em 1/12/2026)

`FINAL=1` no `gerar.mjs` grava também `<saida>.final.html`: o HTML já paginado, com fontes e imagens embutidas (data URI), que não depende de nenhum arquivo local. `browser-run.mjs` envia esse HTML ao endpoint `/pdf` do Browser Run (`CF_ACCOUNT_ID` e `CF_API_TOKEN` pelo ambiente, token com a permissão Browser Run – Edit).

Resultado com os quatro exemplos (declaração, procuração, procuração para vistas e contrato de 6 páginas): mesmo número de páginas, mesmo texto e **todas as palavras na mesma posição do Chromium local (diferença 0,00 pt)**, com as quatro fontes Segoe UI embutidas. A paginação é feita antes, no HTML, por isso o resultado não depende do navegador que imprime. Limite observado: respostas 429 com `Retry-After: 10` quando se mandam vários pedidos em sequência (o script espera e repete).

