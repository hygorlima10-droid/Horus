# Estudo: retenção do ISS na nota de advocacia (Simples Nacional, Morrinhos-GO)

Data: 15/12/2026. Só pesquisa; nenhum dado real do escritório neste arquivo (valores do boleto, CNPJ e clientes ficam fora). **Não é parecer tributário**: serve para o dono conversar com o contador.

## 1. Resposta curta
- **Pela lei federal, advocacia (item 17.14 da lista da LC 116/2003) NÃO tem retenção obrigatória do ISS pelo cliente.** O ISS é devido pelo próprio escritório, no município do escritório (Morrinhos).
- A única brecha seria a lei municipal de Morrinhos atribuir ao cliente (tomador) a responsabilidade pelo ISS. **O texto do Código Tributário de Morrinhos (LC municipal 005/2000 e alterações) não pôde ser lido nesta sessão** (o site da câmara não abre daqui). Este ponto fica em aberto até o dono mandar o PDF ou o contador confirmar.
- Mesmo que a lei municipal previsse retenção, a LC 123/2006 (art. 21 §4º) só aceita retenção de optante do Simples se respeitar o art. 3º da LC 116 (ISS devido no local do prestador). Advocacia não está nas exceções do art. 3º.
- Na prática, o que o escritório já faz (emitir a nota com alíquota de 2% e o contador pagar o ISS dentro do boleto do Simples) é o procedimento normal de quem **não** tem retenção.

## 2. Base legal federal
- **LC 116/2003 art. 5º**: contribuinte do ISS é o prestador. **Art. 3º**: ISS devido no estabelecimento do prestador (exceções nos incisos I a XXV; 17.14 não está entre elas).
- **Art. 6º**: município pode, por lei, atribuir a terceiro a responsabilidade pelo imposto. **§2º, II**: tomador pessoa jurídica é responsável nos subitens 3.05, 7.02, 7.04, 7.05, 7.09, 7.10, 7.12, 7.16, 7.17, 7.19, 11.02, 17.05 e 17.10. **17.14 (advocacia) não consta.**
- **LC 123/2006 art. 18 §6º**: a retenção obrigatória pelo tomador, para optante do Simples, vale só para os serviços do art. 6º §2º da LC 116 (lista acima). **Art. 21 §4º**: retenção do ISS de optante só se observado o art. 3º da LC 116; a alíquota retida deve vir na nota e corresponde à alíquota efetiva do mês anterior (se não vier, aplica-se a maior alíquota). O valor retido é definitivo e a receita retida sai do ISS do boleto.
- **LC 123 art. 18 §5º-C, VII**: serviços advocatícios ficam no **Anexo IV** (contribuição previdenciária patronal fora do boleto, recolhida pela regra geral). Por isso o boleto do escritório não traz a parte do INSS patronal.
- Limite do ISS dentro do Simples: 5% (art. 18 §1º-B, I).

## 3. O boleto do Simples
Compõe-se de IRPJ, CSLL, COFINS, PIS e ISS (Morrinhos); o ISS é a maior parcela. Sem CPP (Anexo IV). Isso mostra que o ISS está sendo recolhido **dentro do boleto**, ou seja, **sem retenção pelo cliente**.

## 4. ISS fixo (sociedade uniprofissional) — possibilidade a estudar com o contador
O DL 406/68, art. 9º §§1º e 3º, permite ISS **fixo anual por profissional** para sociedades de profissionais liberais (inclui advogados). Jurisprudência: STF Súmula 663 (dispositivos recebidos pela Constituição); STF RE 940769 (repercussão geral: lei municipal não pode impor obstáculos à tributação fixa de sociedades de advogados); STJ Tema Repetitivo 1323 (08/10/2025: responsabilidade limitada não impede por si só o ISS fixo, desde que haja prestação pessoal pelos sócios, responsabilidade técnica individual e ausência de estrutura empresarial); STJ REsp 1740420 e AgRg no Ag 1403527; TJGO tem acórdãos recentes no mesmo sentido (ex.: 5159648-72.2025.8.09.0051, 5807170-80.2024.8.09.0051).
**Ressalvas:** (a) é para *sociedade* de advogados; o escritório emite por CNPJ de advogado individual, o que precisa ser avaliado; (b) dentro do Simples a LC 123 só prevê ISS fixo expressamente para contabilidade (§22-A); há controvérsia sobre estender à advocacia; (c) depende do que o município aceita. É planejamento tributário, não emissão de nota.

## 5. O que isso muda no Horus
1. Campo **"ISS retido pelo cliente?"** com padrão **Não** (`tpRetISSQN = 1` na DPS). Só marcar "retido" em nota específica se o contador mandar.
2. **Alíquota** configurável na aba Dados (o escritório usava 2% no site da prefeitura). A DPS de teste foi com o percentual aproximado do Simples (`pTotTribSN`): **confirmar com o contador** qual valor deve constar.
3. Reforma tributária (CBS/IBS): LC 214/2025 (art. 127) e Dec. 12.955/2026 (art. 202) preveem redução de 30% para advogados; entra na nota a partir de 2027. Fica para a Fase 4.

## 6. Perguntas para o contador
1. Morrinhos tem lei que obriga o cliente a reter ISS de advogado? (Se sim, qual artigo.)
2. Qual alíquota devo informar na nota nacional (2%? a efetiva?) e o que vai em `pTotTribSN`?
3. O escritório pode/convém recolher ISS fixo como sociedade uniprofissional?
4. Morrinhos já exige o Emissor Nacional ou ainda aceita o sistema da prefeitura? `cTribMun` correto?

## 7. Lacunas
- Texto da LC municipal 005/2000 (CTM de Morrinhos, consolidado até 03/2021, e alterações como a LC 082/2018): **não lido**. Para fechar: o dono envia o PDF do Código Tributário (público, sem dado privado) ou o contador responde a pergunta 1.
- Fontes: base Jusratio (legislação federal e jurisprudência STF/STJ/TJGO). Nada consultado no Sefin real.
