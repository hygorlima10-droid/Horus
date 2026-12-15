# Protótipo da emissão de NFS-e (Fase 2) — isolado do Horus

**Não faz parte do app.** Nada aqui é carregado pelo Horus nem vai para o servidor. Serve para provar, antes de mexer no app (Fase 3), que dá para: montar a nota (DPS), validar no esquema oficial, assinar digitalmente e enviar ao **ambiente de testes do governo** (produção restrita da NFS-e Nacional).

## O que já está provado (offline, `node teste-offline.mjs`)
- Monta a DPS no leiaute 1.02 (Simples Nacional ME/EPP, ISS pelo Simples, serviço 171401 Advocacia, Morrinhos-GO, tomador CPF ou CNPJ) e **ela passa na validação do esquema oficial** (XSD do governo, via `xmllint`).
- Assina com XMLDSig (RSA-SHA256, SHA-256, C14N 1.0, enveloped) e a assinatura confere; alterar qualquer valor depois de assinar a invalida.
- Lê o certificado A1 (`.pfx`) só na memória, com a senha vinda de variável de ambiente.
- O caminho de envio (POST JSON com a DPS compactada, certificado de cliente na conexão) funciona contra um servidor falso local.

## O que ainda NÃO está provado (precisa do governo)
- Enviar de verdade ao ambiente de testes: falta um **certificado digital** (o próprio A1 do CNPJ serve; o ambiente de testes aceita certificado real com dados fictícios) e a rede liberar o endereço da Sefin de testes.
- Confirmar no Swagger oficial: endereço exato (`NFSE_URL`), nome do campo do envelope (`dpsXmlGZipB64`), algoritmos de assinatura exigidos, `cTribMun` de Morrinhos, e a regra de retenção do ISS quando o tomador é o Murilo (PJ).

## Para o proprietário (Windows): um clique
Gerar o pacote: `python3 prototipo-nfse/empacotar-windows.py`. O zip leva o atalho `INICIAR-TESTE.bat` e o `LEIA-ME.txt` com o passo a passo em português simples.

## Como rodar (para quem entende de computador)
```
cd prototipo-nfse && npm install
node teste-offline.mjs                     # tudo offline, com certificado de teste gerado na hora
node enviar.mjs exemplo-dados.json         # gera a DPS (sem assinar); nada vai ao governo
NFSE_PFX=/caminho/cert.pfx NFSE_PFX_SENHA=... node enviar.mjs dados.json --enviar   # só quando houver certificado
```

## Regras de segurança
- **Certificado e senha nunca entram no chat, no repositório nem em documento.** O `.gitignore` desta pasta bloqueia `.pfx`, `.p12`, `.pem`, `.key`, `.crt` e `saida/`.
- Só fala com o ambiente de testes (`tpAmb = 2` fixo). A produção só entra na Fase 3, com a trava e o aval do proprietário.
- Dados de exemplo são inventados (CNPJs/CPF válidos de exemplo, nenhum real).
