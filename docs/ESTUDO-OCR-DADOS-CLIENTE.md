# Estudo: aproveitar o texto lido dos documentos (OCR) para preencher a ficha do cliente e as minutas

Data: 11/12/2026. **Só estudo: nada foi implementado.** Base: escaneador e leitura de texto já prontos (`cliente/scanner.js`, `docs/DECISOES.md` "Escaneador"), ficha de qualificação (`cliente/qualificacao.js`, `cliente/cliente-ficha.js`) e motor de minutas.

## 1. Resposta curta

**Dá, e vale a pena**, com três regras: (1) o app **sugere e a pessoa confere** antes de gravar (nunca grava sozinho); (2) tudo que tem **conta de verificação** é provado pelo app (CPF tem dígitos verificadores; CEP confere na base dos Correios); (3) **a leitura roda no aparelho** por padrão; mandar a imagem para uma IA externa só se o dono liberar, clique a clique.

O ganho real está em **"o que falta"**: hoje a minuta de procuração/contrato só sai com sexo, nacionalidade, CPF e endereço completo (`qlFaltando`), e a declaração de hipossuficiência com nome, CPF e sexo (`qlFaltandoLeve`). Em vez de digitar, o advogado escaneia o RG/CNH e o comprovante de residência e confere.

## 2. O que já existe e como se encaixa

| Peça | Situação | Papel no plano |
|---|---|---|
| Campos da qualificação `cliente.qual` | sexo, nacionalidade, estadoCivil, profissao, cpf, rg, rgOrgao, cep, logradouro, numero, complemento, bairro, cidade, uf (PJ: `cliente.pj`, com representantes) | **destino** do que for lido |
| `qlCpfValido`, `qlCpfMascara`, lista de UFs e órgãos emissores (`QL_UFS`, `QL_ORGAOS`) | prontos, testados em Node | **validação** do que o OCR leu |
| Preenchimento de endereço por CEP (ViaCEP, `cliente-ficha.js`) | pronto | CEP lido → rua, bairro, cidade e UF vêm da base, não do OCR |
| OCR no aparelho (Tesseract, português) com posição das palavras | pronto (escaneador) | **fonte** do texto |
| Leitura de PDF com texto (pdf.js) | pronto (visualizador/extratos) | PDF digital (CNH-e, conta de luz) **sem precisar de OCR** |
| Leitura por Claude (`/api/ler`, chave `ANTHROPIC_API_KEY`, limite 200/dia) | existe no servidor para a leitura de documentos; não sei se a chave está ativa em produção | **plano B opcional** para foto ruim |
| Texto guardado no documento (`d.texto`) | **sem acento e em minúsculas, só para busca** | **não serve** para extrair dados: a extração tem de rodar logo depois do OCR (texto original) ou reler o arquivo |

Regra do app que se mantém: **sexo nunca é deduzido do nome**; só entra se o documento disser (a CIN, novo RG, traz o campo) e a pessoa confirmar.

## 3. O que dá para ler de cada documento

Esperado = minha estimativa, **ainda não medida** com documentos reais (ver §7).

