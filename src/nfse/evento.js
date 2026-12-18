/* Cancelamento de NFS-e Nacional pelo Worker (Fase 5): monta o pedido de registro de evento e101101 ("Cancelamento de NFS-e"), assina com o certificado A1 do cofre
   e envia ao Sefin Nacional (POST <endereço da nota>/<chave>/eventos). Leiaute conferido no XSD oficial 1.02 (prototipo-nfse/xsd/1.02/tiposEventos_v1.02.xsd):
   pedRegEvento > infPedReg(Id = "PRE" + chave(50) + "101101") > tpAmb, verAplic, dhEvento, CNPJAutor, chNFSe, e101101 > xDesc, cMotivo (1, 2 ou 9), xMotivo (15 a 255).
   A SUBSTITUIÇÃO não usa esta rota: a DPS nova leva o bloco <subst> (src/nfse/dps.js) e o governo cancela a antiga sozinho (e105102).
   O prazo para cancelar é definido pelo município; passado o prazo o governo recusa e o caminho é o pedido de análise fiscal (outro evento, ainda não feito aqui). */
import { dhBrasilia, CHAVE_OK } from './dps.js';
import { assinarEvento, paraB64, deB64 } from './xmldsig.js';
import { gzip, gunzip, erosDoGoverno, URLS } from './emitir.js';

export const MOTIVOS_CANC = { 1: 'Erro na emissão', 2: 'Serviço não prestado', 9: 'Outros' };
const DECL = '<?xml version="1.0" encoding="UTF-8"?>';
const dig = (s) => String(s == null ? '' : s).replace(/\D/g, '');
const esc = (s) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* o que falta ou está errado, em texto simples (lista vazia = pode enviar) */
export function conferirCancelamento({ chave, cnpj, cMotivo, xMotivo }) {
  const falta = [];
  if (!CHAVE_OK.test(String(chave || ''))) falta.push('chave de acesso da nota (50 caracteres)');
  if (dig(cnpj).length !== 14) falta.push('CNPJ de quem cancela');
  if (!MOTIVOS_CANC[Number(cMotivo)]) falta.push('motivo do cancelamento');
  const x = String(xMotivo || '').trim();
  if (x.length < 15 || x.length > 255) falta.push('explicação do cancelamento (de 15 a 255 letras)');
  return falta;
}

export function montarEvento({ ambiente, cnpj, chave, cMotivo, xMotivo, dhEvento, verAplic }) {
  const id = 'PRE' + chave + '101101';
  const xml = '<pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infPedReg Id="' + id + '">' +
    '<tpAmb>' + (Number(ambiente) === 1 ? 1 : 2) + '</tpAmb><verAplic>' + esc(verAplic || 'Horus-1') + '</verAplic><dhEvento>' + (dhEvento || dhBrasilia()) + '</dhEvento>' +
    '<CNPJAutor>' + dig(cnpj) + '</CNPJAutor><chNFSe>' + chave + '</chNFSe>' +
    '<e101101><xDesc>Cancelamento de NFS-e</xDesc><cMotivo>' + Number(cMotivo) + '</cMotivo><xMotivo>' + esc(String(xMotivo).trim()) + '</xMotivo></e101101>' +
    '</infPedReg></pedRegEvento>';
  return { xml, id };
}

/* dados: { ambiente (o da NOTA, não o atual), cnpj, chave, cMotivo, xMotivo }; cofre: { pkcs8, cert } já aberto; enviar(url, init) → Response */
export async function cancelarNota({ dados, cofre, enviar, agora }) {
  const falta = conferirCancelamento(dados);
  if (falta.length) return { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: 'Falta ou está errado: ' + falta.join(', ') + '.' }] };
  const amb = Number(dados.ambiente) === 1 ? 1 : 2;
  const { xml, id } = montarEvento({ ...dados, ambiente: amb, dhEvento: agora });
  const assinado = DECL + await assinarEvento(xml, deB64(cofre.pkcs8), cofre.cert);
  const corpo = JSON.stringify({ pedidoRegistroEventoXmlGZipB64: paraB64(await gzip(new TextEncoder().encode(assinado))) });
  let r, texto;
  try {
    r = await enviar(URLS[amb] + '/' + dados.chave + '/eventos', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: corpo });
    texto = await r.text();
  } catch (e) { return { ok: false, etapa: 'rede', idEvento: id, erros: [{ codigo: '', descricao: 'Não consegui falar com o governo: ' + String(e.message || e).slice(0, 900) }] }; }
  let j = null; try { j = JSON.parse(texto); } catch (e) { /* segue com o texto */ }
  if (r.status >= 200 && r.status < 300) {
    let eventoXml = '';
    try { if (j && j.eventoXmlGZipB64) eventoXml = new TextDecoder().decode(await gunzip(deB64(j.eventoXmlGZipB64))); } catch (e) { /* o evento existe mesmo sem o XML legível */ }
    return { ok: true, status: r.status, idEvento: id, eventoXml, dhProc: (j && j.dataHoraProcessamento) || '', ambiente: amb, eventoEnviado: assinado };
  }
  const erros = erosDoGoverno(texto);
  return { ok: false, etapa: 'governo', status: r.status, idEvento: id, erros: erros.length ? erros : [{ codigo: '', descricao: 'O governo recusou o cancelamento (HTTP ' + r.status + ').' }], bruto: String(texto).slice(0, 1500), eventoEnviado: assinado };
}
