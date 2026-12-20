// node --test test/test_checkout.js   (Node 18+; uses global fetch types, Web Crypto, Response)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PRODUCT } from "../pages/lib/product.js";
import { orderBody, checkPaid, apiBase } from "../pages/lib/paypal.js";
import { signToken, verifyToken } from "../pages/lib/token.js";
import * as config from "../pages/functions/api/blueprint/config.js";
import * as create from "../pages/functions/api/blueprint/create-order.js";
import * as capture from "../pages/functions/api/blueprint/capture-order.js";
import * as download from "../pages/functions/api/blueprint/download.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SECRET = "test-secret-0123456789-abcdefghijklmnop";
const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);

function env(extra) {
  return Object.assign({
    PAYPAL_CLIENT_ID: "client-id", PAYPAL_CLIENT_SECRET: "client-secret", PAYPAL_ENV: "sandbox",
    DOWNLOAD_SECRET: SECRET,
    BLUEPRINT_FILES: { get: async (k) => (k === PRODUCT.file ? { body: ZIP } : null) }
  }, extra || {});
}

function completedOrder(o) {
  o = o || {};
  return {
    id: "5O190127TN364715T", status: o.status || "COMPLETED",
    purchase_units: [{
      reference_id: o.ref || "TW-BLUEPRINT",
      payee: { merchant_id: o.merchant || "MERCHANT1" },
      payments: { captures: [{ id: "CAP1", status: o.capStatus || "COMPLETED", amount: { currency_code: o.cur || "USD", value: o.value || "15.00" } }] }
    }]
  };
}

// Fake PayPal: records calls; responses configurable per test.
function installFetch(handlers) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith("/v1/oauth2/token")) return new Response(JSON.stringify({ access_token: "AT" }), { status: 200 });
    for (const [re, fn] of handlers) if (re.test(url)) { const [status, body] = fn(url, init); return new Response(JSON.stringify(body), { status }); }
    return new Response("{}", { status: 404 });
  };
  return calls;
}

