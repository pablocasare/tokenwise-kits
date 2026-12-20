// Signed, expiring download tokens (HMAC-SHA256, stateless). Env: DOWNLOAD_SECRET (secret).
const enc = new TextEncoder();

function b64url(bytes) {
  let s = "";
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function key(secret) {
  if (!secret || secret.length < 32) throw new Error("DOWNLOAD_SECRET missing or shorter than 32 characters");
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signToken(secret, orderId, hours, now = Date.now()) {
  const payload = b64url(enc.encode(JSON.stringify({ o: orderId, exp: Math.floor(now / 1000) + Math.round(hours * 3600) })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(payload)));
  return payload + "." + b64url(sig);
}

// Returns the payload ({o, exp}) or null.
export async function verifyToken(secret, token, now = Date.now()) {
  if (typeof token !== "string" || token.length > 512) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify("HMAC", await key(secret), fromB64url(parts[1]), enc.encode(parts[0])); } catch (e) { return null; }
  if (!ok) return null;
  let p;
  try { p = JSON.parse(new TextDecoder().decode(fromB64url(parts[0]))); } catch (e) { return null; }
  if (!p || typeof p.exp !== "number" || p.exp * 1000 < now) return null;
  return p;
}
