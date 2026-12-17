/* Emissão da NFS-e Nacional pelo Worker: monta a DPS, assina com o certificado do cofre, compacta (gzip + base64) e envia ao Sefin Nacional.
   A conversa com o governo exige o certificado também na CONEXÃO (mTLS): quem faz isso é `enviar` (src/nfse/tls.js, ou o binding NFSE_CERT da Cloudflare como plano B). */
import { montarDps, conferir } from './dps.js';
import { assinarDps, paraB64, deB64 } from './xmldsig.js';

/* Desde 08/12/2026 o governo mantém DOIS endereços em produção: o antigo (/SefinNacional, só leiaute 1.01) e o novo (/v2, só leiaute 1.02, o que o Horus envia).
   Em produção o preferido é o novo; nos testes (produção restrita) segue o que já funcionava. Se o preferido não existir (404) ou disser que o leiaute (versao) não vale ali,
   `emitirNota` tenta o outro: a DPS recusada por esquema nunca vira nota, então tentar de novo é seguro. */
export const URLS = {
  2: 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional/nfse',   // ambiente de testes (a nota não vale)
  1: 'https://sefin.nfse.gov.br/v2/nfse',                               // produção (a nota vale), leiaute 1.02
};
export const URLS_ALT = {
  2: 'https://sefin.producaorestrita.nfse.gov.br/v2/nfse',
  1: 'https://sefin.nfse.gov.br/SefinNacional/nfse',
};
const DECL = '<?xml version="1.0" encoding="UTF-8"?>';

