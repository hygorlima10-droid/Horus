# Estudo (10/12): minimalismo das telas + arquivos dentro do sistema (R2)

Pedido do dono: auditar as telas (principalmente Agenda, Financeiro e jurídico), tirar as legendas e trocar por ícone "i", sem retirar nenhuma ferramenta; e estudar como guardar arquivos (procurações assinadas, contratos de honorários, provas) na ficha do cliente e na ficha do processo, no R2 que já existe, com a melhor ordem de implementação.
**Nada foi mudado no app.** Só se criou a ferramenta de medição `test/auditoria-minimalismo.test.mjs` (grupo `auditoria`; `FOTOS=/tmp/minimalismo node test/rodar.mjs auditoria-minimalismo` → prints e `minimalismo.json`).

## 1. Resumo
- **Legendas:** há ~240 textos explicativos fixos no código (≈ 4.000 palavras; é o mínimo, os montados por pedaços não entram). Em tela, o proprietário vê de 0 a 145 palavras de legenda por sub-aba (a maior: Finanças › Orçamento, 145). Hoje existem **3 jeitos diferentes** de esconder explicação (ícone "i" só nas Finanças antigas e na Obra; botão "?" com "Como funciona" em Revisões e Próximos passos; texto solto no resto). O caminho é **um só componente "i"** usado em todo o app.
- **Poluição que não é legenda:** a Agenda gasta mais da metade da primeira tela com 6 linhas de controles antes do primeiro cartão; Finanças › Visão geral tem 8 cartões de número com subtítulo cada + 3 gráficos com legenda + atenção.
- **Arquivos:** o R2 já guarda petições, áudios e extratos, com cota e permissões prontas para reaproveitar. O desenho recomendado é uma aba **Documentos** na ficha do cliente e na ficha do processo, com servidor próprio (`src/documentos.js`) no mesmo modelo de `peticoes.js`/`atendimentos.js`. **Atenção:** os arquivos do R2 **não entram no backup** de hoje; isso precisa ser resolvido antes de o escritório confiar neles como única cópia.

## 2. Parte A — Minimalismo

### 2.1 O que a medição mostrou (proprietário, 1280 px, banco de teste: poucos registros)
Palavras de legenda por sub-aba (as de maior peso): Finanças › Orçamento 145 · Finanças › Visão geral 69 · Publicações › Resumo 53 · Finanças › PJ 50 · Extratos 46 · Início 40 · Agenda › Resumo 38 · Processos › Análises 41 · Delegadas 33 · Iniciais › Resumo 33 · Termos de Acordo 31 · Alvarás 25. Com dados reais (mais registros, avisos, filtros ativos) o quadro fica mais denso que nos prints; confirmar com um print do dono depois de cada onda.
Nos formulários e fichas (que a varredura de abas não abre) as legendas vivem sobretudo no núcleo antigo: cadastro de Inicial/parcelas/alvará (51 textos, ≈ 1.000 palavras), Publicações › Configurar peças (19), Obra (11), Usuários (9), Minutas (9), Atualização (9), Processos (9), Agenda (8), Escritório (7).

### 2.2 Três tipos de texto e o que fazer com cada um
| Tipo | Exemplo real | Destino |
|---|---|---|
| **Explicação de uso** | "Arraste um cartão para Concluído…", "Toque num dia para abrir a semana nele", "Digite a tarefa e tecle Enter… Tab… Esc…", "Como funciona (1 2 3 4)" no Orçamento | vira **ícone "i"** (toque abre uma bolha curta; fecha ao tocar fora ou Esc) |
| **Subtítulo que repete o número** | "nada para hoje", "sem saldo informado", "despesas pagas no mês" nos cartões | **some** quando só repete o título; fica só quando traz dado novo ("atrasado há 28 dias") |
| **Estado vazio** | "Nenhum compromisso em aberto" | fica, **numa linha curta, sem ensinar** |
| **Aviso acionável** (não é legenda) | "A leitura do Diário Oficial ainda não rodou", "4 publicações fora da sua visão" | **fica** (é alerta); passa a ocupar uma linha só e, quando couber, vai para a Central de atenção |

Regra de bolso para o dono e para as próximas telas: *texto que carrega dado (valor, data, nome, contagem) fica; texto que ensina a usar vira "i"; texto que repete o título some.* Nada de ferramenta sai: tudo o que hoje está na tela continua acessível, só muda de lugar.

