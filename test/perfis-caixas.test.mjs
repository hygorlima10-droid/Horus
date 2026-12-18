// Perfis personalizados e caixas de permissão (servidor): o proprietário cria perfis (ponto de partida + caixas), atribui a pessoas,
// ajusta caixas por pessoa; o servidor passa a obedecer às caixas. Familiar fica de fora. Banco semeado do grupo 'perfis'.
const B = process.env.BASE || 'http://127.0.0.1:8827';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004', sara: 'tok-sec-sara-0000000000000000000000008' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch { } return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), caio = quem('caio'), sara = quem('sara');
const ids = (r) => (r.j && r.j.docs ? r.j.docs.map((d) => d.id) : []);

// ---- catálogo e acesso
let r = await dono('GET', '/api/usuarios/perfis');
check(r.s === 200 && Array.isArray(r.j.perfis) && r.j.catalogo && r.j.catalogo.caixas.length >= 50, 'catálogo com várias caixas (' + (r.j && r.j.catalogo ? r.j.catalogo.caixas.length : '?') + ')');
const grupos = r.j.catalogo.grupos.map((g) => g[0]);
check(['abas', 'editar', 'dinheiro', 'alcance', 'ferramentas', 'avisos'].every((g) => grupos.includes(g)), 'grupos: abas, editar, dinheiro, alcance, ferramentas, avisos');
check(!r.j.catalogo.caixas.some((c) => /familiar/i.test(c.id)), 'nenhuma caixa do familiar no catálogo');
for (const q of [ana, caio, sara]) { r = await q('GET', '/api/usuarios/perfis'); check(r.s === 403, 'só o proprietário vê/gerencia perfis'); }

// ---- o que cada papel tem hoje (sem perfil) continua igual
r = await sara('GET', '/api/eu'); check(r.s === 200 && r.j.caps && r.j.caps['visitas.registrar'] === true && r.j.caps['publicacoes.ver'] === false && r.j.caps['recebimento.marcar'] === false, 'secretária sem perfil: caixas do papel (registra visita; sem publicações)');
r = await caio('GET', '/api/eu'); check(r.j.caps['minutas.ver'] === true && r.j.caps['escopo.escritorio'] === true && r.j.caps['peticoes.enviar'] === true, 'estagiário sem perfil: caixas do papel');
r = await ana('GET', '/api/eu'); check(r.j.caps['publicacoes.ver'] === true && r.j.caps['escopo.escritorio'] === false, 'advogado sem perfil: vê só o dele');
r = await dono('GET', '/api/eu'); check(Object.values(r.j.caps).every((v) => v === true), 'proprietário: tudo liberado');

// ---- criar perfil: advogado júnior (parte de advogado, sem dinheiro, sem excluir)
r = await dono('POST', '/api/usuarios/perfis', { nome: 'Advogado júnior', base: 'advogado', caps: { 'recebimento.marcar': false, 'cobrar': false, 'excluir': false, 'repasses.usar': false, 'clientes.editar': false } });
check(r.s === 200 && /^p[0-9a-f]{8}$/.test(r.j.id) && r.j.caps['excluir'] === false && r.j.caps['iniciais.ver'] === true, 'cria o perfil "Advogado júnior"');
const pJ = r.j.id;
r = await dono('POST', '/api/usuarios/perfis', { nome: 'advogado JÚNIOR', base: 'advogado', caps: {} }); check(r.s === 409, 'nome repetido recusado');
r = await dono('POST', '/api/usuarios/perfis', { nome: 'X', base: 'advogado' }); check(r.s === 400, 'nome curto recusado');
r = await dono('POST', '/api/usuarios/perfis', { nome: 'Familiar novo', base: 'familiar', caps: {} }); check(r.s === 400, 'perfil não parte do familiar');
r = await dono('POST', '/api/usuarios/perfis', { nome: 'Proprietário 2', base: 'proprietario', caps: {} }); check(r.s === 400, 'perfil não parte do proprietário');
// perfil gerente: parte de estagiário (vê o escritório todo) e ganha dinheiro e relatórios
r = await dono('POST', '/api/usuarios/perfis', { nome: 'Gerente', base: 'estagiario', caps: { 'recebimento.marcar': true, 'totais.ver': true, 'cobrar': true, 'publicacoes.ver': true, 'publicacoes.todas': true, 'iniciais.editar': true, 'excluir': true } });
check(r.s === 200, 'cria o perfil "Gerente"'); const pG = r.j.id;
r = await dono('PUT', '/api/usuarios/perfis/' + pG, { base: 'advogado' }); check(r.s === 400, 'o ponto de partida do perfil não muda');

