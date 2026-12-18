// Perfil SECRETÁRIA (servidor): lê clientes, processos, agenda e minutas; lê as Iniciais só para cobrar (não grava); registra visitas; NÃO vê publicações,
// acordos, alvarás, próximos passos, atualização nem finanças; não marca recebimento; só a secretária grava visitas (proprietário e advogados leem).
// Banco semeado do grupo 'secretaria':  node test/rodar.mjs secretaria-permissoes
const B = process.env.BASE || 'http://127.0.0.1:8826';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004', sara: 'tok-sec-sara-0000000000000000000000008' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), caio = quem('caio'), sara = quem('sara');
const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const ids = (r) => (r.j && r.j.docs ? r.j.docs.map((d) => d.id) : []);

let r = await sara('GET', '/api/eu'); check(r.s === 200 && r.j.papel === 'secretaria' && r.j.permissoes.verAgendas === true && r.j.permissoes.verPublicacoes === false, 'a secretária entra com o papel próprio; vê as agendas por padrão, publicações não');

// ---- o que ela lê
await dono('PUT', '/api/db/clientes/sec-c1', { nome: 'TESTE-SEC Cliente', telefone: '(64) 99999-0000' });
await dono('PUT', '/api/db/processos/sec-p1', { numero: '0000099-99.2026.8.09.0001', partes: 'TESTE-SEC x Réu', clienteIds: ['sec-c1'] });
await dono('PUT', '/api/db/agenda/sec-a1', { titulo: 'TESTE-SEC compromisso', data: hoje, tipo: 'tarefa', compartilhada: false, resp: ['u:u1'] });
await dono('PUT', '/api/db/agenda/sec-a2', { titulo: 'TESTE-SEC audiência do processo', data: hoje, tipo: 'audiencia', processo: '0000099-99.2026.8.09.0001', resp: ['u:u1'] });
await dono('PUT', '/api/db/termosAcordo/sec-t1', { cliente: 'TESTE-SEC Cliente', parcelas: [] });
await dono('PUT', '/api/db/alvaras/sec-v1', { cliente: 'TESTE-SEC Cliente' });
await dono('PUT', '/api/db/proximosPassos/sec-n1', { processo: '00000999920268090001', texto: 'passo', status: 'a_conferir' });
await dono('PUT', '/api/db/calculos/sec-k1', { processo: '00000999920268090001', titulo: 'cálculo' });
for (const [col, id] of [['clientes', 'sec-c1'], ['processos', 'sec-p1'], ['agenda', 'sec-a1'], ['agenda', 'sec-a2'], ['casos', 'c1']]) { r = await sara('GET', '/api/db/' + col); check(r.s === 200 && ids(r).includes(id), 'lê ' + col + ' (' + id + ')'); }
r = await sara('GET', '/api/db/casos'); check(ids(r).includes('c1') && ids(r).includes('c2'), 'lê todas as Iniciais (precisa dos valores para cobrar)');
for (const col of ['termosAcordo', 'alvaras', 'proximosPassos', 'calculos', 'prazosPub']) { r = await sara('GET', '/api/db/' + col); check(r.s === 200 && ids(r).length === 0, 'não vê ' + col + ' (lista vazia)'); }
for (const col of ['despesas', 'receitasManuais', 'saldos', 'extratos', 'obraMov', 'configDono']) { r = await sara('GET', '/api/db/' + col); check(r.s === 403, 'finanças fechadas: ' + col + ' → 403'); }
r = await sara('GET', '/api/db/escritorio'); check(r.s === 200 && ids(r).length === 0, 'não lê os dados do escritório (a assinatura não circula)');
r = await sara('GET', '/api/djen/lista'); check(r.s === 403, 'publicações: recusadas');
r = await sara('GET', '/api/peticoes'); check(r.s === 403 || (r.s === 200 && Array.isArray(r.j.itens) && r.j.itens.length === 0), 'petições: nenhuma visível (' + r.s + ')');
r = await sara('POST', '/api/peticoes/enviar/nova-peca?processo=00000999920268090001&tipoPeca=agravo&nome=a.docx'); check(r.s === 403, 'não envia peça');

