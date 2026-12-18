# Estudo: emissão de notas fiscais (NFS-e Nacional) dentro do Horus — 15/12/2026

Status: pesquisa apresentada ao dono; **nada foi implementado**; aguarda decisão e respostas da seção 7.
Limite da pesquisa: nesta sessão não consegui abrir os PDFs oficiais do gov.br nem os sites dos fornecedores (rede bloqueada para leitura de páginas); usei só os resumos da busca. Endpoints, versões e preços abaixo precisam ser conferidos nas fontes oficiais antes de qualquer código.

## 1. O que mudou
- O Padrão Nacional da NFS-e (Receita/CGNFS-e) virou o jeito único para optantes do Simples. Pelos resultados, a Resolução CGSN 191/2026 fixou **1º/11/2026** para ME/EPP optantes (a 189/2026, que dizia 1º/09, foi revogada). Em 2027 entram CBS/IBS na nota.
- Existem 3 portas: **Emissor Nacional Web/app** (hoje: login gov.br ou certificado), **API do contribuinte (Sefin/ADN)** e **APIs de intermediários** (empresas que emitem por você).

## 2. A API oficial (o que consegui apurar)
- Emite e consulta; resposta síncrona. Pelas fontes (blogs/repositórios, não o manual oficial): `POST /nfse` com JSON `{ dpsXmlGZipB64 }` = DPS em XML **assinado** (XMLDSig), compactado (GZip) e em Base64; devolve a nota (chave de acesso). Cancelamento por evento; consulta por chave e por DPS.
- Autenticação: **certificado digital ICP-Brasil A1 ou A3 (e-CNPJ/e-CPF) no TLS** (mTLS). Sem certificado não há emissão por API (o Emissor Web aceita gov.br).
- Existe ambiente de **produção restrita** com Swagger para testes; o manual do contribuinte v1.1 e o manual integrado são os documentos de partida (gov.br/nfse › documentação técnica).
- Custo: gratuito (é do governo). Esforço: alto (montar DPS, assinar XML, tratar erros, acompanhar versões; notas técnicas NT 004/007/009 mudam os campos).

## 3. Caminhos para o Horus
| | A) Direto na API do governo | B) Intermediário (Focus NFe, Nuvem Fiscal, PlugNotas, Notaas…) | C) Assistido (sem integração) |
|---|---|---|---|
| Como | Horus monta, assina e envia | Horus envia JSON simples; o fornecedor assina e emite | Horus prepara os dados e o dono emite no Emissor Nacional |
| Custo | R$ 0 por nota | Mensalidade (Focus: ~R$ 90–95/mês p/ 100 notas, R$ 0,11 a mais; outros sem preço público — confirmar) | R$ 0 |
| Esforço | Alto | Médio | Baixo |
| Certificado | Fica com o Horus (risco) | Fica com o fornecedor | Não precisa |
| Acompanha mudanças do governo | Nós | Fornecedor | Governo |
| Risco | Chave do e-CNPJ guardada no Horus | Dependência e custo | Ainda copia/cola uma vez |
- Obstáculo técnico do A: o Horus roda em Cloudflare Worker; mTLS de saída exige o recurso "mTLS certificates" (certificado em PEM, não .pfx) e a assinatura XML teria de ser feita no Worker. Possível, mas é a parte mais delicada.
- **Recomendação:** começar pelo **C** (já tira o trabalho de digitar) e preparar o **B** para a emissão automática; A só se o volume justificar.

## 4. Como ficaria dentro do Horus
- Botão **"Emitir nota"** em cada **parcela de honorário** e em cada **recebimento avulso**, e "Emitir nota do recebido" ao dar baixa.
- A ficha já vem preenchida: tomador (nome, CPF/CNPJ, endereço — já cadastrados), serviço (advocacia, descrição do contrato), valor da parcela, competência, impostos do escritório. O advogado confere e confirma.
- Depois: guarda chave de acesso + PDF/XML na aba **Documentos** do cliente, marca a parcela com "Nota emitida ✓", e a **Central de atenção** avisa "recebido sem nota".
- Cancelar/substituir nota, relatório mensal de notas para o contador, perfis (só proprietário/advogado emitem; estagiária/secretária preparam rascunho), tudo na auditoria.
- 2027: campos de CBS/IBS (NBS, indicador da operação, CST, classificação tributária).

