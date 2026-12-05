# Proposta: skill `horus-eficiente` (ainda NÃO ativa)
Arquivos desta pasta são só rascunho. Ao aprovar, serão instalados assim:
- `SKILL.md` → `.claude/skills/horus-eficiente/SKILL.md`
- `CLAUDE.md.proposta` → `CLAUDE.md` (na raiz; é o que faz a skill valer sempre, sem o dono pedir)
- `mapa.py` → `cliente/mapa.py` (chamado no fim do `montar.py`, gera `docs/MAPA-CODIGO.md`)
- `achar.mjs` → `test/achar.mjs` + script `"achar": "node test/achar.mjs"` no `package.json`
