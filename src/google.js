/* Entrar com o Google (OAuth "authorization code" com PKCE). Só entra quem já tem acesso cadastrado no Horus: o e-mail verificado
   do Google precisa ser o mesmo do cadastro; no primeiro uso guardamos o identificador fixo do Google (sub) naquele usuário.
   Gratuito. Liga com os segredos GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET (sem eles o botão não aparece). */
export const googleAtivo = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth', GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
export const retornoGoogle = (url) => url.origin + '/auth/google/retorno';
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const aleatorio = (n = 24) => b64u(crypto.getRandomValues(new Uint8Array(n)));
export const desafioPkce = async (verificador) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador)));
export async function urlGoogle(env, url, { state, nonce, verificador }) {
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: retornoGoogle(url), response_type: 'code', scope: 'openid email', state, nonce, code_challenge: await desafioPkce(verificador), code_challenge_method: 'S256', prompt: 'select_account' });
  return GOOGLE_AUTH + '?' + q.toString();
}
/* o id_token vem direto do endereço do Google por conexão segura (OpenID Connect, 3.1.3.7): basta conferir o conteúdo, sem a assinatura */
export function lerIdToken(idToken) {
  try { const p = String(idToken).split('.')[1]; return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch (e) { return null; }
}
/* devolve '' se estiver tudo certo, ou o motivo da recusa */
export function conferirIdToken(c, env, nonce, agora = Date.now()) {
  if (!c || typeof c !== 'object') return 'resposta ilegível';
  if (c.iss !== 'https://accounts.google.com' && c.iss !== 'accounts.google.com') return 'emissor inesperado';
  if (c.aud !== env.GOOGLE_CLIENT_ID) return 'destinatário inesperado';
  if (!(Number(c.exp) * 1000 > agora)) return 'expirado';
  if (c.nonce !== nonce) return 'nonce diferente';
  if (!c.sub || !c.email) return 'sem e-mail';
  if (c.email_verified !== true && c.email_verified !== 'true') return 'e-mail não verificado';
  return '';
}
