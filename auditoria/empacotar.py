#!/usr/bin/env python3
"""Monta o pacote .zip para a IA auditora: código + gerador de telas + guias; SEM segredos, e-mails reais, documentos/fotos ou docs internos.
Uso (na raiz):  python3 auditoria/empacotar.py [pasta-com-telas-de-exemplo]
Saída: auditoria-saida/horus-auditoria.zip  (e a lista do que entrou em auditoria-saida/horus-auditoria-lista.txt)"""
import os, re, sys, zipfile, shutil

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SAIDA = os.path.join(RAIZ, 'auditoria-saida'); os.makedirs(SAIDA, exist_ok=True)
ZIP = os.path.join(SAIDA, 'horus-auditoria.zip')
EXEMPLO = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(SAIDA)

INCLUIR_DIRS = ['auditoria', 'cliente', 'src', 'public', 'test']
INCLUIR_ARQ = ['schema.sql', 'wrangler.jsonc', 'package.json', 'package-lock.json', 'docs/MAPA-CODIGO.md', 'docs/GOOGLE-LOGIN.md']
EXCLUIR_PARTES = {'node_modules', '.git', '.wrangler', '.dev-data', 'auditoria-saida', '__pycache__'}
EXCLUIR_EXT = ('.pdf', '.docx', '.jpg', '.jpeg', '.heic', '.zip', '.log')
PUBLICO_OK_JPG = {'public/logo/horus-completo.jpg'}   # logotipo da marca (não é documento de cliente)
# trocas para não levar identificadores da conta real
TROCAS = [
    (re.compile(r'controle-juridico\.[a-z0-9-]+\.workers\.dev'), 'controle-juridico.exemplo.workers.dev'),
    (re.compile(r'"database_id":\s*"[0-9a-f-]{36}"'), '"database_id": "00000000-0000-0000-0000-000000000000"'),
]
# o que NÃO pode aparecer no pacote (se aparecer, o empacotamento falha)
PROIBIDO = [re.compile(p, re.I) for p in [r'hygorlima', r'yevhentiurin', r'@gmail\.com', r'BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY', r'sk-ant-[A-Za-z0-9]', r'AKIA[0-9A-Z]{16}', r'xox[bp]-[0-9A-Za-z-]{10,}', r'client_secret"\s*:\s*"[^"]{8,}']]

def ok_arquivo(rel):
    if rel == 'auditoria/empacotar.py': return False   # contém os padrões proibidos; o auditor não precisa dele
    partes = set(rel.split('/'))
    if partes & EXCLUIR_PARTES: return False
    if rel.lower().endswith(EXCLUIR_EXT) and rel not in PUBLICO_OK_JPG: return False
    return True

entradas = []
for d in INCLUIR_DIRS:
    for base, dirs, files in os.walk(os.path.join(RAIZ, d)):
        dirs[:] = [x for x in dirs if x not in EXCLUIR_PARTES]
        for f in files:
            rel = os.path.relpath(os.path.join(base, f), RAIZ).replace(os.sep, '/')
            if ok_arquivo(rel): entradas.append(rel)
entradas += [a for a in INCLUIR_ARQ if os.path.exists(os.path.join(RAIZ, a))]
entradas = sorted(set(entradas))

problemas = []; tam = 0
with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for rel in entradas:
        dados = open(os.path.join(RAIZ, rel), 'rb').read()
        if rel.endswith(('.js', '.mjs', '.py', '.html', '.json', '.jsonc', '.md', '.sql', '.css', '.webmanifest', '.txt', '.sh')) and b'\0' not in dados[:4096]:
            t = dados.decode('utf-8', 'ignore')
            for rx, novo in TROCAS: t = rx.sub(novo, t)
            for rx in PROIBIDO:
                m = rx.search(t)
                if m: problemas.append((rel, m.group(0)[:40]))
            dados = t.encode('utf-8')
        z.writestr('horus-auditoria/' + rel, dados); tam += len(dados)

if problemas:
    os.remove(ZIP)
    print('PACOTE RECUSADO: apareceu conteúdo proibido:'); [print('  ', a, '->', b) for a, b in problemas[:20]]; sys.exit(1)
open(os.path.join(SAIDA, 'horus-auditoria-lista.txt'), 'w').write('\n'.join(entradas) + '\n')
print('Pacote: %s (%.1f MB; %d arquivos de código; sem segredos, e-mails reais, PDFs/fotos de documentos nem docs internos)' % (ZIP, os.path.getsize(ZIP) / 1e6, len(entradas)))

# telas de exemplo (já geradas com dados inventados) em um 2º zip, para não pesar o pacote de código
gal = os.path.join(EXEMPLO, 'galeria.html'); tel = os.path.join(EXEMPLO, 'telas')
if os.path.exists(gal) and os.path.isdir(tel):
    ZIP2 = os.path.join(SAIDA, 'horus-telas-exemplo.zip')
    with zipfile.ZipFile(ZIP2, 'w', zipfile.ZIP_STORED) as z:
        for nome in ['galeria.html', 'manifesto.json', 'RESUMO.md']:
            p = os.path.join(EXEMPLO, nome)
            if os.path.exists(p): z.write(p, 'horus-telas-exemplo/' + nome)
        for f in sorted(os.listdir(tel)):
            if f.endswith('.jpg'): z.write(os.path.join(tel, f), 'horus-telas-exemplo/telas/' + f)
    print('Telas de exemplo: %s (%.1f MB)' % (ZIP2, os.path.getsize(ZIP2) / 1e6))
