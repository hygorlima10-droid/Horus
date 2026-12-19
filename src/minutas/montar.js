// Monta o HTML autossuficiente de uma minuta (declaração, procuração, procuração para vistas, contrato): o navegador que imprime (Cloudflare Browser Run)
// só precisa carregá-lo, esperar <body data-pronto="1"> e gerar o PDF. As fontes (Segoe UI) e as imagens entram como data URI (ativos), nada é buscado fora.
import { paginaUnica, dicionarioHifen, scriptUnica } from './base.js';
import { modelos } from './modelos.js';
import { htmlPaginado, decoracao, PAG } from './paginado.js';
import { blocosContrato } from './contrato.js';

export const MODELOS = ['declaracao', 'procuracao', 'vistas', 'contrato', 'recibo', 'substabelecimento', 'residencia', 'notificacao', 'acordo'];
const TITULO_FOLHA = { declaracao: 'Declaração', residencia: 'Declaração', procuracao: 'Procuração', vistas: 'Procuração', recibo: 'Recibo', substabelecimento: 'Substabelecimento', notificacao: 'Notificação', acordo: 'Termo de acordo' };
/* arquivos que o papel timbrado e o texto usam (as fontes são da Microsoft e ficam no R2; as imagens são do escritório) */
export const ATIVOS_FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'segoeuibi.ttf', 'seguisbi.ttf'];
export const ATIVOS_IMAGENS = ['image2.png', 'image3.png'];
export const ATIVOS = ATIVOS_FONTES.concat(ATIVOS_IMAGENS);

const meioDia = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s + 'T12:00:00Z' : s);
/* as datas chegam como texto (AAAA-MM-DD); os modelos usam Date */
export function prepararDados(modelo, dados) {
  const d = JSON.parse(JSON.stringify(dados)); d.data = new Date(meioDia(d.data));
  if (modelo === 'contrato' && d.honorarios && d.honorarios.primeiroVencimento) d.honorarios.primeiroVencimento = meioDia(d.honorarios.primeiroVencimento);
  return d;
}
/* ativos: { 'segoeui.ttf': 'data:font/ttf;base64,…', 'image2.png': 'data:image/png;base64,…', … }; hifenizar(palavra) devolve a palavra com hífens opcionais (hyphen/pt) */
export function montarHtml(modelo, dadosBrutos, ativos, hifenizar, rodape) {   // rodape: texto do rodapé (cadastro do escritório); vazio = usa a imagem original
  if (!MODELOS.includes(modelo)) throw new Error('Modelo desconhecido: ' + modelo);
  const A = (f) => (ativos && ativos[f]) || '';
  const d = prepararDados(modelo, dadosBrutos);
  if (modelo === 'contrato') return htmlPaginado(blocosContrato(d, { assinaturaSrc: d.assinaturaImagem || '' }), A, rodape || '');
  const corpo = modelos[modelo](d);
  const deco = decoracao('{{K}}', '{{N}}', A, rodape || '', TITULO_FOLHA[modelo] || 'Minuta');   // papel timbrado da 2ª página em diante, se o texto não couber numa só
  return paginaUnica(corpo, A, scriptUnica(dicionarioHifen(corpo, hifenizar), deco, PAG.alturaUtil, modelo === 'procuracao' || modelo === 'vistas'), rodape || '');
}
