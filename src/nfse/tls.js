/* Cliente HTTPS mínimo, com certificado de cliente (mTLS), para falar com o Sefin Nacional SEM o "binding" de certificado da Cloudflare.
   Por que existe: o fetch() do Worker não envia certificado de cliente; o governo exige. O certificado A1 fica guardado no Horus e a senha é digitada a cada nota.
   O que faz: TLS 1.2, troca de chaves ECDHE (P-256) + AES-GCM (128 ou 256), certificado de cliente (RSA), tudo com o WebCrypto do Worker (rápido, nativo).
   Não é uma biblioteca geral: só POST, só uma conexão por pedido (Connection: close), só servidor com certificado RSA.
   Confiança no servidor sem lista de autoridades: confere nome do site, validade e a ligação entre os certificados da cadeia e FIXA a identidade
   (SHA-256 da chave do topo da cadeia) na primeira conexão; se mudar, recusa e pede para o dono reconhecer de novo (ver pinGet/pinSet).
   A chave privada do cliente só existe em memória durante a conversa. */
import forge from 'node-forge';

const te = new TextEncoder(), td = new TextDecoder();
const cat = (...as) => { const o = new Uint8Array(as.reduce((n, a) => n + a.length, 0)); let p = 0; for (const a of as) { o.set(a, p); p += a.length; } return o; };
const u16 = (n) => Uint8Array.of((n >> 8) & 255, n & 255), u24 = (n) => Uint8Array.of((n >> 16) & 255, (n >> 8) & 255, n & 255);
const v8 = (b) => cat(Uint8Array.of(b.length), b), v16 = (b) => cat(u16(b.length), b), v24 = (b) => cat(u24(b.length), b);
const hex = (u8) => Array.from(u8, (x) => x.toString(16).padStart(2, '0')).join('');
const bin = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
const deBin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const b64 = (s) => deBin(atob(s));

const SUITES = {
  0xc02f: { hash: 'SHA-256', chave: 16 },   // ECDHE_RSA_WITH_AES_128_GCM_SHA256
  0xc030: { hash: 'SHA-384', chave: 32 },   // ECDHE_RSA_WITH_AES_256_GCM_SHA384
};
const ASSIN = {   // assinaturas aceitas (TLS 1.2, certificado RSA)
  0x0401: { n: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, 0x0501: { n: 'RSASSA-PKCS1-v1_5', hash: 'SHA-384' }, 0x0601: { n: 'RSASSA-PKCS1-v1_5', hash: 'SHA-512' },
  0x0804: { n: 'RSA-PSS', hash: 'SHA-256', sal: 32 }, 0x0805: { n: 'RSA-PSS', hash: 'SHA-384', sal: 48 }, 0x0806: { n: 'RSA-PSS', hash: 'SHA-512', sal: 64 },
};
const ALERTAS = { 40: 'o servidor não aceitou a forma de conversa (handshake_failure)', 42: 'o servidor não aceitou o certificado (bad_certificate)', 43: 'certificado não suportado', 44: 'certificado revogado', 45: 'certificado vencido', 46: 'certificado inválido', 48: 'o servidor não reconhece quem emitiu o certificado (unknown_ca)', 49: 'acesso negado (access_denied)', 70: 'versão do TLS não aceita (protocol_version)', 71: 'segurança insuficiente (insufficient_security)', 100: 'o servidor recusou renegociar (no_renegotiation)', 116: 'o servidor exige certificado de cliente (certificate_required)' };
const falha = (m) => Object.assign(new Error(m), { tls: true });

const comTempo = (p, ms, msg) => new Promise((res, rej) => { const t = setTimeout(() => rej(falha(msg)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

/* ---------- criptografia ---------- */
async function hmac(hash, chave, dado) {
  const k = await crypto.subtle.importKey('raw', chave, { name: 'HMAC', hash }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, dado));
}
async function prf(hash, segredo, rotulo, semente, n) {
  const ls = cat(te.encode(rotulo), semente); const k = await crypto.subtle.importKey('raw', segredo, { name: 'HMAC', hash }, false, ['sign']);
  const sign = async (d) => new Uint8Array(await crypto.subtle.sign('HMAC', k, d));
  const partes = []; let a = ls, total = 0;
  while (total < n) { a = await sign(a); const p = await sign(cat(a, ls)); partes.push(p); total += p.length; }
  return cat(...partes).slice(0, n);
}
const digest = async (hash, d) => new Uint8Array(await crypto.subtle.digest(hash, d));

/* ---------- leitura e escrita de registros TLS ---------- */
function canal(socket, ms) {
  const leitor = socket.readable.getReader(), escritor = socket.writable.getWriter();
  let buf = new Uint8Array(0), recebidos = 0; const t0 = Date.now();
  const exatos = async (n) => {
    while (buf.length < n) {
      let r; try { r = await comTempo(leitor.read(), ms, 'O governo demorou demais para responder.'); } catch (e) {
        if (/demorou demais/.test(String(e && e.message))) throw e;   // queda de verdade: diz quando e quanto chegou antes (ajuda a achar a causa)
        throw Object.assign(new Error(String(e && e.message || e) + ' (derrubada pelo governo após ' + (Date.now() - t0) + ' ms; ' + recebidos + ' bytes recebidos)'), { tls: true });
      }
      const { value, done } = r;
      if (value) recebidos += value.length;
      if (done) throw Object.assign(falha('A conexão com o governo foi fechada antes do fim.'), { fim: true });
      buf = cat(buf, value);
    }
    const o = buf.slice(0, n); buf = buf.slice(n); return o;
  };
  return { exatos, escrever: (b) => escritor.write(b), fechar: async () => { try { await escritor.close(); } catch (e) { /* já fechado */ } try { leitor.releaseLock(); } catch (e) { /* ok */ } try { socket.close && await socket.close(); } catch (e) { /* ok */ } } };
}

async function aead(chave, iv4, seq, tipo, dado, decifrar) {
  const k = await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const seq8 = new Uint8Array(8); new DataView(seq8.buffer).setBigUint64(0, BigInt(seq));
  if (!decifrar) {
    const explicito = crypto.getRandomValues(new Uint8Array(8)), aad = cat(seq8, Uint8Array.of(tipo, 3, 3), u16(dado.length));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: cat(iv4, explicito), additionalData: aad, tagLength: 128 }, k, dado));
    return cat(explicito, ct);
  }
  if (dado.length < 24) throw falha('Registro cifrado curto demais.');
  const explicito = dado.slice(0, 8), ct = dado.slice(8), aad = cat(seq8, Uint8Array.of(tipo, 3, 3), u16(ct.length - 16));
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: cat(iv4, explicito), additionalData: aad, tagLength: 128 }, k, ct)); }
  catch (e) { throw falha('Falha ao decifrar a resposta do governo (conexão corrompida).'); }
}