// ---- atribuir o perfil a uma pessoa (Ana: advogada com OAB) e ver as caixas
r = await dono('GET', '/api/usuarios'); const u = (n) => r.j.usuarios.find((x) => x.nome.startsWith(n));
const idAna = u('Ana').id, idCaio = u('Caio').id, idSara = u('Sara').id;
r = await dono('PUT', '/api/usuarios/' + idAna, { perfilId: pJ });
check(r.s === 200 && r.j.perfilId === pJ && r.j.caps['excluir'] === false, 'Ana recebe o perfil Advogado júnior');
r = await ana('GET', '/api/eu'); check(r.j.perfilId === pJ && r.j.caps['excluir'] === false && r.j.caps['recebimento.marcar'] === false && r.j.caps['iniciais.ver'] === true, '/api/eu da Ana reflete o perfil');
// a Ana (júnior) não altera cadastro de cliente e não marca recebimento
await dono('PUT', '/api/db/clientes/pf-c1', { nome: 'TESTE-PF Cliente' });
await dono('PUT', '/api/db/processos/pf-p1', { numero: '0000001-11.2024.8.09.0001', partes: 'TESTE-PF x Réu', clienteIds: ['pf-c1'] });   // processo da Ana (OAB 11111/GO): liga o cliente a ela
r = await ana('GET', '/api/db/clientes'); check(r.s === 200 && ids(r).includes('pf-c1'), 'júnior ainda lê clientes');
r = await ana('PUT', '/api/db/clientes/pf-c1', { nome: 'TESTE-PF Cliente alterado' }); check(r.s === 403, 'júnior não edita clientes (caixa desligada)');
r = await ana('PUT', '/api/db/casos/c1', { cliente: 'Cliente Um', numeroProcesso: '0000001-11.2024.8.09.0001', advogados: [{ oab: '11111/GO', nome: 'Ana' }], obs: 'nota do júnior' }); check(r.s === 200, 'júnior ainda edita a inicial dele (OAB dela)');
r = await ana('DELETE', '/api/db/clientes/pf-c1'); check(r.s === 403, 'júnior não exclui (caixa desligada)');

// ---- exceção por pessoa: liga "Editar clientes" só para a Ana, sem mexer no perfil
r = await dono('PUT', '/api/usuarios/' + idAna, { caps: { ...(await dono('GET', '/api/usuarios/' + idAna)).j.caps, 'clientes.editar': true } });
check(r.s === 200 && r.j.caps['clientes.editar'] === true && r.j.caps['excluir'] === false, 'exceção liga só uma caixa');
r = await ana('PUT', '/api/db/clientes/pf-c1', { nome: 'TESTE-PF Cliente alterado' }); check(r.s === 200, 'com a caixa ligada a Ana edita clientes');
r = await dono('GET', '/api/usuarios/perfis'); check(r.j.perfis.find((p) => p.id === pJ).caps['clientes.editar'] === false, 'o perfil continua com a caixa desligada (exceção é só da pessoa)');

