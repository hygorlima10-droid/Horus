/* ============================================================
   CAPACIDADES (perfis personalizados): a lista de caixas de seleção que o proprietário marca em Configurações › Usuários.
   - Cada pessoa tem um papel-base (advogado, estagiário ou secretária): ele diz de onde a pessoa PARTE (as caixas já marcadas por padrão).
   - O proprietário pode criar perfis (nome + papel-base + caixas) e atribuir a um usuário; e ajustar as caixas de cada usuário (exceções).
   - Resultado final de cada caixa = padrão do papel-base, depois o que o perfil marca, depois o que o usuário tem de exceção.
   - Proprietário: tudo, sempre. Familiar: não usa isto (continua só com os módulos que o proprietário liberou).
   - `servidor: true` = o servidor recusa mesmo que alguém tente por fora da tela; `false` = só some da tela / dos avisos.
   Tudo aqui é dado puro (sem banco): o servidor (politica.js) e a tela (papel.js, via /api/eu) leem a mesma lista.
   ============================================================ */
export const BASES = ['advogado', 'estagiario', 'secretaria'];   // papéis dos quais um perfil pode partir
export const GRUPOS = [
  ['abas', 'Abas que a pessoa abre'],
  ['editar', 'O que ela pode criar e alterar'],
  ['dinheiro', 'Dinheiro e cobrança'],
  ['alcance', 'Alcance e controles'],
  ['ferramentas', 'Ferramentas'],
  ['avisos', 'Avisos na Central de atenção'],
];
/* padrao: letras dos papéis-base em que a caixa já vem marcada (A advogado, E estagiário, S secretária) */
const c = (id, grupo, rotulo, ajuda, padrao, servidor = true) => ({ id, grupo, rotulo, ajuda, padrao, servidor });
export const CAPACIDADES = [
  /* ---- abas (ver = abre a aba e lê os dados daquela área) ---- */
  c('iniciais.ver', 'abas', 'Iniciais', 'Abre a aba Iniciais e vê as ações do escritório.', 'AE'),
  c('acordos.ver', 'abas', 'Termos de acordo', 'Abre a aba e vê os acordos.', 'AE'),
  c('alvaras.ver', 'abas', 'Alvarás', 'Abre a aba e vê os alvarás.', 'AE'),
  c('clientes.ver', 'abas', 'Clientes', 'Abre a aba Clientes e vê a ficha, os documentos e as minutas deles.', 'AES'),
  c('processos.ver', 'abas', 'Processos', 'Abre a aba Processos, com os arquivos e o escâner.', 'AES'),
  c('agenda.ver', 'abas', 'Agenda', 'Abre a aba Agenda (prazos, audiências e tarefas).', 'AES'),
  c('minutas.ver', 'abas', 'Minutas', 'Abre a aba Minutas, gera procurações, contratos e declarações.', 'AES'),
  c('publicacoes.ver', 'abas', 'Publicações (Diário Oficial)', 'Abre a aba Publicações.', 'AE'),
  c('revisoes.ver', 'abas', 'Revisões e petições', 'Abre as abas Revisões e a revisão de petições.', 'AE'),
  c('passos.ver', 'abas', 'Próximos passos', 'Abre a aba Próximos passos.', 'AE'),
  c('atualizacao.ver', 'abas', 'Atualização de débitos', 'Abre a aba Atualização (cálculos com índices).', 'AE'),
  c('atendimentos.ver', 'abas', 'Atendimentos (reuniões gravadas)', 'Grava, transcreve e vê as próprias reuniões.', 'A'),
  c('visitas.ver', 'abas', 'Visitas ao escritório', 'Vê as visitas e os relatórios (quem registra é a secretária).', 'AS'),
  c('delegadas.ver', 'abas', 'Delegadas', 'Abre a aba de tarefas delegadas da equipe.', 'AES', false),
  c('conversas.ver', 'abas', 'Conversas', 'Abre as conversas de que participa.', 'AES'),
  c('arquivados.ver', 'abas', 'Arquivados', 'Abre a aba Arquivados.', 'AE', false),
  c('notas.emitir', 'abas', 'Notas fiscais (emitir NFS-e)', 'Abre a aba Notas fiscais e emite as notas da própria PJ da pessoa, com o certificado e os dados dela. Cada pessoa só vê as próprias notas.', 'A'),
  /* ---- editar ---- */
  c('clientes.editar', 'editar', 'Cadastrar e editar clientes', '', 'AES'),
  c('processos.editar', 'editar', 'Cadastrar e editar processos', '', 'AES'),
  c('iniciais.editar', 'editar', 'Cadastrar e editar Iniciais', '', 'AE'),
  c('acordos.editar', 'editar', 'Cadastrar e editar acordos', '', 'AE'),
  c('alvaras.editar', 'editar', 'Cadastrar e editar alvarás', '', 'AE'),
  c('agenda.editar', 'editar', 'Lançar e alterar tarefas, prazos e audiências', '', 'AES'),
  c('atualizacao.editar', 'editar', 'Salvar cálculos de atualização', '', 'AE'),
  c('passos.escrever', 'editar', 'Escrever próximos passos', 'Escreve e envia para o advogado conferir.', 'AE'),
  c('visitas.registrar', 'editar', 'Registrar visitas e enviar o relatório do dia', 'Só a pessoa que cuida da portaria.', 'S'),
  /* ---- dinheiro ---- */
  c('recebimento.marcar', 'dinheiro', 'Marcar honorário como recebido', 'Sem esta caixa, a pessoa só lembra e anota; quem recebe é o advogado.', 'A'),
  c('cobrar', 'dinheiro', 'Cobrar clientes (lembrar e anotar)', 'Também deixa a pessoa ler as Iniciais só para saber os valores devidos.', 'AS'),
  c('totais.ver', 'dinheiro', 'Ver totais e indicadores de honorários', '', 'A', false),
  c('repasses.usar', 'dinheiro', 'Repasses entre advogados', 'Precisa ter OAB cadastrada.', 'A'),
  /* ---- alcance e controles ---- */
  c('escopo.escritorio', 'alcance', 'Ver o escritório inteiro', 'Desmarcada: a pessoa só vê o que é dos processos dela (pela OAB) ou o que ela mesma cadastrou.', 'ES'),
  c('agenda.todas', 'alcance', 'Ver as agendas de todo o escritório', 'Desmarcada: só a própria, as compartilhadas e as dos processos dela.', 'ES'),
  c('publicacoes.todas', 'alcance', 'Ver as publicações de todo o escritório', 'Desmarcada: só as das OABs dela.', 'E'),
  c('excluir', 'alcance', 'Excluir registros', 'Os registros apagados ficam 30 dias na Lixeira.', ''),
  /* ---- ferramentas ---- */
  c('peticoes.enviar', 'ferramentas', 'Enviar petições para revisão', '', 'AE'),
  c('peticoes.revisar', 'ferramentas', 'Revisar petições dos outros', 'Confere, comenta e devolve a peça.', 'A'),
  c('passos.conferir', 'ferramentas', 'Conferir próximos passos', 'Aprova, pede ajuste ou levanta dúvida.', 'A'),
  c('conversas.decidir', 'ferramentas', 'Marcar decisão nas conversas', '', 'A'),
  c('documentos.enviar', 'ferramentas', 'Enviar arquivos e usar o escâner', 'Fotografar, escanear e anexar documentos nas fichas.', 'AES'),
  c('relatorios.imprimir', 'ferramentas', 'Gerar relatórios para imprimir', '', 'AES', false),
  /* ---- avisos (o que aparece na Central de atenção da pessoa) ---- */
  c('aviso.prazos', 'avisos', 'Prazos, audiências, tarefas e processos parados', '', 'AE', false),
  c('aviso.cobrancas', 'avisos', 'Cobranças e vencimentos de clientes', '', 'AS', false),
  c('aviso.fixas', 'avisos', 'Contas fixas do escritório', '', 'E', false),
  c('aviso.acordos', 'avisos', 'Acordos, alvarás e honorários de êxito', '', 'AE', false),
  c('aviso.publicacoes', 'avisos', 'Publicações novas', '', 'AE', false),
  c('aviso.pecas', 'avisos', 'Petições e revisões paradas', '', 'AE', false),
  c('aviso.passos', 'avisos', 'Próximos passos a conferir', '', 'AE', false),
  c('aviso.atendimentos', 'avisos', 'Reuniões gravadas sem cliente ou sem transcrição', '', 'A', false),
  c('aviso.documentos', 'avisos', 'Minutas sem cópia assinada', '', 'AES', false),
  c('aviso.conferencia', 'avisos', 'Contratos de honorários a conferir', '', 'AE', false),
  c('aviso.visitas', 'avisos', 'Relatório de visitas e retornos', '', 'S', false),
  c('aviso.contas', 'avisos', 'Contas e despesas da própria pessoa', '', 'A', false),
];
const POR_ID = new Map(CAPACIDADES.map((x) => [x.id, x]));
export const idsDeCapacidade = () => CAPACIDADES.map((x) => x.id);
export const ehCapacidade = (id) => POR_ID.has(id);
const LETRA = { advogado: 'A', estagiario: 'E', secretaria: 'S' };