### 2.3 O "i" que já existe e o que fazer com ele
- Finanças antigas (`aplicarInfoFin` em `cliente/index.fonte.html` ~6513): transforma `.saldo-data` dentro de `.financeiro-bloco/.meta-card/.bolso` em nota fechada + botão `.info-btn` (círculo âmbar com "i"). É o que se vê em PJ › "Saldo atual informado ⓘ" e "Receitas ⓘ".
- Obra: tem a sua própria versão (`data-ob-info`, `.info-nota`).
- Revisões e Próximos passos: botão "?" que abre o painel "Como funciona".
- **Proposta:** um componente único `infoHtml(texto)` (botão "i" + bolha; funciona no toque, teclado e leitor de tela; sem `title`, que não existe no celular) e um conversor `infoAplicar(raiz, seletores)` genérico que serve de ponte para as telas antigas. As 3 versões passam a usar o mesmo CSS/JS. Um teste "guarda" conta as legendas por tela e falha se alguma tela passar do limite combinado (assim a poluição não volta).

### 2.4 Proposta por tela (prioridade do dono: Agenda e Financeiro)
**Agenda (hoje: 6 faixas de controle antes do 1º cartão)**
1. Uma barra só: vistas (Resumo · Meu dia · Semana · Mês · Lista · Quadro) à esquerda; à direita ícones **buscar**, **filtros** (abre a lista de chips: Tudo, Prazos, Audiências…), **+ Novo compromisso**; "Calculadora de prazos" vai para o menu "⋯". "Minha agenda | Escritório" vira um seletor discreto no título.
2. "Por urgência | Por situação" vira um interruptor pequeno ao lado do título do quadro; a dica de arrastar vira "i".
3. Cartão do quadro: como o cartão agora abre a ficha, **Concluir / Adiar / Editar** viram 1 botão principal + "⋯" (mesmo padrão já usado nos Próximos passos).
4. Resumo: tirar "nada para hoje / prazos processuais a vencer…" dos 4 cartões; "Toque num dia…" e "Em aberto até 30 dias…" viram "i".
5. **Defeito achado:** em Resumo › "Carga por pessoa" os rótulos dos dias ("sáb dom seg ter qua") se sobrepõem à palavra "atrasadas" (1280 px). Corrigir junto.

**Finanças (8 sub-abas)**
1. Visão geral: manter Patrimônio, Saldo PJ, Saldo PF, Folga projetada e Fechamento PF como números principais; **Reserva de emergência** e **Recebido no mês** descem para uma segunda fileira recolhida ("Mais indicadores") — continuam lá; subtítulos dos cartões viram "i"; legendas dos 3 gráficos (Tracejado = previsão…, Toque num mês…) viram "i"; "Recebido × Despesas" e "Fluxo" ficam lado a lado só no desktop.
2. Orçamento: o bloco "Como funciona (1–4)" vira um "i" ao lado do título (145 palavras → ~0 na tela).
3. PJ/PF/Divisão do mês/Patrimônio/Despesas/Análises: mesma regra (subtítulo repetido some, explicação vira "i"; "Projeção · ainda não é dinheiro" fica no título da caixa tracejada, o resto vira "i").
4. Extratos: o parágrafo de "Documentos do banco" (3 linhas) e "Lançamentos de datas anteriores…" viram "i".
5. Obra: unificar o "i" da Obra com o componente novo.

**Jurídico:** Publicações (Resumo: 3 avisos + 3 legendas de rodapé), Processos/Análises, Delegadas ("Digite a tarefa e tecle Enter…" → "i" ao lado do cabeçalho), Clientes, Alvarás/Acordos (legendas de rodapé dos cartões), Iniciais, Minutas, Atualização (parágrafo de "Nenhum cálculo salvo ainda…" fica curto), Conversas. **Fichas e formulários:** a explicação passa para um "i" ao lado do rótulo do campo (Cadastro de Inicial/parcelas/alvará, Publicações › Configurar peças, Usuários, Escritório, Minutas).

### 2.5 Ordem das ondas de minimalismo
M1 componente "i" + ponte para os 3 jeitos antigos + teste-guarda → M2 Agenda → M3 Finanças (inclui Extratos e Obra) → M4 telas jurídicas → M5 fichas e formulários (cadastro, usuários, escritório). Cada onda se mede com a ferramenta de auditoria (palavras de legenda antes × depois, prints 1280/390) e roda os testes das telas tocadas.

## 3. Parte B — Arquivos dentro do sistema (R2)

