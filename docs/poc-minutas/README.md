# Prova de conceito — PDF da declaração de hipossuficiência (1/12/2026)

Objetivo: provar que o Horus gera o PDF **igual ao do Word**, sem o Word. Gabarito: o PDF exportado do modelo do escritório.

- `gerar-declaracao.mjs` — monta a página A4 em HTML/CSS (medidas lidas do .docx: margens, estilos "F …", cabeçalho/rodapé da 1ª página, curva e fios) e imprime em PDF no Chromium. **Só dados fictícios.**
- `comparar-pdf.py` — compara palavra a palavra (posição x/y) dois PDFs, usando `pdftotext -bbox`.
- Fora do git (não commitar): fontes Segoe UI e imagens do papel timbrado, em `ASSETS=<pasta>` (`segoeui.ttf`, `segoeuib.ttf`, `segoeuii.ttf`, `image2.png` = logo, `image3.png` = barra do rodapé). As fontes vêm **dos próprios .docx do escritório** (`word/fonts/*.odttf`, ofuscadas pelo GUID do `fontTable.xml`).
- Dependências: `npm i playwright hyphen`.

## Resultado (mesmos dados do modelo, só no teste local)
- 124 de 124 palavras no mesmo lugar e na mesma linha; desvio máximo **0,9 pt** (vertical) e **0,7 pt** (horizontal).
- Mesmas quebras de linha, inclusive a hifenização "pro-cesso" e a quebra do CPF após o hífen.
- Sobreposição visual quase sem franja; resta diferença de serrilhado (anti-aliasing).

## O que foi preciso calibrar (fica documentado para os outros modelos)
1. Cabeçalho/rodapé: a barra do rodapé passa da borda da página no Word → recortar (`overflow:hidden`), senão o Chromium encolhe a página inteira.
2. Versaletes: o Word reduz a ~82% (o Chrome usa 70%) → versaletes feitos à mão.
3. Justificação: o Word comprime os espaços para caber mais texto; o Chrome só estica → `word-spacing` negativo para a quebra (−0,2 pt sem espaçamento entre letras; −0,8 pt com), e a última linha volta ao espaço natural.
4. Hífen antes de número ("291-03"): o Word quebra, o Chrome não → inserir espaço de largura zero depois do hífen.
5. Hifenização: o Word **não** hifeniza texto marcado "não verificar ortografia" (`noProof`, caso do estilo F Parágrafo) e só hifeniza quando a sobra da linha passa de ~30 pt, com mínimo de 2 letras antes e 3 depois. O Chrome hifeniza tudo e o dicionário pode faltar no servidor → hifenização própria (padrões pt, biblioteca `hyphen`, ISC) com `hyphens:manual`. **Esta regra foi calibrada com um único parágrafo; precisa ser confirmada nos outros 3 PDFs (contrato de 7 páginas tem muitos casos).**

## Correção após conferência do proprietário (1/12)
A linha horizontal do rodapé fica **atrás** da barra cinza (no Word só aparece à esquerda dela) e emenda na ponta da curva; fios e curva a 0,5 pt, desenhados em SVG (vetor, sem arredondar para o pixel).

## Pendente
- Gerar o PDF no Cloudflare Browser Rendering (precisa de token) e repetir a comparação — o motor é o mesmo (Chromium), mas a versão pode mudar a quebra de linha.
- Repetir a prova nas procurações e no contrato (várias páginas, tabelas, Quadro Resumo, cabeçalho das demais páginas, assinatura em imagem).