async function fluxo(tipo, entrada) {
  const s = new Response(entrada).body.pipeThrough(new (tipo === 'gz' ? CompressionStream : DecompressionStream)('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export const gzip = (u8) => fluxo('gz', u8);
export const gunzip = (u8) => fluxo('un', u8);

/* tira as mensagens de erro do governo, qualquer que seja o formato da resposta */
export function erosDoGoverno(texto) {
  const achados = [];
  const visitar = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(visitar); return; }
    const cod = o.codigo || o.Codigo || o.code, desc = o.descricao || o.Descricao || o.mensagem || o.Mensagem || o.message;
    if (cod || desc){ const comp = o.complemento || o.Complemento; achados.push({ codigo: String(cod || ''), descricao: String(desc || '').slice(0, 400) + (comp && String(comp) !== String(desc || '') ? ' — ' + String(comp).slice(0, 400) : '') }); }
    Object.values(o).forEach((v) => { if (v && typeof v === 'object') visitar(v); });
  };
  try { visitar(JSON.parse(texto)); } catch (e) { /* não era JSON */ }
  const vistos = new Set();
  return achados.filter((a) => { const k = a.codigo + '|' + a.descricao; if (vistos.has(k)) return false; vistos.add(k); return true; });
}

/* dados: { prestador, tomador, servico, nDPS, serie?, retencao?, ambiente (1|2) }; cofre: { pkcs8, cert } (já aberto);
   enviar(url, init) → Response (o binding de certificado, ou um falso nos testes) */
export async function emitirNota({ dados, cofre, enviar, agora, pausaMs = 1500 }) {
  const falta = conferir(dados);
  if (falta.length) return { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: 'Falta ou está errado: ' + falta.join(', ') + '.' }] };
  const amb = Number(dados.ambiente) === 1 ? 1 : 2;
  const { xml, id } = montarDps({ ...dados, ambiente: amb, verAplic: 'Horus-1', dhEmi: agora });
  const assinado = DECL + await assinarDps(xml, deB64(cofre.pkcs8), cofre.cert);
  const corpo = JSON.stringify({ dpsXmlGZipB64: paraB64(await gzip(new TextEncoder().encode(assinado))) });
  let r, texto;
  const post = async (url) => { const rr = await enviar(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: corpo }); return [rr, await rr.text()]; };
  const quem = (u) => (/\/v2\//.test(u) ? 'endereço novo (/v2)' : 'endereço antigo');
  /* a conexão caiu ANTES de a nota seguir (nada foi enviado ao governo): é seguro tentar o outro endereço */
  const caiuAntes = (e) => !/enviando a requisição|requisição enviada/.test(String(e && e.message));
  const falhas = [];   // [endereço, mensagem] de cada conexão que caiu antes do envio
  /* Insiste até 3 rodadas (novo, antigo; pausa de 1,5 s e 3 s entre rodadas) enquanto a conexão cair ANTES de a nota seguir. O governo às vezes
     derruba o aperto de mão (17/12 14:05 e 14:10 "Stream was cancelled") e atende minutos depois. "Demorou demais" não repete (seria lento). */
  const tentar = async () => {
    const urls = [URLS[amb], URLS_ALT[amb]].filter(Boolean); let parar = false;
    for (let ro = 0; ro < 3 && !parar; ro++) {
      if (ro) await new Promise((ok) => setTimeout(ok, pausaMs * ro));
      for (const u of urls) {
        try { return await post(u); } catch (e) {
          if (!caiuAntes(e)) throw e;
          falhas.push([quem(u), String(e.message || e).slice(0, 300)]);
          if (/demorou demais/.test(String(e.message))) parar = true;
        }
      }
    }
    return null;
  };
  try {
    const feito = await tentar();
    if (!feito) { const ult = new Map(falhas); throw new Error([...ult].map(([q, m]) => q + ' (' + falhas.filter((f) => f[0] === q).length + 'x): ' + m).join(' | ')); }
    [r, texto] = feito;
    const outroEndereco = !falhas.length && (r.status === 404 || (r.status >= 400 && /'versao' attribute is invalid|E1235/.test(texto) && /versao/.test(texto)));
    if (outroEndereco && URLS_ALT[amb]) {
      try { const [r2, t2] = await post(URLS_ALT[amb]); if (r2.status !== 404) { r = r2; texto = t2; } }
      catch (e) { if (!caiuAntes(e)) throw e; /* o 2º não abriu: fica a resposta do 1º */ }
    }
  } catch (e) { return { ok: false, etapa: 'rede', idDps: id, dpsXml: assinado, erros: [{ codigo: '', descricao: 'Não consegui falar com o governo: ' + String(e.message || e).slice(0, 900) }] }; }
  let j = null; try { j = JSON.parse(texto); } catch (e) { /* segue com o texto */ }
  if (r.status >= 200 && r.status < 300 && j && (j.nfseXmlGZipB64 || j.chaveAcesso)) {
    let nfseXml = '';
    try { if (j.nfseXmlGZipB64) nfseXml = new TextDecoder().decode(await gunzip(deB64(j.nfseXmlGZipB64))); } catch (e) { /* a nota existe mesmo sem o XML legível */ }
    /* a chave tem 50 caracteres e pode ter LETRAS (ex.: …1U07S1); só sai o prefixo "NFS". Antes as letras eram jogadas fora e a chave ficava com 48 (17/12, nota nº 1) */
    const limpa = (x) => { const c = String(x || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return c.length === 53 && c.startsWith('NFS') ? c.slice(3) : c; };
    const chave = limpa(j.chaveAcesso) || limpa((/<infNFSe[^>]*\sId="([^"]+)"/.exec(nfseXml) || [])[1]);
    return { ok: true, status: r.status, idDps: j.idDps || id, chave, nNFSe: (nfseXml.match(/<nNFSe>(\d+)<\/nNFSe>/) || [])[1] || '', nfseXml, dhProc: j.dataHoraProcessamento || '', ambiente: amb, dpsXml: assinado };
  }
  const erros = erosDoGoverno(texto);
  return { ok: false, etapa: 'governo', status: r.status, idDps: id, dpsXml: assinado, erros: erros.length ? erros : [{ codigo: '', descricao: 'O governo recusou (HTTP ' + r.status + ').' }], bruto: String(texto || '').slice(0, 1500) };
}
