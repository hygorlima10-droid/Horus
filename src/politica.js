/* Política de acesso (Fase 5): o que cada papel pode ler e gravar. Tudo é decidido aqui, no servidor; a tela só esconde o que não serve.
   Papéis:
   - proprietario: tudo (o modo antigo, sem usuários, também é tratado como proprietário);
   - advogado:     só o que é dos processos em que está cadastrado (campo `advogados[].oab` do registro ∩ `oabs` do usuário);
   - estagiario:   enxerga o escritório inteiro (jurídico), lança e edita, mas não mexe em recebimento de honorários e só exclui com permissão.
   - secretaria:   atendimento e agenda: clientes, processos (cadastro e arquivos), minutas, agenda, cobrança (só lembrar e anotar) e as visitas ao escritório; lê as Iniciais só para cobrar; não vê publicações, acordos, alvarás, próximos passos, atualização nem finanças.
   O papel é só o PONTO DE PARTIDA: o que cada pessoa pode de fato são as caixas de src/capacidades.js (padrão do papel + perfil criado pelo proprietário + exceções da pessoa).
   Finanças pessoais, configurações, backup, restauração, lixeira e registro de ações são só do proprietário.
   Regra de ouro: o que não está liberado aqui é recusado (negar por padrão). */
import { chaveOab } from './advogados.js';
import { capsEfetivas, limparCaps } from './capacidades.js';

export const PAPEIS = ['proprietario', 'advogado', 'estagiario', 'secretaria', 'familiar'];
export const MODULOS_FAMILIAR = ['obra', 'financas'];   // o que o proprietário pode liberar a um familiar (nunca o jurídico)
export const PERMISSOES = ['excluir', 'verTotais', 'verPublicacoes', 'verAgendas'];   // excluir: apagar registros; verTotais: totais e indicadores de honorários; verPublicacoes / verAgendas: o estagiário vê as publicações e as agendas de todo o escritório
const PARTICIPACAO = new Set(['casos', 'termosAcordo', 'alvaras', 'processos']);   // registros que têm `advogados`
const COM_PROCESSO = new Set(['prazosPub']);                                         // registros ligados a um processo pelo número
const LIVRES = new Set(['pecasAprendidas', 'delegadas']);
/* coleção → área das caixas (`<área>.ver` abre e lê, `<área>.editar` grava) */
const AREA = { casos: 'iniciais', termosAcordo: 'acordos', alvaras: 'alvaras', clientes: 'clientes', processos: 'processos', agenda: 'agenda', prazosPub: 'agenda', calculos: 'atualizacao' };
const VISITAS = new Set(['visitas', 'relatoriosVisitas']);   // as visitas ao escritório e os relatórios enviados: a secretária registra; proprietário e advogados leem                                        // aprendizado de peças: do escritório todo
const CONFIG_LIVRE = new Set(['personalizacao', 'preferencias']);                    // documentos de config que cada pessoa pode ler e gravar
const CAMPOS_PAGTO = ['pago', 'status', 'dataRecebimento', 'recebidoEm', 'parciais'];
const STATUS_PAGO = /^(recebid[oa]s?|pag[oa]s?)$/i;

const digitos = (s) => String(s == null ? '' : s).replace(/\D/g, '');
export const normNome = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* usuário normalizado: papel válido, OABs em chave canônica ("60456/GO"), caixas (capacidades) já resolvidas e as permissões antigas derivadas delas.
   Caixas = padrão do papel-base + o que o perfil marca (`capsPerfil`, cópia gravada no usuário) + as exceções do próprio usuário (`caps`); o proprietário tem todas. */