| Documento | Campos úteis | Como achar | Esperado |
|---|---|---|---|
| **CNH digital / PDF do gov.br** | nome, CPF, RG + órgão/UF, nascimento, filiação, validade | texto do PDF (sem OCR); rótulos "NOME", "CPF", "DOC. IDENTIDADE/ÓRG. EMISSOR/UF" | alto |
| **CNH em foto** | os mesmos | OCR + rótulos; CPF validado pelos dígitos | médio (brilho, holograma) |
| **RG antigo / CIN (novo RG), frente e verso** | nome, nº do registro, órgão/UF, nascimento, filiação, naturalidade, CPF (CIN), sexo (CIN), nacionalidade (CIN) | OCR + rótulos ("REGISTRO GERAL", "FILIAÇÃO", "NATURALIDADE", "CPF"); verso e frente no mesmo PDF de 2 páginas | médio; RG antigo é o mais difícil (fundo, carimbos) |
| **Cartão/comprovante de CPF** | nome, CPF, nascimento | padrão `000.000.000-00` + dígitos verificadores | alto |
| **Comprovante de residência** (luz, água, fatura) | CEP, rua, número, bairro, cidade, UF | **CEP como âncora** (`00000-000`); rua/bairro/cidade vêm do ViaCEP; o número sai da linha da rua; complemento só sugerido | alto para CEP e rua; número médio |
| **Certidão de casamento/nascimento/união estável** | estado civil, nome do cônjuge, nascimento, filiação | rótulos; estado civil por palavra-chave ("casamento", "divórcio", "viúvo") | médio; sempre confirmar |
| **Contracheque / CTPS** | profissão/cargo, empregador, renda | já existe leitor de contracheque; CTPS é manuscrita/variável | profissão: médio |
| **Cartão CNPJ / contrato social** (cliente PJ) | CNPJ (com dígitos), razão social, endereço da sede, sócios/administradores | CNPJ validado (`qlCnpjValido`); sede por CEP | alto no cartão CNPJ; contrato social só como sugestão |

Não conto com QR code (nos RG/CNH o QR serve para validar online, não carrega os dados) nem com a "zona de leitura" (existe só em passaporte).

## 4. Como funcionaria na tela

**Uma folha única "Conferir dados lidos"**, sempre com a pessoa no comando:

- Mostra **cada campo encontrado**: valor lido, valor que já está na ficha, miniatura do trecho do documento de onde saiu, e uma caixinha "usar". Campo já preenchido na ficha **não é trocado a não ser que a pessoa marque**.
- Selos de confiança: ✔ provado (CPF/CNPJ/CEP confere), ● lido (rótulo + formato), ? incerto (aparece em amarelo, vem desmarcado).
- **Trava de pessoa:** compara o nome lido com o nome do cliente; se for outra pessoa (RG do cônjuge, de uma testemunha, de um representante), avisa e pergunta para quem é: o cliente, um representante da PJ, ou ninguém.
- Ao aplicar: grava em `cliente.qual` (o mesmo `cfqAplicar` do cadastro), registra no histórico "dados lidos do documento X" e deixa a prévia "Como sai na minuta" visível.

**Onde se chega nela (três portas):**
1. **Logo ao escanear** (no escaneador, depois da leitura): se o texto parece RG/CNH/CPF/comprovante, aparece "Achei dados do cliente. Conferir e preencher a ficha?".
2. **Em qualquer documento já guardado:** item "Ler dados deste documento" no menu ⋯ da linha (PDF com texto lê direto; foto/PDF escaneado roda o OCR de novo).
3. **Dentro das minutas:** hoje a folha da minuta mostra "falta: CPF, endereço completo". Ao lado, **"Ler de um documento"** abre os documentos do cliente (ou o escaneador) e já volta com a lista do que falta preenchida.

Extra possível: **"Novo cliente escaneando o RG"** (nome, CPF, RG, nascimento já preenchidos no cadastro).

## 5. Minutas

O motor de minutas **não muda**: ele já consome `qlParaMinuta`. O ganho vem de a ficha chegar completa. Cuidados por modelo:

- **Procuração:** precisa de qualificação completa (nome, nacionalidade, estado civil, profissão, RG, CPF, endereço). Estado civil e profissão quase nunca estão no RG: continuam sendo perguntados, com sugestão se houver certidão/contracheque.
- **Declaração de hipossuficiência:** só nome, CPF e sexo (modo "leve"); o app **não escreve renda nem situação financeira sozinho**: é declaração do próprio cliente. Contracheque anexado pode ser oferecido como documento de apoio, não como texto da declaração.
- **Contrato de honorários:** a parte do cliente sai igual; valor, forma e objeto continuam vindo do advogado (não existem em documento de identidade).
- **Procuração/contrato de PJ:** CNPJ e sede do cartão CNPJ; representantes (nome, CPF, RG) vão para `cliente.pj.representantes` pela trava de pessoa.

