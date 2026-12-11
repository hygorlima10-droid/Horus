// Bibliotecas que o app baixa de CDN (pdf.js e Tesseract). No ambiente de teste o CDN é bloqueado: serve cópias locais (npm) — OCRLIB=<pasta com node_modules>.
// uso:  await bibliotecas(context)   (antes de abrir a página)
import fs from 'node:fs';
const LIB = process.env.OCRLIB || '/tmp/claude-0/ocrlib/node_modules/';
export const temBibliotecas = () => fs.existsSync(LIB + 'pdfjs-dist/build/pdf.min.js') && fs.existsSync(LIB + 'tesseract.js/dist/tesseract.min.js');
export async function bibliotecas(alvo) {
  const serve = (re, arq, tipo) => alvo.route(re, (r) => (fs.existsSync(arq) ? r.fulfill({ status: 200, contentType: tipo, headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(arq) }) : r.abort()));
  await serve(/cdnjs.*pdf\.min\.js/, LIB + 'pdfjs-dist/build/pdf.min.js', 'application/javascript');
  await serve(/cdnjs.*pdf\.worker\.min\.js/, LIB + 'pdfjs-dist/build/pdf.worker.min.js', 'application/javascript');
  await serve(/jsdelivr.*tesseract\.min\.js/, LIB + 'tesseract.js/dist/tesseract.min.js', 'application/javascript');
  await serve(/jsdelivr.*tesseract.*worker\.min\.js/, LIB + 'tesseract.js/dist/worker.min.js', 'application/javascript');
  await alvo.route(/jsdelivr.*tesseract\.js-core.*\/(tesseract-core[^/?]*)/, (r) => { const n = r.request().url().match(/\/(tesseract-core[^/?]*)/)[1], f = LIB + 'tesseract.js-core/' + n; return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: /wasm$/.test(n) ? 'application/wasm' : 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }) : r.abort(); });
  await serve(/jsdelivr.*por.*\.traineddata(\.gz)?/, LIB + '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz', 'application/gzip');
}