/* ---------- conferência do certificado do servidor ---------- */
function nomeCombina(padrao, host) {
  padrao = String(padrao).toLowerCase(); host = host.toLowerCase();
  if (padrao === host) return true;
  if (padrao.startsWith('*.')) { const r = padrao.slice(1); return host.endsWith(r) && host.slice(0, host.length - r.length).length > 0 && !host.slice(0, host.length - r.length).includes('.'); }
  return false;
}
function lerCert(der) { try { return forge.pki.certificateFromAsn1(forge.asn1.fromDer(bin(der))); } catch (e) { throw falha('Não consegui ler o certificado enviado pelo governo (precisa ser RSA).'); } }
async function chaveFixa(cert) { return hex(await digest('SHA-256', deBin(forge.asn1.toDer(forge.pki.publicKeyToAsn1(cert.publicKey)).getBytes()))); }

async function conferirServidor(ders, host, { agora, pinGet, pinSet }) {
  if (!ders.length) throw falha('O governo não enviou certificado.');
  const certs = ders.map(lerCert), folha = certs[0];
  const ate = new Date(agora);
  if (ate < folha.validity.notBefore || ate > folha.validity.notAfter) throw falha('O certificado do site do governo está fora da validade.');
  const san = folha.getExtension('subjectAltName'), nomes = san && san.altNames ? san.altNames.filter((a) => a.type === 2).map((a) => a.value) : [];
  if (!nomes.length) { const cn = folha.subject.getField('CN'); if (cn) nomes.push(cn.value); }
  if (!nomes.some((n) => nomeCombina(n, host))) throw falha('O certificado apresentado não é do endereço ' + host + '. Por segurança, não enviei nada.');
  /* cada certificado da cadeia tem de ter sido emitido pelo seguinte (quando o seguinte existe) */
  for (let i = 0; i + 1 < certs.length; i++) {
    let ok = false; try { ok = certs[i + 1].verify(certs[i]); } catch (e) { ok = false; }
    if (!ok) throw falha('A cadeia de certificados do governo está inconsistente. Por segurança, não enviei nada.');
  }
  const topo = await chaveFixa(certs[certs.length - 1]), conhecido = await pinGet(host);
  if (conhecido && conhecido !== topo) throw Object.assign(falha('A identidade do site do governo mudou desde a última vez. Se isso era esperado (renovação do certificado), apague a identidade guardada em Notas fiscais › Dados e tente de novo.'), { identidade: true });
  if (!conhecido) await pinSet(host, topo);
  return folha;
}

