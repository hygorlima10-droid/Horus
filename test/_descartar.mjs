// Ajuda dos testes: o app agora pergunta "Descartar o que você digitou?" ao cancelar uma ficha em que houve digitação.
// Testes antigos que digitam e cancelam sem se importar com isso usam esta ajuda para "confirmar o descarte" sozinhos.
export async function autoDescartar(page) {
  await page.addInitScript(() => {
    setInterval(() => { const b = document.querySelector('.fp-desc [data-fp=descartar]'); if (b) b.click(); }, 120);
  });
}