## 5. Pontos de atenção (advocacia)
- **ISS de sociedade de advogados:** há ISS fixo por profissional (sociedade uniprofissional) e há decisões divergentes sobre acumular com o Simples (STF RE 940.769 reforça o regime fixo; parte da jurisprudência diz que o Simples exclui o fixo). Como isso se informa na DPS do padrão nacional **não encontrei**; precisa do contador.
- Código do serviço (LC 116, item 17.14 advocacia) e código nacional de tributação: confirmar com o contador e testar na produção restrita.
- Cada CNPJ emite com o próprio certificado; se são vários advogados com CNPJs separados, são vários certificados/procurações.

## 6. Fases propostas (cada uma entregue e testada separada)
1. Decisão + conferência dos manuais oficiais + teste em produção restrita.
2. Assistido: ficha "Preparar nota" com dados prontos + registro "nota emitida" (número/chave, PDF no Documentos) + alerta "recebido sem nota".
3. Emissão automática (B ou A) com cancelamento e relatório mensal.
4. CBS/IBS 2027 e emissão em lote/recorrente (parcelas mensais).

## 7. Perguntas ao dono
1. Quantos CNPJs emitem (sociedade única ou cada advogado)? Em qual(is) município(s)?
2. Têm certificado e-CNPJ A1 (arquivo) ou A3 (token)? Quem guarda?
3. O contador já define o ISS (fixo ou sobre receita) e a retenção? Pode informar o código usado hoje?
4. Quantas notas por mês, e quantas são parcelas do mesmo cliente?
5. Aceita mensalidade de intermediário (~R$ 100/mês) para ganhar tempo?

---
## 8. Atualização 15/12 — conferido nos documentos oficiais (www.gov.br/nfse) e respostas do dono

**Respostas do dono:** 4 advogados, cada um com o seu CNPJ (sem sociedade; parceria entre os profissionais). Notas dos honorários pagos por clientes e, no caso de 3 advogados, dos honorários pagos pelo Murilo. Todos têm certificado A1 do CNPJ e A3 de pessoa física (OAB). ISS sobre a receita (Simples); código de serviço desconhecido. Volume: 10 a 15 notas por mês no total. **Não quer mensalidade → caminho A (API oficial, grátis).**

**Lido nas fontes oficiais** (manuais de 03/2025 a 12/2026; arquivos baixados só no scratchpad, não no repositório):
- Emissão: `POST /nfse` na Sefin Nacional, **síncrona**: recebe a DPS (XML) e devolve o XML da NFS-e ou o motivo da rejeição. Substituição de nota = mandar nova DPS com a chave da antiga (gera evento de cancelamento por substituição). Cancelamento = `POST /nfse/{chave}/eventos` (pedido de evento em JSON, com XML assinado). Consultas: `GET /nfse/{chave}`, `GET/HEAD /dps/{id}`, eventos. Parâmetros do município: `GET /parametros_municipais/{município}/{serviço}` (alíquotas, regimes, retenções).
- Esquemas XSD v1.02 (08/12/2026) e leiaute (Anexo I v1.02, 10/12/2026): obrigatórios no prestador `opSimpNac` (3 = ME/EPP), `regApTribSN` (1 = ISS apurado pelo Simples), `regEspTrib`; no serviço `cTribNac` (6 dígitos), `xDescServ`, `cLocPrestacao`; valores `vServ`, `tribISSQN` (1 = tributável), `tpRetISSQN` (1 = não retido), `pTotTribSN` (alíquota do Simples) etc.
- **Código do serviço de advocacia: `171401` ("Advocacia")** na tabela oficial (aba MUN.INCID_INFO.SERV). O código municipal (`cTribMun`, 3 dígitos, opcional) depende da prefeitura.
- **Regime especial:** a lista oficial tem "6 – Sociedade de Profissionais". Mas, para optante ME/EPP que apura o ISS pelo Simples (`regApTribSN = 1`), a regra E0175 **obriga `regEspTrib = 0` (Nenhum)**. Como cada advogado tem CNPJ próprio e paga ISS sobre a receita pelo Simples, o caso deles é o simples: Nenhum. A dúvida do ISS fixo só vale para sociedade; conferir com o contador.
- **Assinatura:** o XML da DPS tem de ser assinado (XMLDSig) com certificado ICP-Brasil e a conexão usa certificado digital. Regra E0718: a assinatura vale se for do próprio CNPJ do emitente; ou PF que é o **responsável do CNPJ** no cadastro da Receita; ou quem tiver **procuração** ativa. CNPJ diferente (base diferente) exige procuração, cadastrada pelo outorgante no portal da Receita (Alternância de perfis e procurações).
- **CBS/IBS:** para optantes do Simples, o grupo só é obrigatório a partir de 2027 (nota do próprio leiaute).
- O Swagger do ambiente de testes (`adn.producaorestrita.nfse.gov.br/contribuintes/docs`) não abriu pela rede da sessão; o endereço exato do servidor de emissão (Sefin) e o formato do envelope JSON (`dpsXmlGZipB64`: DPS em GZip + Base64) vêm de fontes secundárias e **precisam ser confirmados no Swagger** na fase de teste. O leiaute muda (v1.01 → v1.02 em dezembro/2026): codar sempre contra o XSD vigente.

