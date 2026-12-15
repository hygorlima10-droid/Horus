#!/usr/bin/env python3
"""Gera o .zip do atalho que envia o certificado A1 ao cofre da Cloudflare (sem node_modules, sem certificado). Uso: python3 empacotar-cofre.py [pasta-de-saida]"""
import sys, zipfile, os
aqui = os.path.dirname(os.path.abspath(__file__))
saida = os.path.join(sys.argv[1] if len(sys.argv) > 1 else aqui, 'Horus-cofre-certificado.zip')
itens = ['ENVIAR-CERTIFICADO-AO-COFRE.bat', 'LEIA-ME.txt', 'package.json', 'cofre.mjs', 'certificado.mjs']
with zipfile.ZipFile(saida, 'w', zipfile.ZIP_DEFLATED) as z:
    for n in itens: z.write(os.path.join(aqui, 'cofre', n), 'Horus-cofre-certificado/' + n)
print(saida)
