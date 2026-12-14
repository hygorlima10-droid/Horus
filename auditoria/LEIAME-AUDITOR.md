# Horus — pacote de auditoria (para a IA auditora)

Horus é o app financeiro/jurídico de um escritório de advocacia (Cloudflare Worker + D1 + R2; cliente em HTML/JS puro, montado por `python3 cliente/montar.py`).
Este pacote traz o código **e** um gerador que sobe o app com **dados inventados** e fotografa as telas, para você auditar o que o código faz *e* o que o usuário vê.
Não há dados reais, senhas, chaves nem documentos de clientes aqui.

## 1. Gerar as telas (10 minutos)
Requisitos: Node 20+, Python 3, Chromium (via Playwright).
```bash
npm install                                                   # instala o wrangler (servidor local)
npm install --no-save playwright && npx playwright install chromium
node auditoria/gerar-telas.mjs                                # sobe o app local, cria dados fictícios, fotografa tudo
```
Saída em `auditoria-saida/`: `galeria.html` (abrir no navegador), `telas/*.jpg`, `manifesto.json` (medidas por tela) e `RESUMO.md` (telas com alerta).
Opções: `PERFIS=proprietario,advogada,estagiario,secretaria` · `APARELHOS=celular,computador` · `SAIDA=/pasta` · `PORTA=8840` · `BASE=http://127.0.0.1:PORTA` (usa um servidor já no ar).
Se `public/index.html` estiver desatualizado em relação a `cliente/`, rode antes `python3 cliente/montar.py` (o pacote já vem montado).
Ver o app ao vivo: `npx wrangler dev --local --persist-to .dev-data --port 8840 --var SENHA:senha-de-teste-123 --var IMPORTAR_AUTO:0` (depois `npx wrangler d1 execute controle-juridico --local --persist-to .dev-data --file schema.sql --file test/semente-permissoes.sql`) e entrar com a senha de teste.

O gerador fotografa, para cada perfil (proprietário, advogada, estagiário, secretária) × aparelho (celular 390 px e computador 1280 px): o menu lateral inteiro, cada sub-aba de cada tela e, na Agenda, os estados novos
(Calendário Mês/Semana, folha do dia no celular, Lista com faixas, cartão aberto, “Mais adiante”, Quadro, Meu dia, escopo Escritório). Cada foto traz: título, seletor Minha/Escritório, se há subtítulo visível,
rolagem lateral e problemas de layout (alvos de toque pequenos, texto cortado, sobreposição — verificador em `test/_layout.mjs`).

## 2. O que auditar
1. **Mudanças recentes** (lista com o comportamento esperado e onde está no código): `auditoria/MUDANCAS-PARA-AUDITAR.md`. Confira cada item na tela *e* no código.
2. **Consistência visual/UX**: cabeçalhos, seletores, sub-abas, cartões, botões, vazios, nomes iguais para a mesma coisa; celular (alvos ≥ 36 px, nada cortado, sem rolagem lateral).
3. **Regras de negócio**: contagens (Atrasado/Hoje) iguais em todas as telas; dinheiro em centavos/arredondamento; honorários, parcelas, acordos, alvarás.
4. **Segurança e permissões**: `src/politica.js` (quem lê/escreve cada coleção e rota por perfil), `src/auth*.js`, sessões, rotas `/api/*` em `src/index.js`, auditoria/lixeira (`src/auditoria.js`), restauração (`src/restauracao.js`). Procure rota sem checagem de papel, dado de outra pessoa visível, injeção em HTML (`escapeHtml`), CSRF/cookies.
5. **Qualidade do código**: funções gigantes, duplicação, código morto, erros engolidos, desempenho na abertura (`test/medir-carga.test.mjs` mede chamadas ao servidor), acessibilidade (rótulos, contraste, foco).
6. **Testes**: `node test/rodar.mjs --lista` mostra grupos; cada `test/*.test.mjs` é um teste de tela/servidor com dados inventados. Falhas antigas conhecidas estão na seção 4.

Mapa do código: `docs/MAPA-CODIGO.md` (qual arquivo cuida de quê). Edite sempre `cliente/<módulo>.js`; `cliente/index.fonte.html` e `public/index.html` são gerados/montados (não leia `public/index.html`: é minificado).

## 3. Perfis e senhas de teste (só existem no banco temporário)
Senha de entrada: `senha-de-teste-123`. Os perfis entram por cookie de sessão semeado (`test/semente-permissoes.sql`): proprietário, advogada (Ana), advogado (Bruno), estagiário (Caio), estagiária (Dani), secretária (Sara).
Os e-mails `@teste.local` / `@exemplo.com.br` são fictícios.

## 4. Falhas conhecidas (não são regressões das mudanças recentes)
`cliente-pj` (checa `#mn_endereco`), `transferencia-atomica`, `logos-abertura`, `delegadas` (só a checagem “conta fixa na Central do advogado”), `delegada-publicacao`, `arquivar-iniciais`, `desfecho-parcelas` e `analises-semanas` (dependem do dia do mês/relógio),
`botoes-guarda`, `auditoria-final` (varredura longa), `familiar-inicio-tela` (depende do dia do mês), `medir-carga` (limite de chamadas na abertura, falha igual antes das mudanças).
Na rede de testes aparecem 403 para `workers.cloudflare.com`, `sparrow.cloudflare.com`, `cep.awesomeapi.com.br` e `brasilapi.com.br`: é só o bloqueio de internet do ambiente de teste.

## 5. O que NÃO foi verificado (limites)
Aparelho real (iPhone/Android), arrastar no toque, leitura de documentos reais (OCR), envio de e-mail/Google Login/Cloudflare em produção, Publicações do Diário Oficial (nesta galeria aparecem vazias: dependem do serviço externo).

## 6. Sugestão de pedido à IA auditora
“Gere as telas com `node auditoria/gerar-telas.mjs`, abra `auditoria-saida/galeria.html`, confira cada item de `auditoria/MUDANCAS-PARA-AUDITAR.md` (tela + código) e entregue um relatório com: (a) o que está certo; (b) defeitos por gravidade (bloqueante, importante, pequeno) com tela/arquivo:linha; (c) inconsistências visuais; (d) riscos de segurança/permissão; (e) sugestões priorizadas.”
