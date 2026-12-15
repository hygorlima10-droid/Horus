// Assinatura XMLDSig da DPS (enveloped), com chave privada e certificado em PEM.
// Perfil usado (padrão dos documentos fiscais eletrônicos): canonicalização C14N 1.0, transformação "enveloped-signature",
// RSA-SHA256 e digest SHA-256, referência ao Id do infDPS, certificado em X509Data. CONFIRMAR no ambiente de testes do governo.
import { SignedXml } from 'xml-crypto';
import { DOMParser } from '@xmldom/xmldom';

const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315', ENV = 'http://www.w3.org/2000/09/xmldsig#enveloped-signature';
const semCabecalho = (pem) => pem.replace(/-----(BEGIN|END) CERTIFICATE-----/g, '').replace(/\s+/g, '');

export function assinarDps(xml, chavePem, certPem) {
  const id = (xml.match(/<infDPS[^>]*\sId="([^"]+)"/) || [])[1];
  if (!id) throw new Error('DPS sem Id no infDPS');
  const sig = new SignedXml({ privateKey: chavePem, publicCert: certPem, canonicalizationAlgorithm: C14N, signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
    getKeyInfoContent: () => `<X509Data><X509Certificate>${semCabecalho(certPem)}</X509Certificate></X509Data>` });
  sig.addReference({ xpath: `//*[@Id='${id}']`, transforms: [ENV, C14N], digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256' });
  sig.computeSignature(xml, { location: { reference: `//*[local-name(.)='infDPS']`, action: 'after' } });   // <Signature> como irmã do infDPS, dentro da DPS
  return sig.getSignedXml();
}

export function verificarAssinatura(xmlAssinado, certPem) {
  const doc = new DOMParser().parseFromString(xmlAssinado, 'text/xml');
  const sigs = doc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature');
  if (sigs.length !== 1) return { ok: false, erro: 'esperava 1 assinatura, achei ' + sigs.length };
  const v = new SignedXml({ publicCert: certPem });
  v.loadSignature(sigs[0]);
  const ok = v.checkSignature(xmlAssinado);
  return { ok, erro: ok ? '' : (v.getSignatureValue ? 'assinatura não confere' : 'falhou') };
}
