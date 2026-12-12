// Entrar com o Google: só quem já tem acesso cadastrado. O Google é simulado por um servidor de mentira (porta 8897). Dados fictícios.
// Rode:  node test/rodar.mjs login-google
import http from 'node:http';
const B = process.env.BASE || 'http://127.0.0.1:8814', CHAVE = process.env.SENHA || 'senha-de-teste-123', CLIENTE = 'cliente-teste.apps.googleusercontent.com';
const DONO = 'dono@exemplo.com.br', OUTRA = 'estagiaria@exemplo.com.br', S1 = 'minha-senha-forte-1';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const enviar = (rota, corpo, { ip = '1.1.1.1', cookie } = {}) => fetch(B + rota, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': ip, 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36', ...(cookie ? { cookie } : {}) }, body: Object.entries(corpo).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&') });
const ck = (r) => (r.headers.get('set-cookie') || '').split(';')[0];
const api = (rota, cookie, opc = {}) => fetch(B + rota, { redirect: 'manual', ...opc, headers: { cookie, ...(opc.headers || {}) } });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (c) => b64({ alg: 'RS256' }) + '.' + b64(c) + '.assinatura';
// Google de mentira: troca o "code" pelas informações que o teste combinou para ele
const codigos = new Map();
http.createServer((req, res) => { let corpo = ''; req.on('data', (d) => { corpo += d; }); req.on('end', () => { const f = new URLSearchParams(corpo), c = codigos.get(f.get('code')); if (!c || f.get('client_secret') !== 'segredo-teste' || f.get('client_id') !== CLIENTE || !f.get('code_verifier')) { res.writeHead(400, { 'content-type': 'application/json' }); res.end('{"error":"invalid_grant"}'); return; } res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id_token: idToken(c(f)) })); }); }).listen(8897);

// preparo: o dono e uma estagiária, ambos com acesso por e-mail e senha
let r = await enviar('/login', { senha: CHAVE }, { ip: '9.9.9.2' }); const legado = ck(r);
r = await enviar('/criar-acesso', { nome: 'Dono Teste', email: DONO, senha: S1, senha2: S1 }, { cookie: legado }); const cDono = ck(r);
r = await api('/api/usuarios', cDono, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: 'Estagiária Teste', email: OUTRA, papel: 'estagiario' }) }); const conv = await r.json();
r = await enviar(new URL(conv.link).pathname, { senha: S1, senha2: S1 });
check(r.status === 303 && !!ck(r), 'preparo: dono e estagiária cadastrados');

// a tela: botões do Google e do e-mail, formulário de e-mail guardado até tocar
r = await fetch(B + '/login'); let t = await r.text();
check(r.status === 200 && t.includes('Continuar com o Google') && t.includes('href="/auth/google"') && t.includes('Continuar com e-mail') && /id="mail"[^>]*hidden/.test(t), 'a tela mostra "Continuar com o Google" e "Continuar com e-mail" (formulário de e-mail guardado)');
r = await enviar('/login', { email: DONO, senha: 'errada' }); t = await r.text();
check(r.status === 401 && t.includes('incorretos') && !/id="mail"[^>]*hidden/.test(t), 'senha errada: a tela volta com o formulário de e-mail já aberto e o aviso');

