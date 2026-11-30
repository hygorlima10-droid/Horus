# Atualização monetária: análise (30/11/2026, versão 2)

Base do esboço `esboco-atualizacao-telas.png` e `esboco-atualizacao-relatorio-regras.png`. **Nada implementado ainda.**

## 1. O que foi conferido hoje, e em que fonte

| Ponto | Situação |
|---|---|
| **Súmula 14 do STJ**: "Arbitrados os honorários advocatícios em percentual sobre o valor da causa, a correção monetária incide a partir do respectivo ajuizamento" (Corte Especial, 08/11/1990) | Texto e data **confirmados** no site do STJ (SCON, pesquisa de 30/11). Um julgado do STJ restringe a súmula aos honorários fixados sobre o valor da causa (art. 20, §3º do CPC/73); em honorários por equidade ela não se aplica. Para o CPC/2015 **não achei** confirmação de como se aplica; conferir antes de usar em caso concreto. |
| **REsp 1.984.292/DF, 3ª Turma**: juros de mora sobre honorários sucumbenciais | **Confirmado indiretamente**: o AREsp (Moura Ribeiro, 3ª Turma, julgado em 13/10/2025) o cita como firmando que os juros correm **desde o trânsito em julgado** (art. 85, §16 do CPC), por serem honorários obrigação de quantia certa, e não da intimação do cumprimento de sentença. **Não confirmei** relatora (Nancy Andrighi) nem DJe de 1/4/2022: o inteiro teor do REsp não veio pela ferramenta. Conferir no site do STJ. |
| **Lei 14.905/2024**: art. 389, parágrafo único (correção pelo IPCA, salvo convenção ou lei) e art. 406 (taxa legal = Selic − IPCA; se negativa, zero) | Conteúdo **confirmado em fontes secundárias** (Senado, Câmara, escritórios). O texto do Planalto **não abriu** pela sessão; não conferi artigo por artigo. |
| **Vigência**: 30/08/2024 (60 dias após a publicação em 1/7/2024) | Fontes divergem em um dia (30 ou 31/08). O app deixa o **marco configurável**, padrão 30/08/2024 (o mesmo do DrCalc). |
| **Resolução CMN 5.171/2024**: taxa legal = Fator Selic ÷ Fator IPCA − 1, mínimo zero, divulgada pelo BCB no 1º dia útil | **Confirmado em fontes secundárias**. Os valores publicados batem com a conta: 1,01215220 ÷ 1,0006 − 1 = 1,1545% (ago/2026), igual à série 29543. |
| **Tema 1368 do STJ** (Selic como taxa legal do art. 406 antes da Lei 14.905) | Só em fontes secundárias, que **divergem** na votação (unânime ou 6 a 5) e nas datas. Tratar como "reportado, a conferir". |
| Séries do Banco Central e do IBGE | **Testadas ao vivo**: respondem IPCA (433), INPC (188), IGP-M (189), IGP-DI (190), IPCA-15 (7478), IPCA-E (10764), Selic mensal (4390) e diária (11), TR (7811 mensal, 226 diária), taxa legal (29543) e seus fatores (29541 Selic, 29542 IPCA). Valores de jan a mar/2024 batem com os divulgados (ex.: IPCA 0,42/0,83/0,16). A taxa legal só existe a partir de set/2024. |

A pesquisa de jurisprudência do Jusratio está sem créditos no plano gratuito até 05/12/2026; usei o STJ e o conector jurídico.

## 2. O DrCalc (planilha de débitos judiciais)

Lido por download direto (`drcalc.net` liberado no ambiente pessoal desta sessão; pode ser removido). Funções aproveitadas (sem layout):
- Lista de itens (até 480), cada um com **tipo**: parcela de débito, custa judicial, despesa processual ou desconto/abatimento. Só parcela de débito recebe multa, juros e correção; custas e despesas só correção; descontos entram como abatimento no fim.
- Geração em série (diária, semanal, mensal, anual) para pensões, aluguéis e prestações.
- Correção por **mês cheio**; juros com ou sem **pró-rata dia**; compensatórios e moratórios separados; simples ou compostos; "calcular juros a partir de"; juros sobre juros.
- Juros: Taxa legal (art. 406, Lei 14.905) a partir de 30/08/2024; antes, 12% a.a. (ou 6% a.a. antes de 12/01/2003). O DrCalc cita o Tema 1368 do STJ para a Selic menos IPCA.
- Multa e honorários do art. 523 em três modos (multa + honorários, só multa, nenhum), percentual ou valor fixo, incidindo ou não sobre juros, parcelas a vencer e multa.
- Mais de 60 índices, entre eles tabelas de tribunais (TJSP, TJMG, TJRJ, JF, TST) e privados (IPC-Fipe, CUB).
Não aproveitamos: login, layout, índices sem fonte oficial automática.

