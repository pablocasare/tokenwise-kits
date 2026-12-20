// POST /api/blueprint/create-order -> { id }. Amount is fixed server-side ($15.00 USD).
import { createOrder, isConfigured } from "../../../lib/paypal.js";
import { json } from "../../../lib/http.js";

export async function onRequestPost({ env }) {
  if (!isConfigured(env)) return json({ error: "Checkout is not available right now." }, 503);
  try {
    const order = await createOrder(env);
    return json({ id: order.id });
  } catch (e) {
    console.error("create-order", e.status, JSON.stringify(e.details || e.message));
    return json({ error: "Could not start checkout. Please try again." }, 502);
  }
}
