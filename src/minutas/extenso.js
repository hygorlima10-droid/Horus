// Números e valores por extenso (português do Brasil)
const U = ['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
const D = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
const Ce = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
function ate999(n) {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100; const p = [];
  if (c) p.push(Ce[c]);
  if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
  return p.join(' e ');
}
export function extensoNumero(n) {
  n = Math.floor(n); if (n === 0) return 'zero';
  const g = [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']]; const partes = [];
  for (const [v, s, p] of g) { const q = Math.floor(n / v); if (q) { partes.push([v === 1e3 && q === 1 ? 'mil' : `${ate999(q)} ${q === 1 ? s : p}`, v === 1e3 ? 1000 : q]); n -= q * v; } }
  if (n) partes.push([ate999(n), n]);
  // "e" só antes do último bloco quando ele é menor que 100 ou múltiplo de 100 (ex.: mil e quinhentos; dois mil trezentos e cinquenta)
  return partes.map(([t, v], k) => (k === 0 ? t : (k === partes.length - 1 && (v < 100 || v % 100 === 0) ? ' e ' : ' ') + t)).join('');
}
/* feminino: "uma", "duas", "duzentas" (parcelas, vezes); só para números abaixo de um milhão, que é o que cabe em contagem de parcelas */
export function extensoNumeroFem(n) {
  return extensoNumero(n).replace(/\bum\b/g, 'uma').replace(/\bdois\b/g, 'duas').replace(/(\p{L}+)entos\b/gu, '$1entas');
}
export function extensoMoeda(v) {
  const reais = Math.floor(v + 1e-9), cent = Math.round((v - reais) * 100);
  const redondo = reais >= 1e6 && reais % 1e6 === 0;
  const r = reais ? `${extensoNumero(reais)} ${redondo ? 'de reais' : reais === 1 ? 'real' : 'reais'}` : '';
  const c = cent ? `${extensoNumero(cent)} ${cent === 1 ? 'centavo' : 'centavos'}` : '';
  return [r, c].filter(Boolean).join(' e ') || 'zero real';
}
export const brl = (v) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dmy = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