## 3. Regras por cenário (padrões editáveis)

Ver quadro 7 do esboço. Fundamentos: arts. 397, 405, 412 e 354 do CC; arts. 85 (§§11 e 16), 523, 700, 701 e 827 do CPC; Súmulas 14, 43, 54 e 362 do STJ. **Não conferi hoje o texto oficial desses dispositivos**; antes de implementar, cada regra fica com a base legal visível na tela e entra em teste.

## 4. Desenho técnico previsto

- **Índices**: módulo novo, mesmo padrão de `src/indices.js` (D1 `_indices`, atualizado pelo robô diário e sob demanda). Séries do BCB/IBGE desde jul/1994 (~390 meses por série, poucos KB).
- **Motor** em JavaScript puro e determinístico (mesmo código no navegador e nos testes): correção por fator mensal acumulado, juros simples por padrão com pró-rata dia no mês parcial, imputação de pagamento (art. 354: juros antes do principal), multa e honorários do art. 523, projeção com marcação "projetado".
- **Salvamento**: coleção própria ligada a processo e cliente, com histórico de cada "refazer até hoje"; mesma regra de acesso dos processos.
- **PDF**: texto pesquisável, A4, com parâmetros, base legal, evolução do saldo, resumo, fonte dos índices e memória de cálculo.
- **Testes**: casos de referência com índices fixos; contraprova manual contra o DrCalc em alguns casos antes de liberar.

## 5. Pontos abertos (viram as perguntas do esboço)
Regime anterior a 30/08/2024 (Selic ou 1% a.m. + INPC); imputação do abatimento; base da multa e dos honorários do art. 523; PDF direto ou página para impressão; tabelas de tribunal na 2ª fase; escopo desde jul/1994.

## 6. Planilha do TJDFT enviada pelo proprietário (JuriscalcWeb) e decisões da versão 2

**Estrutura do demonstrativo** (adotada no PDF): cabeçalho (moeda, data final, índice, tipo de juros) → valores principais (data, valor, índice, fator, valor da atualização, valor atualizado, % de juros acumulado, juros, total = A) → valores acessórios (multa e honorários do art. 523, com base de cálculo e percentual) → custas recolhidas (data, valor, fator, atualizado) → agrupamento (honorários, "montante em favor do credor", total do cálculo). Acrescentamos: quadro próprio de **abatimentos** (data e valor de cada um) e a **evolução do saldo**.

**Método conferido contra os números da planilha** (índices oficiais do Banco Central, consultados hoje):
- Correção: **IPCA do mês da data até o último mês publicado, inclusive**. IPCA de 01/2026 a 10/2026 = 4,0968% e atualização de R$ 16.632,63 sobre R$ 405.985,90 (idêntico). Custas de 10/2025: 4,722526% e R$ 651,13 (idêntico).
- Juros: **soma das taxas legais mensais (SGS 29543), pró-rata dia no mês parcial, simples, aplicados sobre o valor atualizado**; os dias contam da data do valor (inclusive) até a data final (exclusive): janeiro 27/31, novembro 25/30. Resultado 7,742148%, idêntico ao da planilha; 7,742148% de R$ 422.618,53 = R$ 32.719,75, também idêntico.
- Multa e honorários do art. 523: 10% e 10% da base A (principal atualizado + juros). Montante do credor = A + multa + custas; total = montante + honorários.
Essa planilha vira o **primeiro caso de teste automático** do motor (só os números, sem nomes).

**Respostas do proprietário (30/11):** um só cenário "Cumprimento de sentença" com os termos iniciais preenchidos conforme a sentença ou o acórdão (sem regra própria de "condenação"); parcelas **sucessivas** (o sistema preenche as datas seguintes) ou **avulsas**, e valor mensal contínuo; honorários sobre o **valor atualizado da causa** (o usuário informa o valor da causa e a data do ajuizamento; o sistema atualiza e aplica o percentual); abatimentos sempre no valor total atualizado, com data e valor de cada um; custas e despesas listadas com data e valor; regra da Lei 14.905/2024 marcada primeiro; base da multa e dos honorários do art. 523 no saldo atualizado, sem calcular o prazo de 15 dias úteis; PDF gerado no app com opção de salvamento; prioridade de tribunais TJGO e STJ.

**TJGO e STJ:** a pesquisa não achou tabela oficial de atualização desses tribunais que possa ser buscada automaticamente (só TJMG, TJDFT e sites privados). Caminho proposto: **perfil de cálculo** reproduzido a partir de uma planilha-modelo de cada tribunal, como foi feito com o TJDFT.
