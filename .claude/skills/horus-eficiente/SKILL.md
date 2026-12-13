---
name: horus-eficiente
description: Método econômico e seguro para QUALQUER correção, ajuste ou nova ferramenta no Horus (app do escritório Falone: cliente/*.js, cliente/index.fonte.html, src/*.js). Use sempre que o pedido mexer no código do Horus, mesmo que o dono não peça a skill. Gasta poucos tokens (localiza por busca, lê só a janela de linhas necessária, plano de 3 linhas, testes direcionados) sem abrir mão de qualidade.
---

# Horus eficiente

Regra de ouro: **gastar pouco para achar, gastar o que for preciso para garantir.** Economia só vale na leitura e na conversa, nunca na verificação.

## 1. Localizar (barato)
1. `docs/MAPA-CODIGO.md` (1 página) diz qual arquivo cuida do assunto. Não leia o mapa inteiro se o assunto for óbvio.
2. `npm run achar -- "texto da tela ou nome da função"` → arquivo:linha (máx. 40 resultados, ignora `public/`, cópias de módulos e `docs/`).
3. Leia só a janela: `sed -n 'A,Bp' arquivo | cut -c1-220` ou Read com offset/limit (±40 linhas ao redor). Só amplie se a janela não bastar.
4. **Nunca** leia: `public/index.html` (minificado), `docs/DECISOES.md` inteiro (use `grep -n "tema" docs/DECISOES.md | head`), logs de teste inteiros (`grep -E "FALHA|✗" log | head`).

## 2. Editar o arquivo certo
- Se o símbolo existe em `cliente/<modulo>.js` → edite o módulo. A cópia dentro de `index.fonte.html` (entre `/*XX-INICIO*/` e `/*XX-FIM*/`) é sobrescrita pelo `montar.py`.
- Só o que não é módulo é editado em `cliente/index.fonte.html`.
- Servidor: `src/*.js` (rotas em `src/index.js`, permissões em `src/politica.js`, auditoria/lixeira em `src/auditoria.js`, restauração em `src/restauracao.js`).
- Depois de editar cliente: `node --check` nos .js e `python3 cliente/montar.py` (nunca durante um teste rodando).

## 3. Plano de 3 linhas (antes de editar; mostrar ao dono só se ele pedir)
```
O quê: …   Onde: arquivo:linhas …   Pode quebrar: …
```
"Pode quebrar" é obrigatório e nasce de verificações abaixo.

## 4. Barreiras de qualidade (não negociáveis; são o que evita bug)
- **Chamadores:** `npm run achar -- "nomeDaFuncao("` antes de mudar assinatura/retorno de função existente; ajustar todos.
- **Permissões:** coleção ou rota nova → `src/politica.js` (quem lê/escreve: proprietário, advogado, estagiário, familiar).
- **Coleção nova:** registrar em `src/restauracao.js` (COLECOES_APP) e rótulo em `src/auditoria.js`; id deve casar com `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`.
- **Tela nova ou alterada:** conferir celular (largura ~390px), botões tocáveis, nada cortado.
- **Dinheiro:** centavos inteiros ou arredondamento já usado no módulo; nunca somar float cru.
- **Dados do dono:** nunca apagar sem lixeira/confirmação; migração deve aceitar dado antigo.
- **Texto ao dono:** português simples, sem jargão.

## 5. Testar (direcionado primeiro, completo antes do push)
- Durante o trabalho: só os testes do assunto: `node test/rodar.mjs <teste> [<teste>…]` (veja `test/` por nome parecido). Escreva/ajuste 1 teste que reproduza o bug ou exercite a ferramenta nova.
- Antes de commitar: `npm run verificar:rapido` (unitários) e os grupos que tocam a área (`permissoes`, `telas-isoladas`, `leitor`…), **em segundo plano**, lendo só o resumo/falhas.
- Falhas antigas conhecidas (ignorar, mas dizer): `logos-abertura`, `agenda-pronta`, `delegadas-contas`. Qualquer outra falha é minha até provar o contrário.
- **Guarda de complexidade:** `guarda-complexidade` (grupo `permissoes`) mede menu, fileiras de abas, abas por fileira e controles à vista por tela/perfil no celular. Se a mudança passar do limite, simplifique ou escreva a exceção (com motivo) em `JUSTIFICADOS` no próprio teste; não suba o limite sem avisar o dono.
- `principal` (~40 min) só quando a mudança toca o núcleo/ServerClient amplo; senão grupos direcionados bastam, e dizer isso ao dono.

## 6. Fechar
1. Entrada curta em `docs/DECISOES.md` (anexar por python/`cat >>`; nunca ler o arquivo todo): o quê, onde, por quê, testes.
2. `python3 cliente/montar.py` final; `git add` só dos arquivos tocados (incluindo `public/index.html` gerado).
3. Commit com os trailers `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: …`; push na branch de desenvolvimento; **sem PR** a menos que o dono peça.
4. **Retomada:** reescreva `docs/RETOMADA.md` (≤ 60 linhas): acrescente 1 linha no topo de "Últimos chamados" (data, o que, arquivo/função, teste), apague as além das 10 mais novas, ajuste "Pendências". Isso é o que permite começar uma conversa nova sem reler nada. Não duplique o que já está em `DECISOES.md`.
5. Resposta ao dono: 3–6 linhas, português simples: o que mudou, como ele vê na tela, o que testei, o que (se algo) ainda falta. Se a conversa já tem muitos chamados (mais de ~6), termine com 1 linha: "Chamado fechado e registrado em `docs/RETOMADA.md`; se quiser, digite `/compact` para enxugar a conversa." (Eu não consigo disparar o `/compact` sozinho; ele também dispara sozinho perto do limite. Por isso a RETOMADA fica sempre em dia: qualquer compactação, minha ou automática, perde pouco.)
6. **Depois de uma compactação** (resumo no começo da conversa): leia `docs/RETOMADA.md` antes de continuar; ele é a fonte de verdade do estado, não o resumo de memória.

## 7. Quando gastar MAIS (de propósito)
Aumente a leitura quando: mudança de regra financeira/contábil, permissões, migração de dados, minutas/contratos, ou quando a janela lida não explicar o comportamento. Qualidade vence economia.