// ---- Notas fiscais (caixa notas.emitir): o advogado já vem com ela; desligada, o servidor recusa as notas e as rotas de emissão
r = await ana('GET', '/api/eu'); check(r.j.caps['notas.emitir'] === true, 'advogado vem com a caixa "Notas fiscais" ligada');
r = await dono('GET', '/api/usuarios/' + idAna); const capsAna = r.j.caps;
r = await dono('PUT', '/api/usuarios/' + idAna, { caps: { ...capsAna, 'notas.emitir': false } }); check(r.s === 200 && r.j.caps['notas.emitir'] === false, 'desliga as notas fiscais só para a Ana');
r = await ana('GET', '/api/db/notasFiscais'); check(r.s === 403, 'sem a caixa a Ana não abre as notas');
r = await ana('PUT', '/api/db/notasFiscais/r-sem', { rk: 'x', status: 'dispensada' }); check(r.s === 403, 'sem a caixa a Ana não grava nota');
r = await ana('POST', '/api/lote', { ops: [{ acao: 'gravar', colecao: 'notasFiscais', id: 'r-sem2', dados: { rk: 'x' } }] }); check(r.s === 403, 'sem a caixa a Ana não grava nota pelo lote');
r = await ana('GET', '/api/nfse/status'); check(r.s === 403, 'sem a caixa a Ana não usa as rotas de emissão');
r = await dono('PUT', '/api/usuarios/' + idAna, { caps: { ...capsAna, 'notas.emitir': true } }); check(r.s === 200 && r.j.caps['notas.emitir'] === true, 'liga de volta');
r = await ana('GET', '/api/nfse/status'); check(r.s === 200, 'com a caixa ligada a Ana volta a usar a emissão');

// ---- editar o perfil vale para quem o usa (sem exceção própria naquela caixa)
r = await dono('PUT', '/api/usuarios/perfis/' + pJ, { caps: { 'recebimento.marcar': true, 'cobrar': false, 'excluir': false, 'repasses.usar': false, 'clientes.editar': false } });
check(r.s === 200 && r.j.caps['recebimento.marcar'] === true && r.j.usuarios === 1, 'perfil editado (1 pessoa usa)');
r = await ana('GET', '/api/eu'); check(r.j.caps['recebimento.marcar'] === true && r.j.caps['clientes.editar'] === true, 'Ana recebeu a mudança do perfil e manteve a exceção');

// ---- estagiário com perfil Gerente: enxerga tudo e ganha o que o perfil liga
r = await dono('PUT', '/api/usuarios/' + idCaio, { perfilId: pG }); check(r.s === 200 && r.j.perfilId === pG, 'Caio recebe o perfil Gerente');
r = await caio('GET', '/api/eu'); check(r.j.caps['recebimento.marcar'] === true && r.j.caps['excluir'] === true && r.j.caps['totais.ver'] === true, 'Caio (Gerente): dinheiro e excluir liberados');
r = await caio('GET', '/api/djen/lista'); check(r.s === 200, 'Gerente com a caixa de publicações lê as publicações');
r = await dono('PUT', '/api/usuarios/' + idCaio, { perfilId: '' }); check(r.s === 200 && !r.j.perfilId, 'tirar o perfil devolve ao papel');
r = await caio('GET', '/api/eu'); check(r.j.caps['excluir'] === false && r.j.caps['recebimento.marcar'] === false, 'Caio volta às caixas de estagiário');

