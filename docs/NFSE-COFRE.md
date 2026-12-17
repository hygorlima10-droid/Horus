# Emissão de NFS-e pelo Horus — certificado A1, senha por nota e ambiente (Fase 3)

Usam o proprietário e cada advogado com a caixa **Notas fiscais** (`notas.emitir`, já marcada por padrão nos advogados; o proprietário desmarca por pessoa em Configurações › Usuários). **Cada um tem o seu cofre**, como nas Finanças: certificado A1, contador de DPS, diário de tentativas e notas ficam em `_nfse@<id>` e `notasFiscais@<id>` (o do proprietário continua em `_nfse` e `notasFiscais`); ninguém lê o do outro, nem o proprietário pelo app, e os cofres ficam fora do backup. Cada advogado emite com o CNPJ e o A1 da PJ dele (Notas fiscais › Dados). O *binding* mTLS da Cloudflare (plano B) é só do proprietário. Código: `src/nfse.js` (rotas `/api/nfse/*`), `src/nfse/` (`dps`, `xmldsig`, `cofre`, `emitir`, `tls`), tela em `cliente/notas-fiscais.js` (aba Dados › "Emitir pelo Horus", ficha do recebimento, aba Avulsas).

## Como funciona (jeito A, decidido em 15/12)
1. Em Notas fiscais › Dados o dono escolhe o `.pfx` (A1 do CNPJ) e digita a senha **uma vez**, só para o Horus conferir e ler o titular. O arquivo é guardado como veio (já é protegido pela própria senha, PKCS#12) na coleção reservada `_nfse` (fora do backup e de `/api/db`). **A senha nunca é guardada.**
2. A **cada nota** o dono digita a senha na tela "Conferir e emitir". O Worker abre o arquivo na memória, monta a DPS (leiaute 1.02), assina em XMLDSig (WebCrypto), compacta (gzip+base64) e envia ao Sefin Nacional; depois esquece a chave. Senha errada → nada é gasto (nem número de DPS).
3. O governo exige o certificado também na **conexão** (mTLS). O `fetch()` do Worker não envia certificado de cliente, então `src/nfse/tls.js` faz a conversa TLS 1.2 por conta própria sobre `connect()` de `cloudflare:sockets`: ECDHE (P-256) + AES-GCM, certificado de cliente RSA, tudo pelo WebCrypto nativo (o `forge.tls` só fala TLS 1.0/1.1, por isso não serve). Confiança no servidor: confere nome (SAN/CN, curinga de 1 nível), validade, ligação entre os certificados da cadeia e **fixa a identidade** (SHA-256 da chave do topo da cadeia) em `_nfse/pins` na primeira conexão (TOFU). Se o governo trocar o certificado do site, o Horus recusa; o botão "Esquecer a identidade do governo" (Dados) libera.
4. Resultado gravado em `notasFiscais/<id>`: ambiente de **testes** = `status: 'teste'` (não vale; o recebimento continua "sem nota"); **produção** = `status: 'emitida'` (tira o aviso). Guarda número, chave, XML compactado (`xmlGz`), nDPS, tomador.

## Plano B (só se o governo recusar a conversa TLS própria)
Sintoma: erro "handshake_failure"/"o governo não aceitou a forma de conversa" na 1ª nota de teste. Plano B = *binding* de certificado da Cloudflare: atalho `prototipo-nfse/cofre` (zip por `prototipo-nfse/empacotar-cofre.py`) envia o certificado ao cofre da Cloudflare e mostra um código; acrescentar em `wrangler.jsonc` `"mtls_certificates": [{ "binding": "NFSE_CERT", "certificate_id": "<código>" }]` e fazer deploy. O `enviador` em `src/nfse.js` prefere o binding quando ele existe. (Aí a senha por nota continua valendo para assinar a DPS.)

## Preparo (uma vez; o A1 vale 1 ano → enviar o novo arquivo na renovação)
1. Em Dados: preencher CNPJ e alíquota, enviar o `.pfx`, conferir os itens ✓.
2. Testar no ambiente de **testes** (padrão). Só depois mudar para "Valendo de verdade" (exige digitar `PRODUCAO`).

## Cuidados
- Teste automático nunca fala com o governo: `AMBIENTE=teste` + `NFSE_URL_FALSA` (só vale com AMBIENTE=teste). O cliente TLS é testado contra um servidor TLS local que exige certificado de cliente (`test/nfse-tls.test.mjs`).
- Riscos a confirmar na 1ª emissão real: (a) o governo aceitar TLS 1.2 com ECDHE_RSA + AES-GCM e certificado de servidor RSA (se só aceitar TLS 1.3 ou certificado ECDSA, usar o plano B); (b) CPU: abrir o .pfx (PBKDF2/3DES em JS) e o handshake gastam algumas centenas de ms por nota — exige Workers plano pago (limite de CPU de 30 s; o gratuito só dá 10 ms).
- Fora desta fase: cancelamento por evento, DANFSe (PDF), certificado A3 (só por programa local), vários advogados com certificados próprios, aba única de notas (Fase 4).
