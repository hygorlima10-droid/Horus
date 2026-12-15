# Emissão de NFS-e pelo Horus — certificado A1, cofre e ambiente (Fase 3)

Só o proprietário usa. Código: `src/nfse.js` (rotas `/api/nfse/*`), `src/nfse/` (DPS, assinatura, cofre cifrado, envio), tela em `cliente/notas-fiscais.js` (aba Dados › "Emitir pelo Horus", ficha do recebimento, aba Avulsas).

## Como funciona
1. O dono escolhe o `.pfx` (A1 do CNPJ) e digita a senha em Notas fiscais › Dados. O Worker abre o arquivo, guarda **só a chave privada e o certificado, cifrados** (AES-GCM, chave derivada por PBKDF2 do segredo `NFSE_CHAVE_MESTRA`) na coleção reservada `_nfse` (fora do backup e de `/api/db`). A senha do `.pfx` não é guardada.
2. Ao emitir, o Worker monta a DPS (leiaute 1.02), assina em XMLDSig (WebCrypto; `src/nfse/xmldsig.js`, igual ao perfil que o governo aceitou no protótipo), compacta (gzip+base64) e envia ao Sefin Nacional.
3. O governo exige o certificado também na **conexão** (mTLS). O Worker só consegue isso por um *binding* de certificado da Cloudflare (`NFSE_CERT`), criado uma vez por certificado com o atalho `prototipo-nfse/cofre` (zip `Horus-cofre-certificado.zip`, gerado por `python3 prototipo-nfse/empacotar-cofre.py`).
4. Resultado gravado em `notasFiscais/<id>`: ambiente de **testes** = `status: 'teste'` (não vale; o recebimento continua "sem nota"); **produção** = `status: 'emitida'` (tira o aviso). Guarda número, chave, XML compactado (`xmlGz`), nDPS, tomador.

## Passos de preparo (uma vez; o A1 vale 1 ano → repetir 2 e 3 na renovação)
1. Painel da Cloudflare › Workers › controle-juridico › Settings › Variables and Secrets: criar o **segredo** `NFSE_CHAVE_MESTRA` (frase longa, ≥ 16 caracteres, guardada no gerenciador de senhas; se mudar, o certificado guardado deixa de abrir e precisa ser enviado de novo).
2. Rodar o atalho do cofre no Windows; ele mostra um **código** (não é segredo).
3. Acrescentar o código em `wrangler.jsonc` (`mtls_certificates`, binding `NFSE_CERT`) e fazer o deploy.
4. Em Dados: preencher CNPJ e alíquota, enviar o `.pfx` ao Horus, conferir os 4 itens ✓.
5. Testar no ambiente de **testes** (padrão). Só depois mudar para "Valendo de verdade" (exige digitar `PRODUCAO`).

## Cuidados
- Teste automático nunca fala com o governo: `AMBIENTE=teste` + `NFSE_URL_FALSA` (só vale com AMBIENTE=teste).
- Risco a confirmar na 1ª emissão real: a Cloudflare devolve erro 520 se o servidor do governo estiver atrás da própria Cloudflare (mTLS de Worker não funciona com zona proxiada). Os servidores consultados respondiam como IIS, então é improvável.
- Fora desta fase: cancelamento por evento, DANFSe (PDF), certificado A3 (só por programa local), vários advogados com certificados próprios, aba única de notas (Fase 4).
