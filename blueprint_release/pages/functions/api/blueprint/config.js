// GET /api/blueprint/config -> public checkout settings (client id is public by design).
import { PRODUCT } from "../../../lib/product.js";
import { isConfigured } from "../../../lib/paypal.js";
import { json } from "../../../lib/http.js";

export async function onRequestGet({ env }) {
  if (!isConfigured(env) || !env.BLUEPRINT_FILES || !env.DOWNLOAD_SECRET) {
    return json({ available: false }, 503);
  }
  return json({ available: true, clientId: env.PAYPAL_CLIENT_ID, env: env.PAYPAL_ENV,
    price: PRODUCT.price, currency: PRODUCT.currency, name: PRODUCT.name, seller: PRODUCT.brand });
}