/* ---------- a conversa ---------- */
async function apertoDeMao(socket, host, cl, op) {
  const ch = canal(socket, op.tempoMs || 30000), marca = (t) => { if (op.passos && op.passos.length < 60) op.passos.push(t); };
  const msg = (tipo, corpo) => cat(Uint8Array.of(tipo), v24(corpo));
  /* estado dos registros: r = como decifrar o que chega; e = como cifrar o que sai; vC/vS = "verify_data" do último aperto de mão (para renegociar) */
  const est = { r: null, e: null, seqR: 0, seqE: 0, vC: null, vS: null, renego: false };
  const adiado = [];   // dados da resposta que chegaram no meio de uma renegociação
  let hs = [], hsbuf = new Uint8Array(0), folha = null, folhaDer = null;
  const enviarReg = async (tipo, dado) => {
    const corpo = est.e ? await aead(est.e.chaveC, est.e.ivC, est.seqE++, tipo, dado, false) : dado;
    await ch.escrever(cat(Uint8Array.of(tipo, 3, 3), v16(corpo)));
  };
  const lerRegistro = async () => {
    const cab = await ch.exatos(5), tipo = cab[0], n = (cab[3] << 8) | cab[4];
    if (n > 18432) throw falha('Registro grande demais.');
    let d = await ch.exatos(n);
    if (est.r) { d = await aead(est.r.chaveS, est.r.ivS, est.seqR++, tipo, d, true); }
    return { tipo, d };
  };
  const alerta = (d) => falha('O governo encerrou a conversa: ' + (ALERTAS[d[1]] || 'alerta ' + d[1]) + '.');
  const lerMsg = async () => {
    while (true) {
      if (hsbuf.length >= 4) { const n = (hsbuf[1] << 16) | (hsbuf[2] << 8) | hsbuf[3]; if (hsbuf.length >= 4 + n) { const raw = hsbuf.slice(0, 4 + n); hsbuf = hsbuf.slice(4 + n); return { tipo: raw[0], corpo: raw.slice(4), raw }; } }
      const r = await lerRegistro();
      if (r.tipo === 21) throw alerta(r.d);
      if (r.tipo === 23 && est.renego) { adiado.push(r.d); continue; }
      if (r.tipo !== 22) throw falha('Resposta inesperada do governo durante a conexão.');
      hsbuf = cat(hsbuf, r.d);
    }
  };
  const ext = (t, d) => cat(u16(t), v16(d));

  /* Um aperto de mão completo. O servidor do governo não pede o certificado de cliente no primeiro: manda um "HelloRequest" depois de receber o
     pedido e exige uma segunda conversa (renegociação) já cifrada, agora com o certificado. As duas usam este mesmo trecho. */
  const negociar = async (renego) => {
    est.renego = renego; hs = []; hsbuf = new Uint8Array(0);
    const tag = renego ? 'renegociação: ' : '';
    const cr = crypto.getRandomValues(new Uint8Array(32));
    const sniHost = te.encode(host);
    const exts = cat(
      ext(0x0000, v16(cat(Uint8Array.of(0), v16(sniHost)))),
      ext(0x000a, v16(u16(0x0017))), ext(0x000b, v8(Uint8Array.of(0))),
      ext(0x000d, v16(cat(...Object.keys(ASSIN).map((k) => u16(Number(k)))))),
      ext(0xff01, v8(renego ? est.vC : new Uint8Array(0))));
    const hello = msg(1, cat(Uint8Array.of(3, 3), cr, Uint8Array.of(0), v16(cat(...Object.keys(SUITES).map((k) => u16(Number(k))))), Uint8Array.of(1, 0), v16(exts)));
    hs.push(hello);
    if (renego) await enviarReg(22, hello); else await ch.escrever(cat(Uint8Array.of(22, 3, 1), v16(hello)));
    marca(tag + 'ClientHello enviado');

    /* ServerHello ... ServerHelloDone */
    let sr, suite, ders = [], ske = null, pedido = null, seguro = null;
    while (true) {
      const m = await lerMsg();
      if (m.tipo === 14) { hs.push(m.raw); break; }
      hs.push(m.raw);
      if (m.tipo === 2) {
        const c = m.corpo; if (c[0] !== 3 || c[1] !== 3) throw falha('O governo não aceitou TLS 1.2 (respondeu outra versão).');
        sr = c.slice(2, 34); const sl = c[34], p = 35 + sl; suite = (c[p] << 8) | c[p + 1];
        if (!SUITES[suite]) throw falha('O governo escolheu uma forma de criptografia que o Horus não conhece (0x' + suite.toString(16) + ').');
        if (c.length > p + 5) {   // extensões do ServerHello: só interessa a da renegociação segura
          let q = p + 5; const fimE = Math.min(c.length, q + ((c[p + 3] << 8) | c[p + 4]));
          while (q + 4 <= fimE) { const t = (c[q] << 8) | c[q + 1], n = (c[q + 2] << 8) | c[q + 3]; if (t === 0xff01) seguro = c.slice(q + 5, q + 4 + n); q += 4 + n; }
        }
      } else if (m.tipo === 11) {
        const c = m.corpo; let p = 3; while (p < c.length) { const n = (c[p] << 16) | (c[p + 1] << 8) | c[p + 2]; ders.push(c.slice(p + 3, p + 3 + n)); p += 3 + n; }
      } else if (m.tipo === 12) { ske = m.corpo; }
      else if (m.tipo === 13) {
        const c = m.corpo, nt = c[0]; let p = 1 + nt; const ns = (c[p] << 8) | c[p + 1]; p += 2; const algs = [];
        for (let i = 0; i < ns; i += 2) algs.push((c[p + i] << 8) | c[p + i + 1]);
        pedido = { algs };
      }
    }
    marca(tag + 'ServerHelloDone (cifra 0x' + suite.toString(16) + ', ' + ders.length + ' certificados, pedido de certificado: ' + (pedido ? 'sim, algs ' + pedido.algs.map((a) => a.toString(16)).join('/') : 'NÃO') + ')');
    if (!sr || !ske || !ders.length) throw falha('A conversa com o governo veio incompleta.');
    if (renego) {
      if (!seguro || hex(seguro) !== hex(cat(est.vC, est.vS))) throw falha('O governo não confirmou a renegociação segura. Por segurança, parei.');
      if (hex(ders[0]) !== hex(folhaDer)) throw falha('O governo trocou de certificado no meio da conversa. Por segurança, parei.');
    } else {
      folha = await conferirServidor(ders, host, op); folhaDer = ders[0];
    }
    marca(tag + 'certificado do servidor conferido');

    /* ServerKeyExchange: curva, ponto do servidor e assinatura (confere que quem tem a chave do certificado participou) */
    if (ske[0] !== 3 || ((ske[1] << 8) | ske[2]) !== 0x0017) throw falha('O governo usou uma curva que o Horus não conhece.');
    const pn = ske[3], ponto = ske.slice(4, 4 + pn), cabParams = ske.slice(0, 4 + pn);
    const alg = (ske[4 + pn] << 8) | ske[5 + pn], sa = ASSIN[alg];
    if (!sa) throw falha('O governo usou um tipo de assinatura que o Horus não conhece (0x' + alg.toString(16) + ').');
    const sn = (ske[6 + pn] << 8) | ske[7 + pn], assinatura = ske.slice(8 + pn, 8 + pn + sn);
    const spki = deBin(forge.asn1.toDer(forge.pki.publicKeyToAsn1(folha.publicKey)).getBytes());
    const kPub = await crypto.subtle.importKey('spki', spki, { name: sa.n, hash: sa.hash }, false, ['verify']);
    const okAss = await crypto.subtle.verify(sa.sal ? { name: sa.n, saltLength: sa.sal } : sa.n, kPub, assinatura, cat(cr, sr, cabParams));
    if (!okAss) throw falha('A assinatura do governo na troca de chaves não confere. Por segurança, não enviei nada.');

    /* chaves */
    const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const meuPonto = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
    const dele = await crypto.subtle.importKey('raw', ponto, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const pms = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: dele }, par.privateKey, 256));
    const S = SUITES[suite];
    const mestre = await prf(S.hash, pms, 'master secret', cat(cr, sr), 48);
    const bloco = await prf(S.hash, mestre, 'key expansion', cat(sr, cr), 2 * S.chave + 8);
    const cifra = { chaveC: bloco.slice(0, S.chave), chaveS: bloco.slice(S.chave, 2 * S.chave), ivC: bloco.slice(2 * S.chave, 2 * S.chave + 4), ivS: bloco.slice(2 * S.chave + 4, 2 * S.chave + 8) };

    /* Certificate (se o servidor pediu) + ClientKeyExchange + CertificateVerify */
    const saida = [];
    let assinouComCertificado = false;
    if (pedido) {
      if (!cl || !cl.certDer || !cl.pkcs8) throw falha('O governo pediu o certificado, mas ele não foi informado.');
      const mCert = msg(11, v24(v24(cl.certDer))); hs.push(mCert); saida.push(mCert);
      assinouComCertificado = true;
    }
    const mCke = msg(16, v8(meuPonto)); hs.push(mCke); saida.push(mCke);
    if (assinouComCertificado) {
      const escolha = [0x0401, 0x0501, 0x0601, 0x0804, 0x0805, 0x0806].find((a) => pedido.algs.includes(a));
      if (!escolha) throw falha('O governo pediu um tipo de assinatura de certificado que o Horus não conhece.');
      const a = ASSIN[escolha];
      const k = await crypto.subtle.importKey('pkcs8', cl.pkcs8, { name: a.n, hash: a.hash }, false, ['sign']);
      const sig = new Uint8Array(await crypto.subtle.sign(a.sal ? { name: a.n, saltLength: a.sal } : a.n, k, cat(...hs)));
      const mCv = msg(15, cat(u16(escolha), v16(sig))); hs.push(mCv); saida.push(mCv);
    }
    await enviarReg(22, cat(...saida));
    marca(tag + 'certificado de cliente' + (assinouComCertificado ? ' e prova' : ' NÃO') + ' enviados');
    await enviarReg(20, Uint8Array.of(1));   // ChangeCipherSpec (na renegociação também vai cifrado, com as chaves antigas)
    est.e = cifra; est.seqE = 0;

    /* Finished (cifrado com as chaves novas) */
    const meuFim = (await prf(S.hash, mestre, 'client finished', await digest(S.hash, cat(...hs)), 12));
    const mFim = msg(20, meuFim);
    await enviarReg(22, mFim);
    hs.push(mFim); marca(tag + 'Finished enviado');

    /* o servidor responde ChangeCipherSpec + Finished */
    const esperado = await prf(S.hash, mestre, 'server finished', await digest(S.hash, cat(...hs)), 12);
    while (true) {
      const r = await lerRegistro();
      if (r.tipo === 21) throw alerta(r.d);
      if (r.tipo === 20) { est.r = cifra; est.seqR = 0; marca(tag + 'ChangeCipherSpec do servidor'); break; }
      if (r.tipo === 23 && renego) { adiado.push(r.d); continue; }
      throw falha('Resposta inesperada do governo (esperava a confirmação da conexão).');
    }
    const f = await lerMsg();
    if (f.tipo !== 20 || f.corpo.length !== 12 || hex(f.corpo) !== hex(esperado)) throw falha('A confirmação final do governo não confere. Por segurança, parei.');
    est.vC = meuFim; est.vS = f.corpo; est.renego = false;
    marca(tag + 'Finished do servidor conferido');
  };

  await negociar(false);

  return {
    async enviar(dado) { marca('enviando a requisição (' + dado.length + ' bytes)'); for (let i = 0; i < dado.length || i === 0; i += 16000) { await enviarReg(23, dado.slice(i, i + 16000)); } },
    async receber() {
      const partes = [];
      try {
        while (true) {
          const r = await lerRegistro();
          marca('registro tipo ' + r.tipo + (r.tipo === 22 ? '/msg ' + r.d[0] : r.tipo === 21 ? '/alerta ' + r.d[1] : '') + ' (' + r.d.length + ' bytes)');
          if (r.tipo === 23) partes.push(r.d);
          else if (r.tipo === 22 && r.d[0] === 0) { await negociar(true); partes.push(...adiado.splice(0)); }   // HelloRequest: o governo quer o certificado de cliente agora
          else if (r.tipo === 21) { if (r.d[1] === 0 || r.d[0] === 1) break; throw alerta(r.d); }
          if (op.completo && op.completo(cat(...partes))) break;
        }
      } catch (e) { if (!e.fim && !(partes.length && /demorou demais/.test(e.message))) throw e; }   // fim da conexão, ou silêncio depois de já ter recebido dados: usa o que veio
      return cat(...partes);
    },
    fechar: ch.fechar,
  };
}