// ---- secretária com caixas extras: libera Publicações e remove Visitas.registrar
r = await dono('GET', '/api/usuarios/' + idSara); const cs = r.j.caps;
r = await sara('GET', '/api/djen/lista'); check(r.s === 403, 'secretária sem a caixa: publicações recusadas');
r = await dono('PUT', '/api/usuarios/' + idSara, { caps: { ...cs, 'publicacoes.ver': true } }); check(r.s === 200 && r.j.caps['publicacoes.ver'] === true, 'libera publicações para a secretária');
r = await sara('GET', '/api/djen/lista'); check(r.s === 200, 'agora a secretária lê as publicações');
r = await sara('GET', '/api/db/termosAcordo'); check(r.s === 200 && ids(r).length === 0, 'sem a caixa de acordos continua sem ver acordos');
r = await dono('PUT', '/api/usuarios/' + idSara, { caps: { ...cs, 'acordos.ver': true } }); check(r.s === 200, 'libera acordos');
await dono('PUT', '/api/db/termosAcordo/pf-t1', { cliente: 'TESTE-PF Cliente', parcelas: [] });
r = await sara('GET', '/api/db/termosAcordo'); check(ids(r).includes('pf-t1'), 'secretária com a caixa vê os acordos');
r = await sara('PUT', '/api/db/termosAcordo/pf-t1', { cliente: 'x' }); check(r.s === 403, 'ver não é editar: grava só com "Editar acordos"');
r = await dono('PUT', '/api/usuarios/' + idSara, { caps: { ...cs, 'visitas.registrar': false } }); check(r.s === 200, 'desliga o registro de visitas');
r = await sara('PUT', '/api/db/visitas/pf-v1', { nome: 'TESTE-PF visitante', data: '2026-01-01' }); check(r.s === 403, 'sem a caixa, a secretária não registra visita');
await dono('PUT', '/api/usuarios/' + idSara, { caps: cs });   // volta ao normal

// ---- apagar perfil: quem usava volta ao papel
r = await dono('DELETE', '/api/usuarios/perfis/' + pJ); check(r.s === 200, 'perfil excluído');
r = await ana('GET', '/api/eu'); check(!r.j.perfilId && r.j.caps['excluir'] === false && r.j.caps['recebimento.marcar'] === true, 'Ana volta ao padrão de advogado (sem o perfil)');
r = await dono('DELETE', '/api/usuarios/perfis/' + pG); check(r.s === 200, 'perfil Gerente excluído');
r = await dono('GET', '/api/usuarios/perfis'); check(r.j.perfis.length === 0, 'nenhum perfil sobrou');

// ---- convite com perfil; familiar não usa perfil
r = await dono('POST', '/api/usuarios/perfis', { nome: 'Secretária com agenda total', base: 'secretaria', caps: { 'agenda.todas': true } }); const pS = r.j.id;
r = await dono('POST', '/api/usuarios', { nome: 'TESTE Convidada', email: 'convidada@teste.local', perfilId: pS });
check(r.s === 200 && /\/convite\//.test(r.j.link), 'convite com perfil gera link');
r = await dono('GET', '/api/usuarios'); const cv = r.j.convites.find((c) => c.email === 'convidada@teste.local'); check(cv && cv.papel === 'secretaria', 'convite pendente mostra o papel do perfil');
if (cv) await dono('DELETE', '/api/usuarios/convites/' + cv.id);
r = await dono('POST', '/api/usuarios', { nome: 'TESTE Familiar', email: 'fam@teste.local', papel: 'familiar', modulos: ['construcao'], perfilId: pS }); check(r.s === 200 || r.s === 400, 'familiar com perfil: perfil é ignorado ou recusado (' + r.s + ')');
if (r.s === 200) { const rr = await dono('GET', '/api/usuarios'); const c2 = rr.j.convites.find((c) => c.email === 'fam@teste.local'); if (c2) { check(c2.papel === 'familiar' || c2.papel === 'secretaria', 'papel do convite (' + c2.papel + ')'); await dono('DELETE', '/api/usuarios/convites/' + c2.id); } }
r = await dono('PUT', '/api/usuarios/u1', { caps: {} }); check(r.s === 403, 'o proprietário não tem caixas editáveis');
await dono('DELETE', '/api/usuarios/perfis/' + pS);

// ---- coleção interna fechada
r = await dono('GET', '/api/db/_perfis'); check(r.s >= 400, '_perfis não é alcançável por /api/db');

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