/* o que cada papel-base já traz marcado */
export function padraoDoPapel(papel) {
  const l = LETRA[papel], o = {};
  for (const x of CAPACIDADES) o[x.id] = !!l && x.padrao.includes(l);
  return o;
}
/* só aceita caixas que existem e valores verdadeiro/falso (o resto é descartado) */
export function limparCaps(b) {
  const o = {};
  if (b && typeof b === 'object') for (const k of Object.keys(b)) if (POR_ID.has(k) && typeof b[k] === 'boolean') o[k] = b[k];
  return o;
}
/* resultado final: padrão do papel-base → perfil → exceções do usuário.
   Compatibilidade: as quatro permissões antigas (excluir, verTotais, verPublicacoes, verAgendas) valem como exceções, se o usuário não tiver caixa própria para elas. */
const ANTIGAS = { excluir: 'excluir', verTotais: 'totais.ver', verPublicacoes: 'publicacoes.todas', verAgendas: 'agenda.todas' };
export function capsEfetivas(papel, perfil, usuarioCaps, permissoesAntigas) {
  const caps = padraoDoPapel(papel);
  if (perfil && perfil.caps) Object.assign(caps, limparCaps(perfil.caps));
  const velhas = permissoesAntigas && typeof permissoesAntigas === 'object' ? permissoesAntigas : {};
  const proprias = limparCaps(usuarioCaps);
  for (const [antiga, id] of Object.entries(ANTIGAS)) if (typeof velhas[antiga] === 'boolean' && !(id in proprias)) caps[id] = velhas[antiga];
  Object.assign(caps, proprias);
  /* publicações: a antiga permissão "ver publicações" também abria a aba */
  if (typeof velhas.verPublicacoes === 'boolean' && !('publicacoes.ver' in proprias) && papel === 'estagiario') caps['publicacoes.ver'] = velhas.verPublicacoes;
  return caps;
}