### 3.1 O que já existe e se reaproveita
- Bucket `horus-peticoes` (binding `ARQUIVOS`), prefixos hoje: `aten/` (áudios), `ext/` (extratos recebidos), petições em `_peticoes`, `minutas/` (fontes). Cota gratuita acompanhada em `calcularUso` (`src/peticoes.js`): 10 GB, 1 milhão de gravações e 10 milhões de leituras por mês, com bloqueio ao atingir.
- Padrão de servidor pronto: coleção reservada `_xxx` (fora da API genérica, só rotas dedicadas, o servidor decide o estado), 25 MB por arquivo (`MAX_ARQUIVO`), leitura com `Range`, contagem de operações (`somarOp`), registro de ações (`stmtRegistro`) e lixeira de 30 dias.
- Telas onde encaixar: ficha do cliente (`pfMontarFicha`, abas Resumo · Honorários · Processos · Minutas · Atendimentos · Cobrança · Dados · Histórico) e ficha do processo (`prAbas`: Resumo · Agenda · Publicações · Passos · Conversa · Honorários · Dados · Histórico). A aba nova segue o mesmo molde de `prEquipeHtml`.
- **Lacunas encontradas:** (1) os arquivos do R2 não entram no backup nem na restauração; (2) o cálculo de uso só soma as petições (áudios têm limite próprio de 8 GB e extratos não são somados): com documentos, os 10 GB seriam estourados sem aviso; (3) o limite de 25 MB atende PDF e foto, mas não vídeo/áudio de prova.

### 3.2 Desenho recomendado
- **Onde:** mesmo bucket, prefixo novo `doc/<clienteId ou processo>/<idDoc>-<nome>` com chave **imutável** (nunca sobrescrever: o R2 não tem histórico de versões; trocar um arquivo gera um novo objeto e o antigo vai para a lixeira).
- **Metadados:** coleção reservada `_documentos` (D1), com: `id, nome, categoria, clienteId?, processo? (CNJ só dígitos), casoId?, minutaId?, tipo, tam, sha256, enviadoPor, em, descricao, dataDoDocumento, assinado (sim/não), status (ativo/lixeira)`. Reservada (e não coleção comum) para ninguém conseguir, pela API genérica, apontar para o arquivo de outro cliente.
- **Categorias iniciais:** Procuração · Contrato de honorários · Documentos pessoais · Provas · Peças e decisões · Comprovantes · Outros (editável pelo proprietário). Cada arquivo liga a cliente e/ou processo; o que está no processo aparece também no cliente (agrupado "do processo X"); a procuração do cliente aparece no processo (marcada "do cliente").
- **Rotas:** `GET /api/documentos?cliente=&processo=`, `POST /api/documentos` (corpo = arquivo; nome, categoria e vínculo em cabeçalhos), `GET /api/documentos/<id>/arquivo` (com `Range`, `Content-Disposition`, `X-Content-Type-Options: nosniff`), `PUT` (renomear, trocar categoria/vínculo), `DELETE` (lixeira) e `POST …/restaurar`.
- **Permissões:** proprietário tudo; advogado só dos seus clientes/processos (mesma regra `escopoDoAdvogado` de hoje); estagiário vê o escritório jurídico (como já vê processos e minutas), envia e edita, **exclui só com a permissão "excluir"**; familiar nada. Categoria "Contrato de honorários"/"Comprovantes" pode ser ocultada da estagiária (decisão do dono, ver §5). Todo envio, download e exclusão entra no registro de ações (LGPD: quem abriu o documento do cliente).
- **Segurança do arquivo:** lista fechada de tipos (PDF, imagens, DOCX/XLSX, TXT, áudio/vídeo na fase 5), conferência do tipo pelos primeiros bytes, **nada de HTML/SVG/script**; download sempre com `Content-Disposition` e `nosniff`; pré-visualização só de PDF e imagem, em janela isolada. Sem antivírus no Cloudflare: por isso o app nunca executa o arquivo, só entrega.
- **Telas (sem poluir):** aba **Documentos** nas duas fichas: lista simples (ícone do tipo · nome · categoria · data · "⋯"), um botão **Enviar arquivo** (no celular oferece câmera/galeria/arquivos; vários de uma vez), arrastar e soltar no computador, filtro por categoria numa linha, **sem legendas** (ajuda no "i"). Na ficha do cliente a aba "Minutas" é **incorporada** ao Documentos (continua listando as minutas geradas, como "Gerados pelo Horus") para não crescer o número de abas.
- **Integração com o que já existe (maior ganho):** (a) ao gerar procuração/contrato em Minutas, botão **Guardar na ficha**; (b) botão **Anexar assinada** que marca "Assinada ✓" e alimenta a conferência de contratos (Fase G) e a Central de atenção ("contrato sem cópia assinada há N dias", "processo sem procuração"); (c) a Inicial protocolada de `_peticoes` aparece na lista como item somente leitura (sem duplicar o arquivo); (d) Atendimentos continuam no lugar deles, com atalho.

