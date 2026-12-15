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