/* ---------- HTTP/1.1 por cima ---------- */
function pedaco(u8) {   // separa cabeçalho e corpo
  const t = bin(u8), i = t.indexOf('\r\n\r\n'); if (i < 0) return null;
  const linhas = t.slice(0, i).split('\r\n'), st = Number((linhas[0].match(/^HTTP\/1\.[01] (\d{3})/) || [])[1] || 0), cab = {};
  for (const l of linhas.slice(1)) { const k = l.indexOf(':'); if (k > 0) cab[l.slice(0, k).trim().toLowerCase()] = l.slice(k + 1).trim(); }
  return { st, cab, corpo: u8.slice(i + 4) };
}
function desfazerChunks(u8) {
  const fora = []; let p = 0;
  while (p < u8.length) {
    let fim = p; while (fim + 1 < u8.length && !(u8[fim] === 13 && u8[fim + 1] === 10)) fim++;
    if (fim + 1 >= u8.length) return { dado: cat(...fora), completo: false };
    const n = parseInt(bin(u8.slice(p, fim)).split(';')[0], 16); if (Number.isNaN(n)) return { dado: cat(...fora), completo: false };
    if (n === 0) return { dado: cat(...fora), completo: true };
    if (fim + 2 + n > u8.length) return { dado: cat(...fora), completo: false };
    fora.push(u8.slice(fim + 2, fim + 2 + n)); p = fim + 2 + n + 2;
  }
  return { dado: cat(...fora), completo: false };
}
const respostaCompleta = (u8) => {
  const r = pedaco(u8); if (!r) return false;
  if (/chunked/i.test(r.cab['transfer-encoding'] || '')) return desfazerChunks(r.corpo).completo;
  if (r.cab['content-length'] != null) return r.corpo.length >= Number(r.cab['content-length']);
  return false;
};

