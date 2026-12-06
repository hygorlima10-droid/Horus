# Horus — regras fixas (lidas em toda sessão)
- Qualquer pedido que mexa no código do Horus segue a skill `horus-eficiente` (`.claude/skills/horus-eficiente/SKILL.md`), mesmo que o dono não a cite.
- Localizar: `docs/MAPA-CODIGO.md` + `npm run achar -- "termo"`; ler só janelas de linhas. Nunca ler `public/index.html` nem `docs/DECISOES.md` inteiro.
- Editar `cliente/<modulo>.js` (não a cópia dentro de `index.fonte.html`); rodar `python3 cliente/montar.py`.
- Testes direcionados no trabalho; grupos completos em segundo plano antes do push; sem PR sem pedido.
- Dono é advogado, não técnico: responder em português simples.
- Conversa nova OU logo após uma compactação: leia só `docs/RETOMADA.md` (curto) para saber o estado; não leia `docs/CONTINUIDADE.md` (antigo, 44 KB). Ao fim de cada chamado, reescreva a RETOMADA (ver skill).

# Compact instructions
Ao compactar, preserve: o pedido atual do dono (texto fiel), arquivos/funções tocados com `arquivo:linha`, testes rodados e resultado, pendências e o fato de que `docs/RETOMADA.md` guarda o estado. Descarte saídas de comandos, listas de arquivos e tentativas que falharam e foram resolvidas.