export function normalizarUsuario(u) {
  u = u || {};
  const papel = PAPEIS.includes(u.papel) ? u.papel : 'estagiario';
  const oabs = [...new Set((Array.isArray(u.oabs) ? u.oabs : []).map((o) => (typeof o === 'string' ? chaveOab(o.split('/')[0], o.split('/')[1]) : o && chaveOab(o.numero, o.uf))).filter((k) => k && k.length > 3))];
  const perm = u.permissoes && typeof u.permissoes === 'object' ? u.permissoes : {};
  const dono = papel === 'proprietario', usaCaps = papel === 'advogado' || papel === 'estagiario' || papel === 'secretaria';
  /* as permissões antigas só entram como exceção quando são o que o proprietário marcou à mão (verdadeiro/falso); o padrão do papel vem das caixas */
  const caps = dono ? new Proxy({}, { get: () => true }) : (usaCaps ? capsEfetivas(papel, { caps: u.capsPerfil }, u.caps, perm) : {});
  const permissoes = {
    excluir: dono ? true : !!caps['excluir'],
    verTotais: dono ? true : !!caps['totais.ver'],
    verPublicacoes: dono ? true : !!(caps['publicacoes.ver'] && caps['publicacoes.todas']),
    verAgendas: dono ? true : !!caps['agenda.todas'],
  };
  const modulos = papel === 'familiar' ? [...new Set((Array.isArray(u.modulos) ? u.modulos : ['obra']).filter((m) => MODULOS_FAMILIAR.includes(m)))] : [];
  return { id: u.id, nome: u.nome || '', papel, oabs, permissoes, modulos, caps, perfilId: u.perfilId || '' };
}
/* a pessoa tem esta caixa marcada? (proprietário sempre; familiar nunca) */
export const tem = (u, cap) => !!(u && u.caps && u.caps[cap]);
export const ehDono = (auth) => !auth || !auth.usuario || auth.usuario.papel === 'proprietario';
const usu = (auth) => normalizarUsuario(auth && auth.usuario);
/* emissão de notas fiscais (NFS-e): o proprietário e o advogado com a caixa `notas.emitir`; cada um só mexe nas próprias notas (cofre `notasFiscais@<id>`) */
export const podeNotas = (auth) => ehDono(auth) || (auth.usuario.papel === 'advogado' && tem(usu(auth), 'notas.emitir'));
export const podeExcluir = (auth) => ehDono(auth) || usu(auth).permissoes.excluir === true;

