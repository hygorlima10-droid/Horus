# Minutas: estudo de implantação (1/12/2026)

Base: 4 modelos do escritório (procuração de poderes gerais, procuração para vistas dos autos, declaração de hipossuficiência, contrato de prestação de serviços de advocacia) e o modelo da inicial enviado antes. **Os arquivos não estão no repositório** (trazem dados reais de clientes). Esboços: `esboco-minutas-fluxo.png` e `esboco-minutas-dificuldades.png`. Nada foi implementado.

## O que há nos modelos
- A4; margens laterais de 3,4 cm (1928 twips); a 1ª página tem cabeçalho e rodapé próprios (`titlePg`).
- Todos usam estilos do escritório, com prefixo "F": Endereçamento (título centralizado), Título (laranja CB863F com filete), Parágrafo (Segoe UI, justificado), Cláusula Contrato (numeração automática e subitens), Lista de Check, Assinatura, Assinatura OAB, Quadro Resumo, Resumo Título/Parágrafo, Nome da Ação, Seção.
- Nomes em negrito e versalete (`b` + `smallCaps`), no meio do texto corrido.
- Cabeçalho e rodapé: imagens ancoradas, formas, campos `PAGE`/`NUMPAGES`; o cabeçalho das demais páginas leva o nome do documento ("Procuração", "Contrato de Honorários").
- Procurações e declaração: o bloco de assinatura é uma tabela; a data usa um campo `DATE` (muda sozinha ao abrir o arquivo).
- Contrato: 7 páginas; Quadro Resumo em tabela; cláusulas numeradas automaticamente (com remissões escritas à mão, como "cláusula 05"); trechos opcionais de pagamento (Opção A boleto, B cartão, C PIX); assinatura do advogado em imagem; fontes embutidas (~5,5 MB).
- Os 4 arquivos têm **definições de estilo ligeiramente diferentes** entre si (base, numeração, tamanhos), então cada modelo é um molde próprio.

## Prova de conceito (feita em área de trabalho, não commitada)
Trocando só o texto de `word/document.xml` da procuração de vistas (outorgante e número dos autos fictícios), o arquivo passou na validação do formato do Word e a página saiu com o mesmo layout (cabeçalho, filetes, títulos, rodapé).

## Principais dificuldades
Ver o quadro de 14 itens em `esboco-minutas-dificuldades.png`. Resumo: (1) modelos são documentos preenchidos com dados reais, precisam virar moldes; (2) o app não guarda CPF, RG, nacionalidade, estado civil, profissão, sexo e endereço do cliente; (3) concordância de gênero, número e casal; (4) fidelidade ao design com 4 conjuntos de estilos e cabeçalhos/rodapés complexos; (5) fontes (Segoe UI) ausentes no servidor e em Mac/celular, sem PDF fiel; (6) contrato com trechos opcionais, remissões e Quadro Resumo duplicado; (7) valores, extenso e datas; (8) itens que mudam sozinhos (campo `DATE`, contatos dos advogados); (9) rubrica do advogado como imagem; (10) erros dentro dos modelos; (11) quebra de linha no hífen de CEP, CPF e número do processo; (12) montagem no navegador e moldes no armazenamento de arquivos; (13) prova de fidelidade por teste de ida e volta; (14) a inicial fica para a fase 2.

## Proposta técnica
- Moldes: os .docx do escritório com marcadores (`{campo}`, blocos `{#bloco}…{/bloco}`), guardados no R2 com versão; só o miolo do documento é gerado, e estilos, cabeçalho, rodapé, imagens e fontes não são tocados.
- Geração no navegador (abrir o .docx como zip, trocar o miolo, fechar), sem Word no servidor. PDF: pelo Word.
- Dados: ficha do cliente ampliada, cadastro dos advogados e dados do escritório (endereço, contatos), minutas salvas como dados para "gerar de novo".
- Verificação: teste de ida e volta (gerar com os dados do modelo e comparar a estrutura com o original), validação do formato Word e conferência visual.

## Decisões pendentes
Abordagem de moldes; autorização para converter os 4 modelos (sem dados reais, com correção dos erros); campos novos da ficha do cliente; data escrita no documento; rubrica do advogado no contrato; PDF só pelo Word; texto de casal no plural; ordem das peças.
