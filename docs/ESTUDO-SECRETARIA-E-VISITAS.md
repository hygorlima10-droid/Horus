# Estudo: perfil Secretária + controle de visitas + relatório semanal (esboço, 12/12/2026)
Pedido do dono: no ano que vem entra uma secretária. Ela terá o que a estagiária já tem, menos prazos e parte jurídica; cuida de agenda (agendar clientes), cobranças e entrada/saída de clientes. O Murilo quer registrar **todos que vão ao escritório** (nome, o que queria, quem procurou, telefone para retorno) e receber um **relatório semanal**. Sem aba nova: **sub-aba dentro de Atendimentos**. Esboços: `docs/esboco-secretaria-visitas.png` e `docs/esboco-secretaria-relatorio.png` (dados fictícios). **Nada foi alterado no app.**

## 1. Hoje (o que já existe e será reaproveitado)
- Papéis em `src/politica.js` (`PAPEIS`): proprietário, advogado, estagiário, familiar; convite em `src/usuarios.js`; rótulos em `cliente/index.fonte.html` (`US_PAPEL`, `usPadrao`, `SD_POR_PAPEL`); a tela esconde o que a estagiária não usa por CSS `.papel-estagiario` (cobrança, receber, finanças).
- A aba **Atendimentos** (`cliente/atendimentos.js`) hoje é só de proprietário/advogado (`atPode`) e só tem uma lista de reuniões gravadas, sem sub-abas. Transcrição é sigilosa: a secretária não deve ver.
- Relatórios para imprimir/salvar em PDF: padrão de `cliente/relatorios.js` (janela + "Imprimir"). Não há envio de e-mail no sistema; há aviso por push e a rotina diária/semanal do Worker (cron).

## 2. Proposta
**Papel `secretaria`** (novo, 5º papel; convite em Configurações › Usuários como os outros). Começa como a estagiária e **perde**: Publicações, Prazos/Calculadora, Delegadas e peças, Minutas, transcrições e gravações, Finanças/Análises/Extratos, Configurações, relatório do Murilo, lixeira. **Ganha**: cobrança de clientes (lembrar, anotar promessa, abrir WhatsApp) e a sub-aba Visitas. Agenda: cria/edita compromissos e agendamentos de clientes; audiências e prazos aparecem em **só leitura**. Permissões por pessoa (liga/desliga) como nas estagiárias. A regra continua no servidor ("negar por padrão"), a tela só esconde.

**Sub-abas de Atendimentos**: `Reuniões` (o que existe, só adv./proprietário) · `Visitas` · `Relatório`. A secretária abre direto em Visitas.

**Visita** (nova coleção `visitas`, na lixeira/backup/auditoria como as outras): nome (ou cliente já cadastrado, que traz o telefone), telefone/WhatsApp, quem veio ser (Cliente / Novo contato / Outros: entrega, fornecedor), o que queria (andamento, documentos, pagamento, nova causa, reunião marcada, outro + detalhe), quem procurou, hora de entrada (automática) e de saída (botão "Saiu"), "precisa de retorno" (até quando, com quem). Registrar leva 3 toques no mínimo.
- Retorno pedido vira item na **Central de atenção** de quem vai retornar e pode virar tarefa na Agenda (botão "Agendar retorno").
- "Novo contato" pode virar cliente com 1 toque (reaproveita o cadastro de cliente).

**Relatório semanal**: tela na sub-aba Relatório (semana atual/anterior), com totais, visitas por dia, por motivo, por pessoa procurada, tempo médio, **retornos ainda abertos** e a lista completa; botões Imprimir/PDF e "Copiar resumo" (para o WhatsApp). Aviso no app (push) toda segunda de manhã para quem o dono escolher (ex.: Murilo, proprietário). E-mail automático **não** entra agora (exigiria domínio/serviço de e-mail); fica como oferta.

**LGPD**: coletar o mínimo (nome, telefone, motivo); só a equipe vê; sugestão: guardar o detalhe por 12 meses e depois manter só a contagem. Aviso curto na folha de registro.

## 3. Etapas (quando o dono aprovar)
S0 papel `secretaria` (servidor + convite + tela Usuários + visões e testes de permissão) · S1 coleção `visitas` e sub-aba Visitas (registrar, "Saiu", lista do dia, busca, filtros) · S2 relatório semanal (+ imprimir/PDF, copiar, aviso de segunda) · S3 retorno → Central/Agenda · S4 Início da secretária (agenda do dia, cobranças, retornos). Testes: permissões por papel, registro/saída, relatório com dados fictícios, celular 390 px.

## 4. Decisões que dependem do dono
1. A secretária vê **processos** (só andamento, leitura) ou só cadastro de cliente + agenda + cobrança?
2. Cobrança: só **lembrar/anotar** ou também **marcar como recebido** (a estagiária hoje não recebe)?
3. Pode ver **documentos dos clientes** (aba Documentos)? Sugestão: só os administrativos (procuração/contrato), não as peças.
4. Campos da visita (seção 2) e lista de motivos: está bom? Falta algo (ex.: "veio com quem", "documento deixado")?
5. Relatório: toda segunda de manhã? Quem recebe o aviso? Prazo de guarda dos dados (12 meses)?
6. Murilo vai **entrar no app** (qual papel?) ou recebe só o relatório impresso/WhatsApp?

## 5. Decisões do dono (12/12) e o que foi feito
1. **Processos liberado**; ela não vê Publicações, Iniciais, Revisões, Próximos passos, Termos de acordo, Alvarás, Atualização nem as finanças pessoais; configuração e Central só do que cabe a ela.
2. **Cobrança:** só lembra e anota; marcar recebido é só do advogado e do proprietário.
3. Vê documentos do cliente, a lista completa de clientes e as minutas.
4. Campos da visita aprovados; botão "Registrar visita" **sem "+"**.
5. **Relatório do dia obrigatório** no fim do expediente (aviso na Central de atenção se não for enviado); relatório semanal opcional (a pedido de um advogado); dados guardados **6 meses**.
6. Murilo sem perfil por enquanto (só recebe); o relatório se chama só "Relatório de visitas".
Implementado em 12/12 (ver `docs/DECISOES.md`, "PERFIL SECRETÁRIA"). Fica a confirmar: leitura das Iniciais só para a cobrança, edição do cadastro do processo, e o "enviar" ser por Compartilhar/WhatsApp (o app não manda e-mail).
