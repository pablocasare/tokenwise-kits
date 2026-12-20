// POST /api/blueprint/capture-order { orderID } -> { downloadUrl } once PayPal confirms payment.
import { PRODUCT } from "../../../lib/product.js";
import { captureOrder, checkPaid, isConfigured, validOrderId } from "../../../lib/paypal.js";
import { signToken } from "../../../lib/token.js";
import { json } from "../../../lib/http.js";

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env) || !env.DOWNLOAD_SECRET) return json({ error: "Checkout is not available right now." }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Bad request" }, 400); }
  const orderId = body && body.orderID;
  if (!validOrderId(orderId)) return json({ error: "Bad request" }, 400);

  let order;
  try {
    order = await captureOrder(env, orderId);
  } catch (e) {
    console.error("capture-order", orderId, e.status, JSON.stringify(e.details || e.message));
    const declined = e.details && e.details.details && e.details.details[0] && e.details.details[0].issue === "INSTRUMENT_DECLINED";
    if (declined) return json({ error: "Your payment method was declined. Please try another one.", retry: true }, 402);
    return json({ error: "We couldn't confirm the payment. You have not been charged twice; contact TokenWise with your PayPal receipt if money was taken." }, 502);
  }

  const result = checkPaid(order, env);
  if (result.pending) {
    return json({ error: "PayPal is still processing this payment. Your download will be sent once it clears; contact TokenWise with your PayPal receipt.", pending: true }, 202);
  }
  if (!result.paid) {
    console.error("capture-order not paid", orderId, result.reason);
    return json({ error: "Payment not confirmed." }, 402);
  }
  const token = await signToken(env.DOWNLOAD_SECRET, orderId, PRODUCT.linkHours);
  console.log("blueprint sale", orderId, result.captureId);
  return json({ downloadUrl: "/api/blueprint/download?token=" + encodeURIComponent(token), hours: PRODUCT.linkHours });
}
