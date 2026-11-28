// Short-lived signed download tokens (Web Crypto, works in Cloudflare Workers and Node 18+).
// A token looks like "<expiry unix seconds>.<signature>". The signature is HMAC-SHA256 of
// "<path>|<expiry>" with DOWNLOAD_SECRET, so a link only works for the file it was made for.

const enc = new TextEncoder();
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

export async function makeToken(secret, path, ttlSeconds = 900) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${await sign(secret, `${path}|${exp}`)}`;
}

export async function checkToken(secret, path, token) {
  const [exp, sig] = String(token || '').split('.');
  if (!secret || !exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  const good = await sign(secret, `${path}|${exp}`);
  if (good.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}