**Campos novos que o dono pode querer** (hoje não existem na ficha; servem para petições de INSS, trabalhista, família, inventário): data de nascimento, nome da mãe e do pai, naturalidade, e-mail/telefone (se já houver em outro lugar, reaproveitar), PIS/CTPS e título de eleitor só se um modelo pedir. Sugiro **começar sem novos campos** e acrescentar só os que um modelo realmente usar.

## 6. Plano em etapas (cada uma entregável e testável)

| Etapa | O que | Teste |
|---|---|---|
| **E1** | Módulo puro `cliente/extrator-pessoa.js` (sem tela, como `qualificacao.js`): recebe o texto original + palavras com posição → devolve campos com selo de confiança; reconhece o tipo do documento | Node, com um **banco de textos sintéticos** (RG, CIN, CNH, CPF, contas de luz/água, certidões) e casos de erro de OCR (O↔0, l↔1, "CPF 123 456 789 09") |
| **E2** | Folha "Conferir dados lidos" + aplicar em `cliente.qual` (sem sobrescrever sem marcar, trava de pessoa, histórico) | Playwright 1280/390, ficha antes/depois, minuta sai sem "falta:" |
| **E3** | As três portas (escaneador, menu ⋯ do documento, "Ler de um documento" nas minutas); PDF digital lido sem OCR | idem + PDF com texto |
| **E4** | Cliente PJ (cartão CNPJ) e representantes | idem |
| **E5** (opcional) | "Ler com IA" para foto ruim (Claude, por clique, com aviso de privacidade) e/ou campos novos | com a chave simulada, como nos extratos |

Estimativa: E1+E2+E3 são o núcleo útil (mesmo porte do escaneador); E4 e E5 só se o dono pedir.

## 7. Riscos e como tratar

- **Privacidade (LGPD e sigilo profissional).** RG/CPF/endereço são dados pessoais de terceiros. No aparelho: nada sai. Com IA externa: a **imagem do documento** vai para a Anthropic; só com decisão do dono, por clique, nunca automático, com aviso na tela. O texto lido guardado para busca já fica protegido pelas mesmas permissões do documento; o texto original **não** precisa ser guardado para esta função (a extração roda na hora).
- **Erro de leitura que passa despercebido** (um dígito de RG trocado vai para uma procuração): por isso a conferência obrigatória, o selo "provado" só onde há conta (CPF, CNPJ, CEP) e a prévia "Como sai na minuta" ao lado. RG não tem dígito verificador padrão: sempre "lido, confira".
- **Foto ruim** (reflexo, dedo, borrão): o escaneador já endireita e limpa; para RG/CNH vou usar o modo de leitura de texto esparso do Tesseract e uma segunda passada com filtro diferente quando não achar o CPF (mesma ideia do contracheque).
- **Não medi a taxa de acerto em documentos reais.** Não vou inventar número. Para calibrar, o dono faria o teste com **documentos dele ou de teste** (escanear e dizer, sem me mandar os dados, quais campos vieram errados); eu corrijo as regras em cima disso.
- **Nome e acento:** nome vem em MAIÚSCULAS nos documentos; o app converte para "Nome Próprio" (de, da, dos em minúscula) e o dono confere.

## 8. Decisões que preciso do dono

1. **Começo pelo núcleo (E1 a E3)?** Sugestão: sim, sem campos novos e sem IA externa.
2. **IA externa como plano B (E5)?** Sim/não e, se sim, só por clique. (O servidor já tem a rota e a chave é a mesma `ANTHROPIC_API_KEY`, se estiver ativa.)
3. **Campos novos** (nascimento, filiação, naturalidade, e-mail/telefone): quais modelos de petição vão usá-los?
4. **"Novo cliente escaneando o RG"**: quer essa porta também?
5. Documentos de **teste** para calibrar a leitura: pode ser dele mesmo ou de pessoa de confiança; prefere testar no celular e me contar o que errou?