/* POST (ou GET, nas consultas sem corpo) https com certificado de cliente.
   cliente: { pkcs8: Uint8Array (DER), certDer: Uint8Array }; op: { abrirSocket(host, porta) → { readable, writable, close() }, pinGet(host), pinSet(host, hex), agora?, tempoMs? }
   Devolve uma Response comum (status + texto), para encaixar no mesmo código do envio por binding. */
export async function postHttps(url, init, cliente, op) {
  const u = new URL(url); if (u.protocol !== 'https:') throw falha('Só HTTPS.');
  const host = u.hostname, porta = Number(u.port) || 443;
  const met = String(init.method || 'POST').toUpperCase() === 'GET' ? 'GET' : 'POST';
  const corpo = te.encode(met === 'GET' ? '' : String(init.body || ''));
  const cab = { Host: host, 'Content-Type': (init.headers || {})['content-type'] || 'application/json', Accept: (init.headers || {}).accept || 'application/json', 'Content-Length': String(corpo.length), Connection: 'close', 'User-Agent': 'Horus' };
  const pedido = cat(te.encode(met + ' ' + u.pathname + u.search + ' HTTP/1.1\r\n' + Object.entries(cab).map(([k, v]) => k + ': ' + v).join('\r\n') + '\r\n\r\n'), corpo);
  const socket = await comTempo(Promise.resolve(op.abrirSocket(host, porta)), op.tempoMs || 30000, 'Não consegui abrir a conexão com o governo.');
  let sessao; const passos = [];
  try {
    sessao = await apertoDeMao(socket, host, cliente, { passos, agora: op.agora || Date.now(), pinGet: op.pinGet, pinSet: op.pinSet, tempoMs: op.tempoMs, completo: respostaCompleta });
    await sessao.enviar(pedido);
    const bruto = await sessao.receber(), r = pedaco(bruto);
    if (!r) throw falha('O governo respondeu algo que não é uma resposta HTTP.');
    const dado = /chunked/i.test(r.cab['transfer-encoding'] || '') ? desfazerChunks(r.corpo).dado : r.corpo;
    const st = r.st >= 200 && r.st <= 599 ? r.st : 502;
    return new Response([204, 205, 304].includes(st) ? null : td.decode(dado), { status: st });
  } catch (e) { e.message = String(e.message) + ' [passos: ' + (passos.join(' > ') || 'nenhum') + ']'; throw e; }
  finally { if (sessao) await sessao.fechar(); else { try { socket.close && await socket.close(); } catch (e) { /* ok */ } } }
}
export { b64, bin };
