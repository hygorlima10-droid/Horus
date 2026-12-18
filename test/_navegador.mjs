// Pré-carga dos testes de tela (node --import test/_navegador.mjs test/x.test.mjs), ligada pelo test/rodar.mjs.
// Faz cada `chromium.launch()` dos testes ligar-se ao Chromium ÚNICO que o rodar.mjs abriu (HORUS_WS), em vez de abrir um navegador por teste.
// Cada teste continua criando e fechando o próprio `newContext` (cookies/localStorage isolados). Sem HORUS_WS, ou com opções de lançamento
// próprias (ex.: câmera falsa), ou se a ligação falhar: abre o navegador do jeito antigo. Os testes não mudam e `check()` também não.
import { createRequire } from 'node:module';
const ws = process.env.HORUS_WS;
if (ws) {
  try {
    const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
    const abrir = chromium.launch.bind(chromium);
    chromium.launch = async (opcoes) => {
      if (opcoes && ((opcoes.args && opcoes.args.length) || opcoes.executablePath || opcoes.channel)) return abrir(opcoes);
      try { return await chromium.connect(ws, { timeout: 15000 }); } catch (e) { return abrir(opcoes); }
    };
  } catch (e) { /* sem Playwright aqui: cada teste abre o seu */ }
}