### 3.3 Custos e limites
- Plano gratuito do R2 hoje: 10 GB. Estimativa: um cliente com procuração, contrato, documentos pessoais e algumas provas ocupa 5–20 MB; 500 clientes ≈ 2,5–10 GB (sem vídeo). Passando disso o R2 cobra, em valores de referência, cerca de US$ 0,015 por GB por mês (50 GB ≈ US$ 0,75/mês), sem cobrança de download. É preciso o dono autorizar a conta paga **antes** de chegar perto do limite, porque hoje o sistema **bloqueia** novos envios aos 100%.
- Limite de 25 MB por arquivo vale para PDF/foto (digitalizações boas ficam abaixo). Arquivos maiores (vídeo/áudio de prova) exigem envio em partes (multipart do R2) — fase própria.

### 3.4 Riscos e como cobrir
| Risco | Cobertura |
|---|---|
| Perda: arquivo apagado ou bucket com problema (não há backup) | chave imutável + lixeira de 30 dias (arquivo só some na limpeza); **cópia semanal** automática para um 2º bucket (`horus-documentos-copia`) pelo cron que já existe; botão "baixar tudo do cliente/processo (.zip)"; os metadados entram no backup/restauração atual |
| Estouro da cota sem aviso | somar `doc/`, `aten/`, `ext/` e petições no mesmo medidor, com alerta aos 80% (já existe a faixa) |
| Vazamento entre advogados | rotas só no servidor, mesmas regras de escopo dos processos; teste de permissões por papel (padrão `permissoes`) |
| Arquivo malicioso | lista de tipos + `nosniff` + sem pré-visualização de HTML |
| Nome/URL previsível | chave com id aleatório; download só autenticado (nunca URL pública) |

## 4. Ordem recomendada (minimalismo + arquivos)
| # | Passo | O que entrega | Por que nesta posição |
|---|---|---|---|
| 1 | **M1** Componente "i" + ponte + teste-guarda | fundação única para tirar legendas | pequeno, sem risco, e as telas novas de Documentos já nascem sem legenda |
| 2 | **D0** Medidor único de uso do R2 + alerta | cota somando petições, áudios, extratos e documentos | evita estouro silencioso antes do 1º arquivo |
| 3 | **D1** Servidor `src/documentos.js` (rotas, permissões, lixeira, registro, testes de papel) | nada visível ainda | é a parte que não pode errar (segurança) |
| 4 | **D2** Aba Documentos na **ficha do cliente** (procuração, contrato, pessoais) | enviar/abrir/renomear/excluir | é onde começam os documentos assinados |
| 5 | **D3** Integração com **Minutas** (Guardar, Anexar assinada, alertas na Central de atenção) | fecha o ciclo gerar → assinar → guardar | maior ganho do dia a dia |
| 6 | **D4** Aba Documentos na **ficha do processo** (provas, peças, decisões) + visão cruzada cliente↔processo | provas do processo | reaproveita 100% de D2 |
| 7 | **D5** Cópia semanal para 2º bucket + baixar .zip + metadados no backup | segurança dos dados | a partir daqui o R2 pode ser "a" cópia do escritório |
| 8 | **M2** Agenda enxuta | barra única, cartão com ⋯, "i" | prioridade do dono; independente de D |
| 9 | **M3** Finanças enxutas (+ Extratos, Obra) | Visão geral, Orçamento, PJ/PF… | idem |
| 10 | **D6** Envio pelo celular (câmera → vários prints viram 1 PDF; Compartilhar do Android/iPhone com escolha do cliente/processo) | rotina de campo | depende de D2/D4 |
| 11 | **M4/M5** Jurídico e fichas/formulários | restante das legendas | menor peso por tela |
| 12 | **D7** Arquivos grandes (vídeo/áudio de prova, envio em partes), busca por nome, anexar documento a passo/publicação | extras | só se o uso real pedir |

Observações da ordem: M2 e M3 podem ser intercaladas com D2–D5 conforme a vontade do dono (são independentes); D1 antes de qualquer tela de arquivo; D5 antes de recomendar ao escritório abandonar o Drive.

## 5. Decisões que dependem do dono
1. A estagiária vê **todas** as categorias ou fica sem "Contrato de honorários" e "Comprovantes"? (sugestão: vê tudo, exceto honorários/comprovantes de pagamento, igual ao que já não vê de totais)
2. Quem exclui: proprietário e quem enviou; estagiária só com a permissão "excluir" (como hoje)?
3. Pode ligar a conta paga do R2 quando passar de ~8 GB (≈ US$ 0,015/GB·mês)? E criar o 2º bucket de cópia?
4. Vídeo/áudio de prova entram agora ou ficam para depois (D7)?
5. As categorias iniciais acima servem, ou quer outras (ex.: "Laudos", "Decisões")?
6. Posso mover "Calculadora de prazos" e "Minha agenda | Escritório" na Agenda como proposto? E recolher "Reserva de emergência" e "Recebido no mês" em "Mais indicadores"?