// começar: vai ao Google com state, nonce e PKCE, e guarda um cookie temporário
r = await fetch(B + '/auth/google', { redirect: 'manual' }); const loc = new URL(r.headers.get('location') || 'http://x/'); const gst = ck(r);
check(r.status === 303 && loc.origin === 'https://accounts.google.com' && loc.searchParams.get('client_id') === CLIENTE && loc.searchParams.get('code_challenge_method') === 'S256' && loc.searchParams.get('scope') === 'openid email' && loc.searchParams.get('redirect_uri') === B + '/auth/google/retorno' && /^gst=/.test(gst), 'começar: manda ao Google com state, nonce e PKCE, e guarda o cookie temporário');
let nIp = 0; const volta = (state, code, cookie, ip = '10.0.0.' + (++nIp)) => fetch(B + '/auth/google/retorno?state=' + encodeURIComponent(state) + '&code=' + encodeURIComponent(code), { redirect: 'manual', headers: { cookie: cookie || '', 'cf-connecting-ip': ip, 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36' } });
const agora = Math.floor(Date.now() / 1000);
const novo = async () => { const x = await fetch(B + '/auth/google', { redirect: 'manual' }); const l = new URL(x.headers.get('location')); return { state: l.searchParams.get('state'), nonce: l.searchParams.get('nonce'), gst: ck(x) }; };
const claims = (n, extra = {}) => ({ iss: 'https://accounts.google.com', aud: CLIENTE, exp: agora + 3600, nonce: n, sub: 'g-dono-1', email: DONO, email_verified: true, ...extra });

// entrar com sucesso (e-mail cadastrado, verificado)
let a = await novo(); codigos.set('ok1', () => claims(a.nonce));
r = await volta(a.state, 'ok1', a.gst); const sessao = ck(r);
check(r.status === 303 && r.headers.get('location') === '/' && /^sessao=/.test(sessao), 'e-mail cadastrado e verificado: entra e abre a sessão');
check((await api('/api/db/casos', sessao)).status === 200, 'a sessão aberta pelo Google funciona na API');
// de novo, mesma conta do Google
a = await novo(); codigos.set('ok2', () => claims(a.nonce));
r = await volta(a.state, 'ok2', a.gst); check(r.status === 303 && /^sessao=/.test(ck(r)), 'entrar de novo com a mesma conta do Google funciona');

// recusas
a = await novo(); codigos.set('x1', () => claims(a.nonce, { email: 'estranho@exemplo.com' }));
r = await volta(a.state, 'x1', a.gst); t = await r.text();
check(r.status === 401 && t.includes('não tem acesso ao Horus') && !/^sessao=/.test(ck(r)), 'e-mail que não está cadastrado: recusa');
a = await novo(); codigos.set('x2', () => claims(a.nonce, { email_verified: false }));
r = await volta(a.state, 'x2', a.gst); check(r.status === 401 && !/^sessao=/.test(ck(r)), 'e-mail não verificado pelo Google: recusa');
a = await novo(); codigos.set('x3', () => claims('nonce-errado'));
r = await volta(a.state, 'x3', a.gst); check(r.status === 401, 'nonce diferente (resposta antiga ou forjada): recusa');
a = await novo(); codigos.set('x4', () => claims(a.nonce, { aud: 'outro-cliente' }));
r = await volta(a.state, 'x4', a.gst); check(r.status === 401, 'resposta feita para outro aplicativo: recusa');
a = await novo(); codigos.set('x5', () => claims(a.nonce, { exp: agora - 10 }));
r = await volta(a.state, 'x5', a.gst); check(r.status === 401, 'resposta vencida: recusa');
a = await novo(); codigos.set('x6', () => claims(a.nonce));
r = await volta('state-errado', 'x6', a.gst); check(r.status === 401 && !/^sessao=/.test(ck(r)), 'state diferente do cookie (CSRF): recusa');
r = await volta(a.state, 'x6', ''); check(r.status === 401, 'sem o cookie temporário: recusa');
a = await novo(); r = await volta(a.state, 'codigo-que-nao-existe', a.gst); check(r.status === 401, 'código que o Google não reconhece: recusa');
// conta do Google diferente da vinculada ao mesmo e-mail
a = await novo(); codigos.set('x7', () => claims(a.nonce, { sub: 'g-outra-pessoa' }));
r = await volta(a.state, 'x7', a.gst); t = await r.text(); check(r.status === 401 && t.includes('outra conta do Google'), 'mesmo e-mail mas outra conta do Google (já vinculada a outra): recusa');
// usuário desativado não entra
r = await api('/api/usuarios', cDono); const lista = await r.json(); const est = (lista.usuarios || lista).find((u) => u.email === OUTRA);
if (est) { await api('/api/usuarios/' + est.id, cDono, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ativo: false }) }); a = await novo(); codigos.set('x8', () => claims(a.nonce, { email: OUTRA, sub: 'g-est' })); r = await volta(a.state, 'x8', a.gst); check(r.status === 401, 'usuário desativado: não entra pelo Google'); }
// bloqueio por tentativas seguidas
let bloq = 0; for (let i = 0; i < 7; i++) { a = await novo(); r = await volta(a.state, 'nao-existe', a.gst, '3.3.3.3'); if (r.status === 429) bloq++; }
check(bloq > 0, 'muitas recusas seguidas do mesmo aparelho: bloqueia por 15 minutos');
// ---- convite aceito com o Google ----
const CONV = 'convidada@exemplo.com.br';
const convite = async (email = CONV) => { const x = await api('/api/usuarios', cDono, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: 'Convidada Teste', email, papel: 'estagiario' }) }); return new URL((await x.json()).link).pathname; };
let rota = await convite(), tok = rota.slice('/convite/'.length);
r = await fetch(B + rota); t = await r.text();
check(r.status === 200 && t.includes('Continuar com o Google') && t.includes('href="/auth/google?convite=' + tok + '"') && t.includes('Criar com e-mail e senha') && /id="mail"[^>]*hidden/.test(t), 'página do convite: "Continuar com o Google" e "Criar com e-mail e senha"');
r = await fetch(B + '/auth/google?convite=' + 'x'.repeat(45), { redirect: 'manual' }); check(r.status === 410, 'convite que não existe: recusa já no começo');
const comecar = async (t0) => { const x = await fetch(B + '/auth/google?convite=' + t0, { redirect: 'manual' }); const l = new URL(x.headers.get('location')); return { state: l.searchParams.get('state'), nonce: l.searchParams.get('nonce'), gst: ck(x) }; };
a = await comecar(tok); check(a.gst.split('.').length === 4 && a.gst.endsWith(tok), 'começar pelo convite: o cookie temporário leva o convite');
codigos.set('c1', () => claims(a.nonce, { email: 'outra-pessoa@exemplo.com', sub: 'g-conv-errado' }));
r = await volta(a.state, 'c1', a.gst); t = await r.text();
check(r.status === 401 && t.includes('e-mail do convite') && t.includes(CONV) && !/^sessao=/.test(ck(r)), 'Google com e-mail diferente do convite: recusa e continua na página do convite');
r = await fetch(B + rota); check(r.status === 200, 'depois da recusa o convite continua valendo');
a = await comecar(tok); codigos.set('c2', () => claims(a.nonce, { email: CONV, sub: 'g-conv-1' }));
r = await volta(a.state, 'c2', a.gst); const cConv = ck(r);
check(r.status === 303 && r.headers.get('location') === '/' && /^sessao=/.test(cConv), 'Google com o e-mail do convite: cria o acesso e entra');
const eu = await (await api('/api/eu', cConv)).json();
check(eu && eu.nome === 'Convidada Teste' && eu.papel === 'estagiario', 'o acesso criado é o da pessoa convidada (nome e papel do convite)');
r = await fetch(B + rota); check(r.status === 410, 'o convite não vale mais depois de usado');
a = await novo(); codigos.set('c3', () => claims(a.nonce, { email: CONV, sub: 'g-conv-1' }));
r = await volta(a.state, 'c3', a.gst); check(r.status === 303 && /^sessao=/.test(ck(r)), 'depois de cadastrada, ela entra pelo Google normalmente');
r = await enviar('/login', { email: CONV, senha: 'qualquer-senha-12345' }, { ip: '8.8.4.4' }); check(r.status === 401, 'quem só tem o Google não entra por senha (sem erro de servidor)');
r = await api('/api/seguranca/senha', cConv, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ atual: '', nova: 'uma-senha-forte-nova-77' }) });
check(r.status === 200, 'quem só tem o Google pode criar uma senha depois (sem a senha atual)');
r = await enviar('/login', { email: CONV, senha: 'uma-senha-forte-nova-77' }, { ip: '8.8.4.5' }); check(r.status === 303, 'e passa a poder entrar também por e-mail e senha');
check(true, 'fim');
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
