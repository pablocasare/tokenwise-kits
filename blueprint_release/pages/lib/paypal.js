// Minimal PayPal Orders v2 client for Cloudflare Pages Functions.
// Env: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET (secret), PAYPAL_ENV ("sandbox" | "live"),
//      optional PAYPAL_MERCHANT_ID (payer must have paid this merchant).
import { PRODUCT } from "./product.js";

const API = { sandbox: "https://api-m.sandbox.paypal.com", live: "https://api-m.paypal.com" };

export function apiBase(env) { return env.PAYPAL_ENV === "live" ? API.live : API.sandbox; }

export function isConfigured(env) {
  return Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET && (env.PAYPAL_ENV === "live" || env.PAYPAL_ENV === "sandbox"));
}

export class PayPalError extends Error {
  constructor(message, status, details) { super(message); this.status = status; this.details = details; }
}

async function accessToken(env, fetchImpl) {
  const res = await fetchImpl(apiBase(env) + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_CLIENT_SECRET),
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });
  if (!res.ok) throw new PayPalError("PayPal auth failed", res.status);
  const j = await res.json();
  return j.access_token;
}

async function call(env, fetchImpl, method, path, body, extraHeaders) {
  const token = await accessToken(env, fetchImpl);
  const res = await fetchImpl(apiBase(env) + path, {
    method,
    headers: Object.assign({ Authorization: "Bearer " + token, "Content-Type": "application/json" }, extraHeaders || {}),
    body: body ? JSON.stringify(body) : undefined
  });
  let json = null;
  try { json = await res.json(); } catch (e) { json = null; }
  return { status: res.status, ok: res.ok, json };
}

export function orderBody() {
  const money = { currency_code: PRODUCT.currency, value: PRODUCT.price };
  return {
    intent: "CAPTURE",
    purchase_units: [{
      reference_id: PRODUCT.sku,
      custom_id: PRODUCT.sku,
      description: PRODUCT.description,
      soft_descriptor: "TOKENWISE",
      amount: Object.assign({}, money, { breakdown: { item_total: money } }),
      items: [{ name: PRODUCT.name, sku: PRODUCT.sku, quantity: "1", category: "DIGITAL_GOODS", unit_amount: money }]
    }],
    payment_source: {
      paypal: {
        experience_context: {
          brand_name: PRODUCT.brand,
          shipping_preference: "NO_SHIPPING",
          user_action: "PAY_NOW"
        }
      }
    }
  };
}

export async function createOrder(env, fetchImpl = fetch) {
  const r = await call(env, fetchImpl, "POST", "/v2/checkout/orders", orderBody());
  if (!r.ok || !r.json || !r.json.id) throw new PayPalError("Could not create order", r.status, r.json);
  return r.json;
}

export function validOrderId(id) { return typeof id === "string" && /^[A-Z0-9]{8,40}$/.test(id); }

// Captures the order (idempotent). If it was already captured, reads it back instead.
export async function captureOrder(env, orderId, fetchImpl = fetch) {
  if (!validOrderId(orderId)) throw new PayPalError("Invalid order id", 400);
  const r = await call(env, fetchImpl, "POST", "/v2/checkout/orders/" + orderId + "/capture", null,
    { "PayPal-Request-Id": "tw-capture-" + orderId });
  if (r.ok) return r.json;
  const issue = r.json && r.json.details && r.json.details[0] && r.json.details[0].issue;
  if (r.status === 422 && issue === "ORDER_ALREADY_CAPTURED") {
    const g = await call(env, fetchImpl, "GET", "/v2/checkout/orders/" + orderId);
    if (g.ok) return g.json;
  }
  throw new PayPalError("Capture failed" + (issue ? ": " + issue : ""), r.status, r.json);
}

// Returns { paid: true, captureId } only for a completed $15.00 USD Blueprint capture.
// Returns { paid: false, pending: true } when PayPal holds the payment (e.g. under review).
export function checkPaid(order, env) {
  const no = (reason) => ({ paid: false, reason });
  if (!order || order.status !== "COMPLETED") {
    const c0 = order && order.purchase_units && order.purchase_units[0] && order.purchase_units[0].payments &&
      order.purchase_units[0].payments.captures && order.purchase_units[0].payments.captures[0];
    if (c0 && c0.status === "PENDING") return { paid: false, pending: true, reason: "pending" };
    return no("order not completed");
  }
  const pu = (order.purchase_units || []).find((u) => u.reference_id === PRODUCT.sku);
  if (!pu) return no("wrong product");
  if (env.PAYPAL_MERCHANT_ID && (!pu.payee || pu.payee.merchant_id !== env.PAYPAL_MERCHANT_ID)) return no("wrong payee");
  const captures = (pu.payments && pu.payments.captures) || [];
  const cap = captures.find((c) => c.status === "COMPLETED");
  if (!cap) {
    if (captures.some((c) => c.status === "PENDING")) return { paid: false, pending: true, reason: "pending" };
    return no("no completed capture");
  }
  if (!cap.amount || cap.amount.currency_code !== PRODUCT.currency || cap.amount.value !== PRODUCT.price) return no("wrong amount");
  return { paid: true, captureId: cap.id };
}