**Impacto para o Horus:** com 10–15 notas/mês e 4 CNPJs, só vale o caminho A. A parte difícil é técnica e de segurança: montar o XML, assinar (RSA/XMLDSig, canonicalização) e conectar com certificado dentro do Worker da Cloudflare, e **guardar com segurança 4 certificados A1** (quem tem o certificado emite como o CNPJ). Alternativa para reduzir risco: procuração eletrônica na Receita (um certificado emitindo pelos outros), a decidir com o contador.

**Fases revisadas:** 1) Preparar nota (sem certificado): ficha com tudo pronto + registro da nota emitida + PDF em Documentos + alerta "recebido sem nota"; 2) protótipo isolado no ambiente de testes com um certificado de teste (nada em produção, nada no app); 3) emissão no Horus com cofre de certificados, permissões (cada advogado só emite o seu CNPJ) e auditoria; 4) cancelamento, relatório mensal ao contador, 2027 (CBS/IBS).
**Perguntas novas ao dono/contador:** (a) Murilo é pessoa física ou CNPJ? (b) município de cada CNPJ e se a prefeitura já está no sistema nacional; (c) alíquota do Simples de cada advogado (a nota informa); (d) topa deixar os certificados A1 no Horus ou prefere procuração?

## 9. Fase 1 entregue (15/12)
- No Horus (só proprietário): botão em cada recebimento, aviso na Central, ficha "Preparar nota", registro da nota emitida (PDF em Documentos), dispensar com motivo, envio por WhatsApp/e-mail/Compartilhar. Detalhes em `docs/DECISOES.md` (entrada "Notas fiscais, Fase 1").
- Respostas do dono: Murilo tem CNPJ; município Morrinhos-GO (IBGE 5213806); assinatura A1 do CNPJ ou A3 da pessoa física responsável, sem procuração (cada advogado emite as suas).
- Alíquota: Anexo IV do Simples (advocacia), faixas nominais 4,5 / 9 / 10,2 / 14 / 22 / 33 %; efetiva = (RBT12 × nominal − dedução) ÷ RBT12; INSS patronal (CPP) é pago à parte. Ajuda de cálculo na aba Dados; **o contador confirma a alíquota de cada advogado** (depende da receita dos últimos 12 meses de cada CNPJ).
- Próximo: Fase 2 (protótipo no ambiente de testes do governo; precisa de certificado de teste entregue fora do chat) e Fase 3 (emissão no Horus).

## 10. Fase 2 (15/12): protótipo isolado em `prototipo-nfse/`
- Provado offline: DPS 1.02 válida no XSD oficial (tomador CPF, CNPJ e sem endereço); assinatura XMLDSig confere e acusa adulteração; leitura de `.pfx` na memória; envio POST com mTLS contra servidor falso local.
- Falta provar com o governo: (a) certificado (o A1 do CNPJ serve no ambiente de produção restrita, com dados fictícios) entregue **fora do chat**, e a rede liberar o host da Sefin de testes; (b) confirmar no Swagger oficial o endereço, o envelope JSON, os algoritmos de assinatura exigidos, o `cTribMun` de Morrinhos e a retenção do ISS quando o tomador é o Murilo (PJ).
- Decisão para a Fase 3: o Worker não consegue ler `.pfx` nem assinar com A3 (token físico). Caminhos: A1 guardado cifrado no Cloudflare (segredo) + mTLS do Worker, ou um pequeno programa local do advogado que assina e envia. A decidir com o dono depois do teste real.