// ---- o que ela grava
r = await sara('PUT', '/api/db/clientes/sec-c1', { nome: 'TESTE-SEC Cliente', telefone: '(64) 99999-0000', notas: [{ id: 'n1', texto: 'ligou' }], promessas: [{ id: 'p1', data: hoje, obs: 'paga sexta' }] }); check(r.s === 200, 'anota e registra promessa na ficha do cliente');
r = await sara('PUT', '/api/db/clientes/sec-c9', { nome: 'TESTE-SEC Novo' }); check(r.s === 200, 'cadastra cliente');
r = await sara('PUT', '/api/db/agenda/sec-a3', { titulo: 'TESTE-SEC reunião com cliente', data: hoje, tipo: 'tarefa' }); check(r.s === 200, 'agenda uma reunião');
r = await sara('PUT', '/api/db/agenda/sec-a2', { titulo: 'mudei', data: hoje, tipo: 'audiencia', processo: '0000099-99.2026.8.09.0001', resp: ['u:u1'] }); check(r.s === 403, 'audiência do processo é só leitura (não altera o que é dos outros)');
r = await sara('PUT', '/api/db/processos/sec-p1', { numero: '0000099-99.2026.8.09.0001', partes: 'TESTE-SEC x Réu (editado)', clienteIds: ['sec-c1'] }); check(r.s === 200, 'edita o cadastro do processo');
r = await sara('PUT', '/api/db/casos/c1', { cliente: 'Cliente Um', numeroProcesso: '0000001-11.2024.8.09.0001', advogados: [{ oab: '11111/GO', nome: 'Ana' }], obs: 'x' }); check(r.s === 403, 'não grava nas Iniciais');
r = await sara('PUT', '/api/db/casos/novo-sec', { cliente: 'X', advogados: [] }); check(r.s === 403, 'não cria Inicial');
r = await sara('PUT', '/api/db/termosAcordo/sec-t1', { cliente: 'x' }); check(r.s === 403 || r.s === 404, 'não grava acordo');
r = await sara('PUT', '/api/db/processos/sec-p1', { numero: '0000099-99.2026.8.09.0001', partes: 'x', clienteIds: ['sec-c1'], pago: true, status: 'recebido' }); check(r.s === 403, 'não marca recebimento');
r = await sara('PUT', '/api/db/minutas/sec-m1', { cid: 'sec-c1', clienteNome: 'TESTE-SEC Cliente', modelo: 'procuracao', titulo: 'Procuração', f: {} }); check(r.s === 200, 'gera minuta');
r = await sara('GET', '/api/db/minutas'); check(ids(r).includes('sec-m1'), 'lê as minutas');
r = await caio('GET', '/api/db/minutas'); check(ids(r).includes('sec-m1'), '(a estagiária continua vendo as minutas de todos)');
r = await sara('DELETE', '/api/db/clientes/sec-c9'); check(r.s === 403, 'excluir cliente exige a permissão "excluir" (desligada por padrão)');
r = await sara('DELETE', '/api/db/minutas/sec-m1'); check(r.s === 200 || r.s === 204, 'apaga a própria minuta');

// ---- visitas e relatório
const vis = { data: hoje, entrada: '09:10', saida: '', nome: 'TESTE-SEC Visitante', telefone: '(64) 98888-1111', tipo: 'novo', motivo: 'causa', detalhe: 'trabalhista', procurou: 'Dra. Ana', retorno: true, retornoAte: hoje };
r = await sara('PUT', '/api/db/visitas/vis-1', vis); check(r.s === 200, 'registra uma visita');
r = await sara('GET', '/api/db/visitas'); check(ids(r).includes('vis-1') && r.j.docs.find((d) => d.id === 'vis-1').data.criadoPor === 'u7', 'a visita guarda quem registrou');
r = await sara('PUT', '/api/db/visitas/vis-1', { ...vis, saida: '09:50', criadoPor: 'u1' }); const lida = (await sara('GET', '/api/db/visitas')).j.docs.find((d) => d.id === 'vis-1').data; check(r.s === 200 && lida.saida === '09:50' && lida.criadoPor === 'u7', 'marca a saída; o autor não muda');
r = await ana('GET', '/api/db/visitas'); check(r.s === 200 && ids(r).includes('vis-1'), 'a advogada lê as visitas do escritório');
r = await dono('GET', '/api/db/visitas'); check(ids(r).includes('vis-1'), 'o proprietário lê');
r = await caio('GET', '/api/db/visitas'); check(r.s === 200 && ids(r).length === 0, 'a estagiária não vê as visitas');
r = await ana('PUT', '/api/db/visitas/vis-2', vis); check(r.s === 403, 'advogada não registra visita');
r = await sara('PUT', '/api/db/relatoriosVisitas/dia-' + hoje, { tipo: 'dia', data: hoje, total: 1, enviadoEm: new Date().toISOString(), enviadoPor: 'Sara' }); check(r.s === 200, 'registra o envio do relatório do dia');
r = await ana('GET', '/api/db/relatoriosVisitas'); check(ids(r).includes('dia-' + hoje), 'a advogada vê que o relatório foi enviado');
r = await sara('DELETE', '/api/db/relatoriosVisitas/dia-' + hoje); check(r.s === 403, 'o envio não é apagado (desfazer é só marcar de novo)');
r = await sara('DELETE', '/api/db/visitas/vis-1'); check(r.s === 200 || r.s === 204, 'apaga a visita que ela mesma registrou');

// ---- o que não é dela
r = await sara('GET', '/api/usuarios'); check(r.s === 403, 'a lista de usuários é do proprietário');
r = await sara('GET', '/api/lixeira'); check(r.s === 403, 'lixeira: não');
r = await sara('GET', '/api/auditoria'); check(r.s === 403, 'registro de ações: não');
r = await sara('GET', '/api/backups'); check(r.s === 403, 'backups: não');
r = await sara('GET', '/api/atendimentos'); check(r.s === 403, 'reuniões gravadas e transcrições: não');
r = await sara('GET', '/api/documentos?clienteId=sec-c1'); check(r.s === 200, 'documentos dos clientes: abre (' + r.s + ')');

// ---- limpeza
for (const [c, i] of [['clientes', 'sec-c1'], ['clientes', 'sec-c9'], ['processos', 'sec-p1'], ['agenda', 'sec-a1'], ['agenda', 'sec-a2'], ['agenda', 'sec-a3'], ['termosAcordo', 'sec-t1'], ['alvaras', 'sec-v1'], ['proximosPassos', 'sec-n1'], ['calculos', 'sec-k1'], ['relatoriosVisitas', 'dia-' + hoje]]) await dono('DELETE', '/api/db/' + c + '/' + i);
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
