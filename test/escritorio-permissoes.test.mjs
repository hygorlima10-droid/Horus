// Dados do escritório e dos advogados (coleção `escritorio`, inclui a imagem da assinatura): o proprietário e os advogados leem; só o proprietário grava e apaga; o estagiário não vê.
// Banco semeado do grupo 'permissoes':  node test/rodar.mjs escritorio-permissoes
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), caio = quem('caio');
const adv = { tipo: 'advogado', nome: 'Teste Escritório', oab: { numero: '99999', uf: 'GO' }, sexo: 'F', assinatura: 'data:image/png;base64,AAAA' };
let r = await dono('PUT', '/api/db/escritorio/adv-99999-GO', adv); check(r.s === 200, 'o proprietário grava o perfil de um advogado');
r = await dono('PUT', '/api/db/escritorio/firma', { tipo: 'firma', nome: 'Escritório Teste' }); check(r.s === 200, 'o proprietário grava os dados do escritório');
r = await ana('GET', '/api/db/escritorio'); check(r.s === 200 && r.j.docs.some((d) => d.id === 'adv-99999-GO') && r.j.docs.some((d) => d.id === 'firma'), 'a advogada lê o escritório e os perfis (para gerar minutas)');
r = await caio('GET', '/api/db/escritorio'); check(r.s === 200 && r.j.docs.length === 0, 'o estagiário não vê nenhum (a assinatura não circula)');
r = await ana('PUT', '/api/db/escritorio/adv-99999-GO', { ...adv, nome: 'mudei' }); check(r.s === 403, 'a advogada não muda');
r = await caio('PUT', '/api/db/escritorio/novo', adv); check(r.s === 403, 'o estagiário não grava');
r = await ana('DELETE', '/api/db/escritorio/adv-99999-GO'); check(r.s === 403, 'a advogada não apaga');
r = await dono('GET', '/api/db/escritorio'); check(r.s === 200 && r.j.docs.find((d) => d.id === 'adv-99999-GO').data.nome === 'Teste Escritório', 'o perfil continua como estava');
await dono('DELETE', '/api/db/escritorio/adv-99999-GO'); r = await dono('DELETE', '/api/db/escritorio/firma'); check(r.s === 200 || r.s === 204, 'o proprietário apaga');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