const req = (url, body) => new Request("https://tokenwisemusic.com" + url, body === undefined ? {} : { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const read = async (res) => ({ status: res.status, body: await res.json() });

test("order body: fixed $15.00 USD, TokenWise brand, digital goods, no shipping", () => {
  const b = orderBody();
  const pu = b.purchase_units[0];
  assert.equal(b.intent, "CAPTURE");
  assert.deepEqual(pu.amount, { currency_code: "USD", value: "15.00", breakdown: { item_total: { currency_code: "USD", value: "15.00" } } });
  assert.equal(pu.items[0].category, "DIGITAL_GOODS");
  assert.equal(b.payment_source.paypal.experience_context.brand_name, "TokenWise");
  assert.equal(b.payment_source.paypal.experience_context.shipping_preference, "NO_SHIPPING");
  assert.equal(PRODUCT.price, "15.00");
});

test("sandbox vs live API host", () => {
  assert.equal(apiBase({ PAYPAL_ENV: "sandbox" }), "https://api-m.sandbox.paypal.com");
  assert.equal(apiBase({ PAYPAL_ENV: "live" }), "https://api-m.paypal.com");
  assert.equal(apiBase({}), "https://api-m.sandbox.paypal.com", "defaults to sandbox, never live by accident");
});

test("config: 503 until PayPal, secret and R2 are all set; never exposes the secret", async () => {
  assert.equal((await config.onRequestGet({ env: {} })).status, 503);
  assert.equal((await config.onRequestGet({ env: env({ BLUEPRINT_FILES: undefined }) })).status, 503);
  const r = await read(await config.onRequestGet({ env: env() }));
  assert.equal(r.status, 200);
  assert.equal(r.body.clientId, "client-id");
  assert.equal(r.body.seller, "TokenWise");
  assert.ok(!JSON.stringify(r.body).includes("client-secret") && !JSON.stringify(r.body).includes(SECRET));
});

test("create-order: server sets the amount, ignoring anything the browser sends", async () => {
  const calls = installFetch([[/\/v2\/checkout\/orders$/, () => [201, { id: "ORDER123ABC" }]]]);
  const r = await read(await create.onRequestPost({ request: req("/api/blueprint/create-order", { amount: "0.01" }), env: env() }));
  assert.deepEqual(r.body, { id: "ORDER123ABC" });
  const sent = JSON.parse(calls.find((c) => c.url.endsWith("/v2/checkout/orders")).init.body);
  assert.equal(sent.purchase_units[0].amount.value, "15.00");
  assert.equal((await create.onRequestPost({ request: req("/x", {}), env: {} })).status, 503);
});

test("capture: completed $15 payment returns a working download link", async () => {
  const calls = installFetch([[/\/capture$/, () => [201, completedOrder()]]]);
  const r = await read(await capture.onRequestPost({ request: req("/api/blueprint/capture-order", { orderID: "5O190127TN364715T" }), env: env() }));
  assert.equal(r.status, 200);
  assert.match(r.body.downloadUrl, /^\/api\/blueprint\/download\?token=/);
  const capCall = calls.find((c) => c.url.endsWith("/capture"));
  assert.equal(capCall.init.headers["PayPal-Request-Id"], "tw-capture-5O190127TN364715T", "idempotent capture");

  const dl = await download.onRequestGet({ request: req(r.body.downloadUrl), env: env() });
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get("Content-Type"), "application/zip");
  assert.match(dl.headers.get("Content-Disposition"), /attachment; filename="TokenWise_Blueprint.zip"/);
  assert.match(dl.headers.get("Cache-Control"), /no-store/);
  assert.deepEqual(new Uint8Array(await dl.arrayBuffer()), ZIP);
});

test("capture: wrong amount, currency, product or payee -> no link", async () => {
  for (const o of [{ value: "1.00" }, { cur: "EUR" }, { ref: "OTHER" }, { status: "APPROVED", capStatus: "DECLINED" }]) {
    installFetch([[/\/capture$/, () => [201, completedOrder(o)]]]);
    const r = await read(await capture.onRequestPost({ request: req("/c", { orderID: "ABCDEFGH12" }), env: env() }));
    assert.equal(r.status, 402, JSON.stringify(o));
    assert.equal(r.body.downloadUrl, undefined);
  }
  installFetch([[/\/capture$/, () => [201, completedOrder({ merchant: "SOMEONEELSE" })]]]);
  const r = await read(await capture.onRequestPost({ request: req("/c", { orderID: "ABCDEFGH12" }), env: env({ PAYPAL_MERCHANT_ID: "MERCHANT1" }) }));
  assert.equal(r.status, 402);
});

test("capture: pending payment -> 202, no link yet", async () => {
  installFetch([[/\/capture$/, () => [201, completedOrder({ status: "COMPLETED", capStatus: "PENDING" })]]]);
  const r = await read(await capture.onRequestPost({ request: req("/c", { orderID: "ABCDEFGH12" }), env: env() }));
  assert.equal(r.status, 202);
  assert.equal(r.body.pending, true);
  assert.equal(r.body.downloadUrl, undefined);
});

test("capture: already captured (e.g. page reload) reads the order back", async () => {
  installFetch([
    [/\/capture$/, () => [422, { name: "UNPROCESSABLE_ENTITY", details: [{ issue: "ORDER_ALREADY_CAPTURED" }] }]],
    [/\/v2\/checkout\/orders\/ABCDEFGH12$/, () => [200, completedOrder()]]
  ]);
  const r = await read(await capture.onRequestPost({ request: req("/c", { orderID: "ABCDEFGH12" }), env: env() }));
  assert.ok(r.body.downloadUrl);
});

test("capture: declined card asks to retry; bad input rejected", async () => {
  installFetch([[/\/capture$/, () => [422, { details: [{ issue: "INSTRUMENT_DECLINED" }] }]]]);
  const r = await read(await capture.onRequestPost({ request: req("/c", { orderID: "ABCDEFGH12" }), env: env() }));
  assert.equal(r.status, 402); assert.equal(r.body.retry, true);
  assert.equal((await capture.onRequestPost({ request: req("/c", { orderID: "../../x" }), env: env() })).status, 400);
  assert.equal((await capture.onRequestPost({ request: req("/c", "not json"), env: env() })).status, 400);
});

test("download: missing, forged, tampered or expired tokens get nothing", async () => {
  const e = env();
  const get = (q) => download.onRequestGet({ request: req("/api/blueprint/download" + q), env: e });
  assert.equal((await get("")).status, 403);
  assert.equal((await get("?token=abc.def")).status, 403);
  const good = await signToken(SECRET, "ORDER123ABC", 72);
  const [p, s] = good.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ o: "X", exp: 9999999999 })).toString("base64url");
  assert.equal((await get("?token=" + forgedPayload + "." + s)).status, 403);
  assert.equal((await get("?token=" + (await signToken("another-secret-0123456789-abcdefghijkl", "O", 72)))).status, 403);
  const old = await signToken(SECRET, "ORDER123ABC", 72, Date.now() - 73 * 3600 * 1000);
  assert.equal((await get("?token=" + old)).status, 403);
  assert.equal((await get("?token=" + good)).status, 200);
  assert.ok(p.length > 0);
});

test("download: R2 object missing -> 503, not a crash", async () => {
  const t = await signToken(SECRET, "ORDER123ABC", 72);
  const r = await download.onRequestGet({ request: req("/d?token=" + t), env: env({ BLUEPRINT_FILES: { get: async () => null } }) });
  assert.equal(r.status, 503);
});

test("token: payload carries order id and expiry", async () => {
  const t = await signToken(SECRET, "ORDERXYZ123", 1, 1_000_000_000_000);
  const p = await verifyToken(SECRET, t, 1_000_000_000_000 + 30 * 60 * 1000);
  assert.equal(p.o, "ORDERXYZ123");
  assert.equal(await verifyToken(SECRET, t, 1_000_000_000_000 + 2 * 3600 * 1000), null);
  await assert.rejects(() => signToken("short", "O", 1), /DOWNLOAD_SECRET/);
});

test("paid file is not in the public site folder or committed anywhere in pages/", () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
  const files = walk(path.join(ROOT, "pages"));
  assert.ok(!files.some((f) => /\.(zip|amxd)$/i.test(f) || f.endsWith("blueprint.js")), files.join("\n"));
});

test("page: $15, Ableton Live 11 & 12 with Max for Live, sold by TokenWise, no FL Studio, no personal name", () => {
  const html = fs.readFileSync(path.join(ROOT, "pages", "public", "blueprint", "index.html"), "utf8");
  assert.match(html, /\$15/);
  assert.match(html, /Ableton Live 11 &amp; 12/);
  assert.match(html, /Max for Live/);
  assert.match(html, /Sold by TokenWise/);
  assert.ok(!/FL Studio/i.test(html));
  assert.ok(!/Pablo/i.test(html));
  assert.ok(!/client-secret|DOWNLOAD_SECRET|PAYPAL_CLIENT_SECRET/.test(html));
});