const erro = (status, code, message) => new Response(JSON.stringify({ error: { code, message } }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
export const NEGADO = (msg) => erro(403, 'forbidden', msg || 'Você não tem permissão para isto.');

/* ---------- participação ---------- */
export const oabsDoRegistro = (d) => (d && Array.isArray(d.advogados) ? d.advogados.map((a) => a && a.oab && chaveOab(String(a.oab).split('/')[0], String(a.oab).split('/')[1])).filter(Boolean) : []);
export const participa = (auth, d) => { if (ehDono(auth)) return true; const meus = new Set(usu(auth).oabs); return oabsDoRegistro(d).some((k) => meus.has(k)); };   // só quem tem OAB cadastrada participa (advogado)
export const semAdvogado = (d) => oabsDoRegistro(d).length === 0;

/* o que o advogado pode ver das coleções que dependem do vínculo com processos:
   números de processo e nomes/ids de clientes dos registros em que ele participa */
export async function escopoDoAdvogado(env, auth, ignorar) {   // ignorar = [colecao, id]: calcula como se esse registro não existisse (para saber se ele é o único elo com o processo)
  const u = usu(auth), meus = new Set(u.oabs), esc = { processos: new Set(), clienteIds: new Set(), clienteNomes: new Set() };
  if (!meus.size) return esc;
  /* o processo é a unidade: se o advogado está em qualquer registro de um processo (Inicial, Acordo, Alvará ou o próprio cadastro do processo),
     ele passa a ver todos os registros daquele número, e os clientes deles */
  const todos = [];
  for (const col of PARTICIPACAO) {
    const { results } = await env.DB.prepare('SELECT id, dados FROM docs WHERE colecao = ?').bind(col).all();
    for (const r of results) {
      if (ignorar && ignorar[0] === col && ignorar[1] === r.id) continue;
      const d = JSON.parse(r.dados); todos.push(d);
      if (!oabsDoRegistro(d).some((k) => meus.has(k))) continue;
      const num = digitos(d.numero || d.numeroProcesso); if (num.length >= 15) esc.processos.add(num);
    }
  }
  for (const d of todos) {
    if (!oabsDoRegistro(d).some((k) => meus.has(k)) && !esc.processos.has(digitos(d.numero || d.numeroProcesso))) continue;
    if (Array.isArray(d.clienteIds)) for (const i of d.clienteIds) esc.clienteIds.add(String(i));
    if (d.cliente) esc.clienteNomes.add(normNome(d.cliente));
  }
  return esc;
}

/* ---------- leitura: o registro pode ser visto por esta pessoa? ---------- */
export function podeVer(colecao, d, auth, esc) {
  if (ehDono(auth)) return true;
  const u = usu(auth), todo = tem(u, 'escopo.escritorio');   // todo = vê o escritório inteiro (senão, só o que é dos processos dele ou que ele cadastrou)
  if (u.papel === 'familiar') return false;
  if (colecao === 'config') return false;                       // config só pelas rotas de documento liberado (ver checarDocConfig)
  if (colecao === 'escritorio') return u.papel === 'advogado';    // dados do escritório e dos advogados (inclui a imagem da assinatura): o proprietário e os advogados leem; só o proprietário muda
  if (VISITAS.has(colecao)) return tem(u, 'visitas.ver') || tem(u, 'visitas.registrar');
  const dono = (x) => !!x && (x.criadoPor === u.id || (!!esc && esc.processos.has(digitos(x.processo))));
  if (colecao === 'minutas') return tem(u, 'minutas.ver') && (todo || dono(d));   // minutas geradas: com o escritório inteiro a pessoa vê todas; senão, as que gerou ou as dos processos dela
  if (colecao === 'proximosPassos') return (tem(u, 'passos.ver') || tem(u, 'passos.escrever') || tem(u, 'passos.conferir')) && (todo || dono(d));   // próximos passos
  if (colecao === 'conversas') return !!d && tem(u, 'conversas.ver') && ((Array.isArray(d.participantes) && d.participantes.some((p) => p && p.id === u.id)) || (!!esc && esc.processos.has(digitos(d.processo))));   // conversa: quem participa e o advogado do processo; o proprietário vê todas
  if (colecao === 'diasSemExpediente') return true;                // o calendário do escritório (feriado municipal, ponto facultativo…): todos leem, só o proprietário muda
  if (colecao === 'repasses') return tem(u, 'repasses.usar') && envolvidoNoRepasse(d, u);   // quem paga ou quem recebe (o proprietário vê todos)
  if (colecao === 'recebimentos') return tem(u, 'recebimento.marcar') && recebimentoVisivel(d, u, esc);   // o recebimento é de quem recebeu; o marcador "pagador recebeu do cliente" é de todos do processo
  if (LIVRES.has(colecao)) return true;
  const area = AREA[colecao];
  if (!area) return false;
  if (!tem(u, area + '.ver') && !(colecao === 'casos' && tem(u, 'cobrar'))) return false;   // as Iniciais também abrem (só para ler) a quem cobra clientes
  if (colecao === 'agenda') return tem(u, 'agenda.todas') || agendaVisivel(d, u, esc) || (todo && !!(d && d.processo));
  if (todo) return true;
  if (PARTICIPACAO.has(colecao)) return participa(auth, d) || (!!esc && esc.processos.has(digitos(d && (d.numero || d.numeroProcesso))));   // ou o processo dele (mesmo número) tem outro registro com ele
  if (COM_PROCESSO.has(colecao)) return !!esc && esc.processos.has(digitos(d && (d.processo || d.numero)));
  if (colecao === 'calculos') return !!d && (d.criadoPor === u.id || (!!esc && esc.processos.has(digitos(d.processo))));   // cálculo de atualização: de quem o criou ou do processo dele
  if (colecao === 'clientes') return !!d && (d.criadoPor === u.id || (!!esc && (esc.clienteIds.has(String(d.id || '')) || esc.clienteNomes.has(normNome(d.nome)))));
  return false;
}
/* agenda: a própria, as compartilhadas e as de processos em que participa (prazos e audiências do processo são sempre do escritório) */
/* ---------- recebimentos por pessoa (coleção `recebimentos`) — pagamento separado ----------
   Processo cujo pagador (ex.: Murilo) paga cada advogado a parte dele, direto. Dois tipos de documento:
   - tipo "parte": o livro-caixa de UMA pessoa naquela parcela ({ oab, pago, dataRecebimento, parciais }): só ela (e o proprietário) lê e grava;
   - tipo "cliente": o marcador "o pagador já recebeu do cliente nesta parcela": todo advogado do processo lê e grava (o proprietário também).
   Estagiário não registra nem lê recebimentos. A rota confere no banco que a pessoa participa do registro (casos/acordos/alvarás). */
const COL_DOC = { caso: 'casos', acordo: 'termosAcordo', alvara: 'alvaras' };
export const recebimentoVisivel = (d, u, esc) => {
  if (!d) return false;
  if (d.tipo === 'parte') return u.oabs.includes(d.oab);
  if (d.tipo !== 'cliente') return false;
  return (Array.isArray(d.advs) && d.advs.some((k) => u.oabs.includes(k))) || (!!esc && !!d.processo && esc.processos.has(digitos(d.processo)));
};
async function checarRecebimento(env, antes, depois, u, esc) {
  if (!tem(u, 'recebimento.marcar')) return NEGADO('Só quem tem a permissão de marcar recebimento (advogado e proprietário) registra recebimentos de honorários.');
  const ref = depois || antes;
  if (!ref || typeof ref !== 'object' || !['parte', 'cliente'].includes(ref.tipo) || typeof ref.chave !== 'string' || !ref.chave || !COL_DOC[ref.docTipo] || typeof ref.docId !== 'string') return NEGADO('Recebimento inválido.');
  if (ref.tipo === 'parte' && (typeof ref.oab !== 'string' || !ref.oab)) return NEGADO('Recebimento inválido.');
  if (antes && depois) for (const k of ['tipo', 'chave', 'oab', 'docTipo', 'docId']) if (antes[k] !== depois[k]) return NEGADO('A pessoa e a parcela de um recebimento não mudam.');
  if (ref.tipo === 'parte' && !u.oabs.includes(ref.oab)) return erro(404, 'not_found', 'Registro não encontrado.');   // cada um mexe só no recebimento dele
  const reg = await env.DB.prepare('SELECT dados FROM docs WHERE colecao = ? AND id = ?').bind(COL_DOC[ref.docTipo], ref.docId).first();
  let doc = null; try { doc = reg ? JSON.parse(reg.dados) : null; } catch (e) { doc = null; }
  const daPessoa = !!doc && (oabsDoRegistro(doc).some((k) => u.oabs.includes(k)) || (!!esc && esc.processos.has(digitos(doc.numero || doc.numeroProcesso))));
  if (!daPessoa) return erro(404, 'not_found', 'Registro não encontrado.');
  return null;
}

/* ---------- repasses entre advogados (coleção `repasses`) ---------- */
export const envolvidoNoRepasse = (d, u) => { const ks = new Set(u.oabs); return !!d && ((d.de && ks.has(d.de.oab)) || (d.para && ks.has(d.para.oab))); };
const STATUS_REPASSE = ['pendente', 'feito', 'confirmado', 'cancelado'];
/* quem pode mudar o quê: quem paga marca "feito"; quem recebe confirma (ou devolve para "pendente"); qualquer envolvido ou o autor cancela */
function checarRepasse(antes, depois, u) {
  if (!depois || typeof depois !== 'object' || !depois.de || !depois.para || !(Number(depois.valor) > 0) || !STATUS_REPASSE.includes(depois.status)) return NEGADO('Repasse inválido.');
  if (!antes) return tem(u, 'repasses.usar') ? null : NEGADO();   // criar: quem marca o recebimento (advogado)
  const pagador = new Set(u.oabs).has(antes.de && antes.de.oab), recebedor = new Set(u.oabs).has(antes.para && antes.para.oab), autor = antes.criadoPorId === u.id;
  if (!pagador && !recebedor && !autor) return erro(404, 'not_found', 'Registro não encontrado.');
  for (const k of ['valor', 'de', 'para', 'chave', 'docTipo', 'docId']) if (JSON.stringify(antes[k]) !== JSON.stringify(depois[k])) return NEGADO('O valor e as partes do repasse não mudam: cancele e refaça.');
  const a = antes.status, b = depois.status;
  if (a === b) return null;
  if (b === 'cancelado') return a === 'confirmado' ? NEGADO('Repasse já confirmado.') : null;
  if (a === 'pendente' && b === 'feito') return pagador ? null : NEGADO('Quem paga marca "já repassei".');
  if ((a === 'feito' || a === 'pendente') && b === 'confirmado') return recebedor ? null : NEGADO('Quem recebe confirma.');
  if (a === 'feito' && b === 'pendente') return recebedor ? null : NEGADO('Quem recebe devolve o aviso.');
  return NEGADO('Mudança de situação não permitida.');
}

/* responsável: `resp` guarda chaves de pessoas — a OAB do advogado ("60456/GO") ou "u:<id>" (estagiário e quem não tem OAB) */
export const ehResponsavel = (d, u) => Array.isArray(d && d.resp) && d.resp.some((k) => u.oabs.includes(k) || k === 'u:' + u.id);
function agendaVisivel(d, u, esc) {
  d = d || {};
  if (d.criadoPor && d.criadoPor === u.id) return true;
  if (d.compartilhada === true) return true;
  if (ehResponsavel(d, u)) return true;   // quem é responsável vê o item (prazo, audiência ou tarefa)
  return !!esc && !!d.processo && esc.processos.has(digitos(d.processo));
}

/* ---------- decisão por rota e coleção ---------- */
const COL_JURIDICAS = new Set(['visitas', 'relatoriosVisitas', 'repasses', 'recebimentos', 'casos', 'termosAcordo', 'alvaras', 'clientes', 'processos', 'agenda', 'pecasAprendidas', 'calculos', 'delegadas', 'prazosPub', 'diasSemExpediente', 'escritorio', 'minutas', 'proximosPassos', 'conversas']);
/* coleção inteira: o papel pode abri-la? (a filtragem registro a registro vem depois) */
export function checarAcessoColecao(colecao, auth) {
  if (ehDono(auth)) return null;
  if (colecao === 'config') return null;   // cada documento é conferido em checarDocConfig
  return COL_JURIDICAS.has(colecao) ? null : NEGADO('Só o proprietário pode abrir isto.');
}
/* documento de config: só os liberados para todos */
export const checarDocConfig = (id, auth) => (ehDono(auth) || (id && CONFIG_LIVRE.has(id)) ? null : NEGADO('Só o proprietário pode abrir isto.'));

/* ---------- pagamento: só quem pode marcar recebimento mexe nestes campos ---------- */
function nosDePagamento(d) {
  const nos = [];
  const ver = (n, caminho) => { if (n && typeof n === 'object') { const f = {}; for (const c of CAMPOS_PAGTO) { const v = n[c]; if (c === 'status' && !STATUS_PAGO.test(String(v || ''))) continue;   /* o `status` da Inicial (pendente, protocolado…) não é pagamento: só conta quando diz que recebeu */
        if (v !== undefined && v !== null && v !== false && v !== '' && !(Array.isArray(v) && !v.length)) f[c] = v; } if (Object.keys(f).length) nos.push(caminho + JSON.stringify(f)); } };
  const varre = (o, base) => { ver(o, base); if (o && o.avista) ver(o.avista, base + '.avista'); if (o && Array.isArray(o.parcelas)) o.parcelas.forEach((p, i) => ver(p, base + '.parcelas' + i)); };
  varre(d || {}, 'raiz'); if (d && d.exito) varre(d.exito, 'raiz.exito');
  return nos.join('\n');
}
/* o estagiário não pode criar nem desmarcar recebimento: o que há de pagamento no registro tem de continuar igual */
export const mexeEmPagamento = (antes, depois) => nosDePagamento(antes) !== nosDePagamento(depois);

/* ---------- leitura de listas: só o que a pessoa pode ver ---------- */
/* linhas { id, dados (texto), atualizado } da coleção já filtradas para quem pede; o proprietário recebe tudo */
export async function linhasVisiveis(env, colecao, auth) {
  const { results } = await env.DB.prepare('SELECT id, dados, atualizado FROM docs WHERE colecao = ? ORDER BY id').bind(colecao).all();
  if (ehDono(auth) || String(colecao).includes('@')) return results;   // o cofre pessoal já vem só da própria pessoa
  if (colecao === 'config') return results.filter((r) => CONFIG_LIVRE.has(r.id));
  const u = usu(auth), esc = u.papel === 'advogado' ? await escopoDoAdvogado(env, auth) : null;
  return results.filter((r) => { const d = JSON.parse(r.dados); if (colecao === 'clientes') d.id = r.id; return podeVer(colecao, d, auth, esc); });
}

/* ---------- gravação e exclusão ---------- */
/* Confere (e ajusta) a gravação de um registro. `antes` = registro atual (ou null se é novo), `depois` = o que se quer gravar.
   Devolve uma resposta de recusa, ou null se pode (e então `depois` já vem com os carimbos do servidor). */
/* carimbo de autor (agenda e clientes): quem criou, inclusive o proprietário; o autor não muda depois */
export function carimbarAutor(colecao, antes, depois, auth) {
  if (!auth || !auth.usuario || (colecao !== 'agenda' && colecao !== 'clientes' && colecao !== 'calculos' && colecao !== 'minutas' && colecao !== 'proximosPassos')) return;
  if (!antes) { if (!(ehDono(auth) && depois.criadoPor)) depois.criadoPor = auth.usuario.id; }   // o proprietário pode informar o autor (importações); os demais, nunca
  else if (antes.criadoPor) depois.criadoPor = antes.criadoPor;
}
/* agenda: quem pode alterar um item que já existe (vale para advogado e estagiário). Pode: quem criou; quem é responsável; quem participa do processo do item
   (o estagiário vê todos os processos); e, numa tarefa COMPARTILHADA, qualquer pessoa que a vê pode concluir ou reabrir (só os campos de conclusão mudam). */
const CAMPOS_CONCLUSAO = ['concluido', 'cancelado', 'situacao', 'concluidoEm', 'concluidoPor', 'protocoladoEm', 'protocoloObs', 'prontaEm', 'prontaPor'];
const estavel = (v) => (Array.isArray(v) ? '[' + v.map(estavel).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + estavel(v[k])).join(',') + '}' : JSON.stringify(v === undefined ? null : v));
const semConclusao = (d) => { const o = { ...(d || {}) }; for (const k of CAMPOS_CONCLUSAO) delete o[k]; delete o.criadoPor; delete o.id; return estavel(o); };
const agendaDaPessoa = (antes, u, esc) => antes.criadoPor === u.id || ehResponsavel(antes, u) || (!!antes.processo && (u.papel === 'estagiario' || (!!esc && esc.processos.has(digitos(antes.processo)))));
const agendaAlteravel = (antes, depois, u, esc) => agendaDaPessoa(antes, u, esc) || (antes.compartilhada === true && !!depois && semConclusao(antes) === semConclusao(depois));
/* próximos passos: a estagiária (ou advogado) escreve e envia "a conferir"; só advogado do processo ou o proprietário confere (de acordo / ajustar / dúvida).
   A estagiária só reenvia (volta a "a conferir") ou marca "feito" um passo já aprovado; os carimbos da conferência são do servidor. */
export const STATUS_PASSO = ['a_conferir', 'de_acordo', 'ajustar', 'duvida', 'feito'];
function checarPasso(antes, depois, u) {
  if (!STATUS_PASSO.includes(depois.status)) return erro(400, 'invalid', 'Situação do passo inválida.');
  if (!String(depois.titulo || '').trim()) return erro(400, 'invalid', 'Escreva o que fazer.');
  if (!String(depois.processo || '').trim()) return erro(400, 'invalid', 'Escolha o processo.');
  depois.criadoPor = antes && antes.criadoPor ? antes.criadoPor : u.id;   // o autor não muda
  const de = antes ? antes.status : null, muda = depois.status !== de;
  const texto = (d) => estavel({ p: d.processo, t: d.titulo, z: d.prazo || '' });
  if (antes && (de === 'de_acordo' || de === 'feito') && !tem(u, 'passos.conferir') && texto(depois) !== texto(antes)) return NEGADO('O passo já foi aprovado: o texto não muda.');
  if (!tem(u, 'passos.conferir')) {
    if (!antes) { if (depois.status !== 'a_conferir') return NEGADO('Só advogado ou o proprietário confere o passo.'); }
    else if (muda && !(depois.status === 'a_conferir' && (de === 'ajustar' || de === 'duvida')) && !(depois.status === 'feito' && de === 'de_acordo')) return NEGADO('Só advogado ou o proprietário confere o passo.');
    for (const c of ['conferidoPor', 'conferidoEm', 'conferidoNome', 'nota']) { if (antes && antes[c] !== undefined) depois[c] = antes[c]; else delete depois[c]; }
    return null;
  }
  if (muda && ['de_acordo', 'ajustar', 'duvida'].includes(depois.status)) { depois.conferidoPor = u.id; depois.conferidoEm = new Date().toISOString(); }   // carimbo de quem conferiu
  else if (antes) { for (const c of ['conferidoPor', 'conferidoEm']) { if (antes[c] !== undefined) depois[c] = antes[c]; } }
  return null;
}
export async function autorizarGravacao(env, colecao, id, antes, depois, auth, esc) {
  if (ehDono(auth)) { carimbarAutor(colecao, antes, depois, auth); return null; }
  if (String(colecao).includes('@')) return null;   // cofre financeiro pessoal: a rota já o entrega só ao dono dele
  const u = usu(auth);
  if (colecao === 'config') return checarDocConfig(id, auth);
  if (colecao === 'diasSemExpediente') return NEGADO('Só o proprietário cadastra dias sem expediente.');
  if (colecao === 'escritorio') return NEGADO('Só o proprietário muda os dados do escritório e dos advogados.');
  if (colecao === 'conversas') return NEGADO('As mensagens da conversa são enviadas pelo quadro de conversa.');
  if (colecao === 'minutas' && !tem(u, 'minutas.ver')) return NEGADO('Você não tem a permissão de gerar minutas.');
  if (VISITAS.has(colecao)) { if (!tem(u, 'visitas.registrar')) return NEGADO('Só quem registra as visitas (a secretária) grava aqui.'); if (!antes) depois.criadoPor = u.id; else if (antes.criadoPor) depois.criadoPor = antes.criadoPor; return null; }
  if (colecao === 'repasses') { const r = checarRepasse(antes, depois, u); if (r) return r; if (!antes) depois.criadoPorId = u.id; return null; }
  esc = esc || (u.papel === 'advogado' ? await escopoDoAdvogado(env, auth) : null);
  if (colecao === 'recebimentos') return checarRecebimento(env, antes, depois, u, esc);
  if (colecao === 'proximosPassos' && !tem(u, 'passos.escrever') && !tem(u, 'passos.conferir')) return NEGADO('Você não tem a permissão de escrever próximos passos.');
  if (antes) { const ant = { ...antes, id: antes.id || id }; if (!podeVer(colecao, ant, auth, esc)) return erro(404, 'not_found', 'Registro não encontrado.'); }
  if (LIVRES.has(colecao)) return null;
  if (colecao === 'proximosPassos') return checarPasso(antes, depois, u);
  if (colecao === 'agenda' && antes && !agendaAlteravel(antes, depois, u, esc)) return NEGADO('Só quem criou, quem é responsável ou quem está no processo pode alterar esta tarefa.');
  if (!antes && (colecao === 'agenda' || colecao === 'clientes' || colecao === 'calculos' || colecao === 'minutas' || colecao === 'proximosPassos')) depois.criadoPor = u.id;
  if (antes && antes.criadoPor && (colecao === 'agenda' || colecao === 'clientes' || colecao === 'calculos' || colecao === 'minutas' || colecao === 'proximosPassos')) depois.criadoPor = antes.criadoPor;   // o autor não muda
  if (colecao === 'minutas') return null;   // a caixa de gerar minutas já foi conferida acima
  const area = AREA[colecao];
  if (!area) return NEGADO();
  if (!tem(u, area + '.editar')) return NEGADO('Você não tem a permissão de alterar este tipo de registro.');
  if (PARTICIPACAO.has(colecao) && !tem(u, 'recebimento.marcar') && mexeEmPagamento(antes || {}, depois)) return NEGADO('Você não tem a permissão de marcar recebimento de honorários.');
  if (PARTICIPACAO.has(colecao) && !tem(u, 'escopo.escritorio')) {   // sem o escritório inteiro: a pessoa lança só nos processos dela (pela OAB)
    if (!u.oabs.length) return NEGADO('Cadastre a sua OAB antes de lançar registros.');
    const doProcesso = (reg) => !!esc && esc.processos.has(digitos(reg.numero || reg.numeroProcesso));   // o registro herda os advogados do processo (mesmo número)
    if (!antes) { if (!oabsDoRegistro(depois).length && !doProcesso(depois)) return erro(400, 'invalid', 'Escolha os advogados responsáveis.'); }   // quem cadastra escolhe os responsáveis (o app sugere); o advogado não é incluído sozinho
    else if (!participa(auth, depois)) { const sem = await escopoDoAdvogado(env, auth, [colecao, id]); if (!sem.processos.has(digitos(depois.numero || depois.numeroProcesso))) return NEGADO('Você não pode se retirar deste registro.'); }   // sair só vale se outro registro do mesmo processo mantém o vínculo
  }
  return null;
}
export async function autorizarExclusao(env, colecao, id, antes, auth, esc) {
  if (ehDono(auth) || String(colecao).includes('@')) return null;   // no cofre pessoal cada um apaga o que é seu
  const u = usu(auth);
  if (colecao === 'config' || colecao === 'repasses' || colecao === 'diasSemExpediente' || colecao === 'escritorio' || colecao === 'conversas' || colecao === 'relatoriosVisitas') return NEGADO();
  esc = esc || (u.papel === 'advogado' ? await escopoDoAdvogado(env, auth) : null);
  if (colecao === 'recebimentos') return checarRecebimento(env, antes, null, u, esc);   // desfazer o próprio recebimento (ou o marcador do processo)
  if (antes && !podeVer(colecao, { ...antes, id: antes.id || id }, auth, esc)) return erro(404, 'not_found', 'Registro não encontrado.');
  if (colecao === 'delegadas') return null;   // a tabela de tarefas delegadas é de toda a equipe (a Lixeira guarda 30 dias)
  if (colecao === 'proximosPassos') return (tem(u, 'passos.escrever') || tem(u, 'passos.conferir')) && antes && antes.criadoPor === u.id && antes.status !== 'de_acordo' && antes.status !== 'feito' ? null : NEGADO('Só quem escreveu o passo (e ainda não foi aprovado) ou o proprietário o apaga.');
  if (colecao === 'visitas') return tem(u, 'visitas.registrar') && antes && antes.criadoPor === u.id ? null : NEGADO('Só quem registrou a visita (ou o proprietário) a apaga.');
  if (colecao === 'minutas') return tem(u, 'minutas.ver') && antes && antes.criadoPor === u.id ? null : NEGADO('Só quem gerou a minuta (ou o proprietário) a apaga.');   // advogado e estagiário apagam as próprias minutas sem depender da permissão de excluir
  if (!podeExcluir(auth)) return NEGADO('Você não tem permissão para excluir registros.');
  if (colecao === 'agenda' && antes && !agendaDaPessoa(antes, u, esc)) return NEGADO('Só quem criou, quem é responsável ou quem está no processo pode excluir esta tarefa.');
  return null;
}

/* publicações (Diário Oficial): estagiário (com a permissão) e advogado só leem e marcam como lida/sem prazo; buscar, importar, OABs e
   completar advogados são do proprietário. O filtro por OAB está em djen.js (cada pessoa vê as publicações das próprias OABs). */
export function checarRotaDjen(partes, metodo, auth) {
  if (ehDono(auth)) return null;
  const u = usu(auth), a = partes[1], leitura = metodo === 'GET' && ['estado', 'lista', 'processo', 'texto'].includes(a), marcar = metodo === 'POST' && a === 'marcar';
  if (tem(u, 'publicacoes.ver') && (leitura || marcar)) return null;
  return NEGADO('Você não tem acesso às publicações.');
}
