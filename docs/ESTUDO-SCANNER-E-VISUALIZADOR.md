# Estudo (11/12) — Escaneador com OCR e abrir arquivos dentro do app
Sem mudar o app. Base: `cliente/arquivos.js` (`dkFotosEnviar`, `dkPdfMontar`, `dkVePrevia`, ação `abrir`), `cliente/documentos.js` (Tesseract já usado em boletos), `src/documentos.js` (rota `/arquivo`, Range, CSP `sandbox`).

## 1. Escaneador (recortar + "cara de scanner" + OCR)
Hoje: foto → JPEG 1600 px → PDF de imagens (sem recorte, sem texto). Não precisa de serviço externo: tudo roda no aparelho.
- **Recorte e endireitar (perspectiva):** 4 cantos arrastáveis + palpite automático (maior retângulo claro da foto); transformação em canvas, JS puro (~300 linhas). Auto-detecção 100% confiável pede OpenCV.js (~8–10 MB, CDN): só se o palpite simples falhar nos testes.
- **Cara de scanner:** filtros "Original · Cinza · Preto e branco (limiar adaptativo, tira sombra)"; PB deixa a página com ~150–300 KB.
- **OCR:** o app JÁ carrega Tesseract.js em português (boletos, `dcmOcrCarregar`). Roda no aparelho, grátis, privado; ~10–30 s por página no celular; 1º uso baixa ~12 MB (depois fica em cache). Melhor hospedar no próprio app (não depender do CDN). Letra manuscrita não lê bem.
- **PDF pesquisável:** montar o PDF com a imagem + camada de texto invisível (as caixas de palavras do Tesseract; `dkPdfMontar` já escreve PDF à mão, falta a fonte e o texto, ~100 linhas). Resultado: copiar/colar, buscar dentro de qualquer leitor.
- **Arquivo é imutável no R2:** o OCR tem de rodar ANTES de guardar (barra "Lendo página 2 de 4…", botão "Guardar sem ler"). Guardar também o texto lido (até ~20 KB) no registro do documento permite a **busca por conteúdo** na aba Documentos e na busca global (hoje só por nome).
- Alternativas descartadas por ora: IA do Cloudflare (`env.AI` existe) lê imagem, mas manda o documento do cliente para fora e pode "inventar" palavra; OCR pago (Google/Azure) idem. Scanner nativo do iPhone (Notas/Arquivos) já recorta; dá para mandar para o Horus pelo Compartilhar.
- Riscos: celular antigo lento/sem memória (limitar a ~2000 px e ~15 páginas por vez); OCR erra em foto ruim; 1ª leitura precisa de internet.
- Etapas: S1 recorte + filtros; S2 OCR + PDF pesquisável; S3 busca por conteúdo.

## 2. Abrir dentro do app
Hoje: "Abrir" faz `window.open(..., '_blank')` para PDF, JPG/PNG/GIF/WebP, vídeo e áudio (o navegador abre em outra aba); Word/Excel/texto/HEIC só baixam. Pontos fracos prováveis (não testados em aparelho): no iPhone com o app instalado, a página aberta pode não ter botão de voltar; o cabeçalho `CSP: sandbox` dos arquivos pode fazer o Chrome recusar o leitor de PDF.
Viável sem servidor novo (o servidor já entrega Range/206 e o app já tem pdf.js e o leitor de .docx das petições):
- Janela "Conferir" dentro do app: foto (zoom por pinça), vídeo/áudio (`<video controls>`, pula para o meio), PDF (pdf.js, páginas + zoom), Word (leitor de .docx existente), texto/CSV. Excel: tabela simples ou só baixar.
- Setas anterior/próximo na lista, "Baixar", fechar, e o gesto/botão voltar do celular fecha a janela (history).
- Esforço: pequeno a médio; recomendado fazer ANTES do escaneador.
