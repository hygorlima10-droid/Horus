# Entrar com o Google no Horus (passo a passo, gratuito)

O botão "Continuar com o Google" só aparece depois de você cadastrar duas chaves no Cloudflare. Sem elas, a tela de entrada fica como antes (e-mail e senha).
Quem pode entrar: só quem já tem acesso (o e-mail do Google precisa ser o mesmo do cadastro) e quem recebeu convite (o e-mail do Google precisa ser o do convite). A Apple ficou de fora por exigir conta de desenvolvedor paga.

## 1. Criar a credencial no Google (uma vez)
1. Abra https://console.cloud.google.com e entre com a sua conta Google. Crie um projeto (ex.: "Horus").
2. Menu › **APIs e serviços › Tela de permissão OAuth**: tipo **Externo**; nome do app "Horus"; e-mail de suporte (o seu). Nas permissões, deixe só as básicas (openid e e-mail). Clique em **Publicar app** (assim qualquer conta convidada consegue entrar; para essas permissões básicas o Google não pede verificação).
3. **APIs e serviços › Credenciais › Criar credenciais › ID do cliente OAuth › Aplicativo da Web**.
4. Em **URIs de redirecionamento autorizados**, coloque exatamente: `https://SEU-ENDERECO-DO-HORUS/auth/google/retorno` (o mesmo endereço que você usa para abrir o app).
5. Copie o **ID do cliente** e a **chave secreta do cliente**.

## 2. Guardar as chaves no Cloudflare
No terminal, na pasta do projeto:
```
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler deploy
```
(cole cada valor quando o comando pedir). Pronto: a tela de entrada passa a mostrar o botão do Google.

## Como funciona
- Quem já tem acesso: toca em Continuar com o Google; se o e-mail da conta Google for o do cadastro, entra. Na primeira vez o Horus guarda o identificador fixo da conta Google naquele acesso; depois, só essa conta Google entra por ele.
- Convite: a página do convite oferece "Continuar com o Google" ou "Criar com e-mail e senha". Pelo Google, o acesso nasce sem senha (a pessoa pode criar uma depois em Configurações › Segurança).
- Segurança: confere o estado da conversa, o código de uso único (PKCE), o destinatário, a validade, o e-mail verificado pelo Google; 5 recusas seguidas bloqueiam o aparelho por 15 minutos; tudo entra no registro de acessos.
- Código: `src/google.js` (conferências), `src/acesso.js` (`googleIniciar`, `googleRetorno`, `criarUsuarioDoConvite`), `src/paginas.js` (botões). Testes: `login-google`, `login-google-tela` (grupo `login-google`).
