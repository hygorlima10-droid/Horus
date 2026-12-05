#!/usr/bin/env python3
# Gera docs/MAPA-CODIGO.md: um mapa curto do código (arquivo, linhas, prefixo das funções e assunto), lido do cabeçalho de cada arquivo.
# Rodar: python3 cliente/mapa.py   (o montar.py chama no fim, então o mapa nunca fica velho)
import glob, re, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
def assunto(p):
    t = open(p, encoding='utf-8', errors='ignore').read(4000)
    m = re.search(r'/\*+\s*=*\s*\n?\s*([^\n]{15,220})', t) or re.search(r'//\s*([^\n]{15,220})', t)
    s = (m.group(1).strip(' =*') if m else '').replace('|', '/')
    pref = re.search(r'prefixo ([a-z0-9]+)', s, re.I)
    return (pref.group(1) if pref else ''), re.sub(r'\s*\(prefixo [a-z0-9]+\)', '', s)[:110]
def linhas(p): return sum(1 for _ in open(p, encoding='utf-8', errors='ignore'))
out = ['# Mapa do código do Horus (gerado por `cliente/mapa.py`; não edite à mão)', '',
       'Como usar: ache o assunto aqui, abra só o arquivo certo e leia só a janela de linhas (`sed -n \'A,Bp\'`). Procurar um nome: `npm run achar -- termo`.', '',
       '- **Núcleo:** `cliente/index.fonte.html` (' + str(linhas(R + 'cliente/index.fonte.html')) + ' linhas): telas e lógica que não são módulo. Os módulos `cliente/*.js` entram nele por `python3 cliente/montar.py` (entre `/*XX-INICIO*/` e `/*XX-FIM*/`): **edite o módulo, nunca a cópia dentro do núcleo**.',
       '- **Gerado, nunca ler nem editar:** `public/index.html` (minificado, uma linha).', '',
       '## Módulos do cliente (`cliente/*.js`)', '', '| Arquivo | Linhas | Prefixo | Assunto |', '|---|---|---|---|']
for p in sorted(glob.glob(R + 'cliente/*.js')):
    if p.endswith('icones-dados.js'): continue
    pr, a = assunto(p); out.append('| ' + os.path.basename(p) + ' | ' + str(linhas(p)) + ' | ' + pr + ' | ' + a + ' |')
out += ['', '## Servidor (`src/*.js` e `src/minutas/*.js`)', '', '| Arquivo | Linhas | Assunto |', '|---|---|---|']
for p in sorted(glob.glob(R + 'src/*.js')) + sorted(glob.glob(R + 'src/minutas/*.js')):
    pr, a = assunto(p); out.append('| ' + p.replace(R, '') + ' | ' + str(linhas(p)) + ' | ' + a + ' |')
out += ['', '## Testes', '', 'Rodar: `node test/rodar.mjs <teste> [<teste>…]` (o runner sobe o servidor do grupo certo). Lista: `node test/rodar.mjs --lista`. Log de cada teste: `/tmp/horus-testes/<teste>.txt` (`grep FALHA`).']
open(R + 'docs/MAPA-CODIGO.md', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('docs/MAPA-CODIGO.md gerado')
