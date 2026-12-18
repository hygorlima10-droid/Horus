#!/usr/bin/env python3
"""Gera o .zip do teste para Windows (sem node_modules, sem certificado). Uso: python3 empacotar-windows.py [pasta-de-saida]"""
import sys, zipfile, os
aqui = os.path.dirname(os.path.abspath(__file__))
saida = os.path.join(sys.argv[1] if len(sys.argv) > 1 else aqui, 'Horus-teste-nota-fiscal.zip')
itens = [('windows/INICIAR-TESTE.bat', 'INICIAR-TESTE.bat'), ('windows/LEIA-ME-WINDOWS.txt', 'LEIA-ME.txt'), ('windows/dados-teste.json', 'dados-teste.json'),
         ('package.json', 'package.json'), ('package-lock.json', 'package-lock.json'), ('dps.mjs', 'dps.mjs'), ('assinar.mjs', 'assinar.mjs'), ('certificado.mjs', 'certificado.mjs'), ('enviar.mjs', 'enviar.mjs')]
with zipfile.ZipFile(saida, 'w', zipfile.ZIP_DEFLATED) as z:
    for orig, dest in itens: z.write(os.path.join(aqui, orig), 'Horus-teste-nota-fiscal/' + dest)
print(saida)
