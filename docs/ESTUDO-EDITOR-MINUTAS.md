# Editor de minutas dentro do Horus, com PDF direto (pesquisa de 1/12/2026)

Escopo definido pelo proprietário: **procuração, contrato de honorários e declaração de hipossuficiência** primeiro; depois petições simples e recorrentes (cumprimento de sentença, SISBAJUD, RENAJUD, pesquisa de bens nos sistemas do tribunal). **Petição inicial fica fora** (é feita no Claude). Esboços: `esboco-editor-minutas-opcoes.png` e `esboco-editor-minutas-tela.png`. Nada foi implementado.

## Conclusão
Caminho **D**: editor **restrito** (só os blocos de texto livres do modelo, só com os estilos do modelo) + **molde** `.docx` do escritório + **duas saídas**: `.docx` (miolo trocado dentro do molde) e **PDF** gerado no Cloudflare a partir de HTML/CSS A4. A prévia do leitor é o próprio PDF. Fidelidade garantida por teste contra o PDF que o Word exporta de cada modelo.

## O que foi avaliado
| Caminho | Resumo | Veredicto |
|---|---|---|
| A. Editor que abre o próprio .docx (SuperDoc, docx-editor da eigenpal, Syncfusion, Nutrient, Apryse) | SuperDoc: AGPL ou licença comercial, base ProseMirror, DOCX de entrada e saída; cabeçalho/rodapé e PDF não confirmados. docx-editor (eigenpal): MIT, 2026, fidelidade só declarada pelo projeto. Os demais são comerciais (preço não levantado). Não achei teste independente de fidelidade. | Possível, depois |
| B. Servidor de escritório (ONLYOFFICE, Collabora Online) | Fidelidade alta, mas exige servidor próprio (Docker) e manutenção; ONLYOFFICE para desenvolvedores é pago (limite de conexões); Collabora é livre e usa WOPI. | Não recomendado |
| C. LibreOffice no navegador (ZetaOffice, zetajs, MIT) | Roda local em WebAssembly. Nas páginas lidas não constam: suporte a .docx, exportação de PDF, tamanho do download, celular. Sem versão estável declarada. | Prova de conceito, se necessário |
| D. Editor restrito (TipTap/ProseMirror, MIT) + molde + duas saídas | Fidelidade por construção; sem servidor novo. A exportação de .docx do TipTap é paga e beta, mas não é necessária (o .docx sai do molde). | **Recomendado** |

### Como gerar o PDF (para D)
1. **HTML/CSS para PDF no Cloudflare (Browser Rendering, `/pdf`)**: aceita `html` no corpo, `addStyleTag` com `@font-face` (URL ou base64), A4, cabeçalho/rodapé com número de página, `preferCSSPageSize`. Plano gratuito: 10 min de navegador por dia e 3 simultâneos; acima, US$ 0,09 por hora. Autenticação por token de API (REST) ou binding no Worker. **Melhor equilíbrio.**
2. `.docx` para PDF pelo LibreOffice (Gotenberg em contêiner): PDF e Word saem da mesma fonte; exige contêiner (plano e custo a confirmar). **Plano B.**
3. Conversores de terceiros: os documentos (CPF, RG, endereço) saem da infraestrutura do escritório (sigilo profissional, LGPD). **Não recomendado.**
4. PDF montado no navegador, como nos demonstrativos de cálculo: serve para tabelas, não para texto corrido justificado com versalete e fonte do escritório. **Não serve aqui.**

## O ponto mais delicado: a fonte
Os modelos usam **Segoe UI** e **Segoe UI Semibold** (Microsoft, proprietária; não pode ser hospedada no servidor sem licença, a confirmar). A **Selawik** (Microsoft, SIL OFL) é a substituta aberta; o repositório oficial a descreve como substituta da Segoe UI e lista "falta kerning" e "hinting a melhorar"; **não achei medição** de que as larguras de glifo sejam idênticas. Sem a fonte certa, as quebras de linha mudam e o número de páginas do contrato pode mudar. **Medir antes de decidir**: gerar com a Selawik e comparar com o PDF exportado pelo Word.

## Próximo passo proposto
Prova de conceito na **declaração de hipossuficiência** (peça mais curta): molde, editor restrito, PDF no Cloudflare com Selawik, comparação com o PDF de referência do Word. Para isso preciso dos **4 modelos exportados em PDF pelo Word**.

## Fontes
- SuperDoc: https://github.com/Harbour-Enterprises/SuperDoc · docx-editor (eigenpal): https://awesome.ecosyste.ms/projects/github.com%2Feigenpal%2Fdocx-js-editor
- Comparativos: https://www.collaboraonline.com/comparing-collabora-with-onlyoffice/ · https://www.filestash.app/2026/05/25/selfhosted-word · licenciamento ONLYOFFICE: https://www.componentsource.com/product/onlyoffice-docs-developer/licensing
- TipTap: https://tiptap.dev/docs/conversion/import-export/docx · https://tiptap.dev/pricing.md
- ZetaOffice/zetajs: https://github.com/allotropia/zetajs · https://blog.allotropia.de/2024/11/08/launching-zetaoffice/
- Selawik: https://github.com/microsoft/Selawik · https://learn.microsoft.com/en-us/typography/font-list/selawik
- Cloudflare: https://developers.cloudflare.com/browser-rendering/rest-api/pdf-endpoint/ · https://developers.cloudflare.com/browser-rendering/features/custom-fonts · https://developers.cloudflare.com/changelog/2025-07-28-br-pricing/ · https://developers.cloudflare.com/browser-rendering/faq
- Gotenberg: https://gotenberg.dev/ · docx-preview: https://www.npmjs.com/package/docx-preview · Paged.js: https://pagedjs.org/documentation/7-generated-content-in-margin-boxes
