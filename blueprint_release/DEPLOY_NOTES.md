# Blueprint paid page: setup notes (prepared, NOT deployed)

Nothing here has been deployed, no payment has been taken, and nobody has been emailed.

## What's here

```
blueprint_release/
  package/README.txt            buyer README that goes in the zip
  tools/make_package.sh         builds out/TokenWise_Blueprint.zip (gitignored; the paid file)
  pages/                        drop-in for the tokenwisemusic.com Cloudflare Pages project
    public/blueprint/index.html   the paid page (replaces the waitlist page at /blueprint/)
    functions/api/blueprint/
      config.js         GET  -> public checkout settings (PayPal client id), 503 until configured
      create-order.js   POST -> creates a PayPal order for $15.00 USD (amount fixed on the server)
      capture-order.js  POST -> captures it, checks COMPLETED + $15.00 USD + right product (+ payee),
                                returns a signed download link valid 72 h
      download.js       GET  -> checks the link's signature and expiry, streams the zip from private R2
    lib/                PayPal client, token signing, product constants (price lives in lib/product.js)
  test/test_checkout.js 14 offline tests (fake PayPal, fake R2)
  wrangler.toml.example
```

How a sale works: buyer clicks the PayPal button → our Function creates a $15 order (brand "TokenWise", no shipping, digital goods) → buyer pays in the PayPal popup → our Function captures the payment and verifies it with PayPal → only then does the page get a download link, signed with a secret and valid for 72 hours → the link streams the zip from a private R2 bucket. The zip is never in the public site folder, so there's no public URL to it.

Merge into the site repo: copy `pages/public/blueprint/index.html` to the site's `blueprint/index.html` (replacing the waitlist page; adapt the nav/footer to the live site), and `pages/functions/` + `pages/lib/` to the **root** of the Pages project (next to the existing `functions/` if there is one; `lib/` must not be inside the build output folder). If the site already has the Undertow PayPal checkout preview, compare and keep one PayPal client.

## What Pablo still needs to provide

**PayPal**
1. A **PayPal Business account** with business / display name **TokenWise** (that name, not a personal name, is what buyers see on the PayPal screen, receipts and card statements). The orders also send `brand_name: "TokenWise"` and soft descriptor `TOKENWISE`.
2. In developer.paypal.com > Apps & Credentials, a REST app, giving:
   - **Sandbox** Client ID + Secret (for the test purchase), plus a sandbox buyer account (created automatically there)
   - **Live** Client ID + Secret (for real sales)
3. Optional: your **PayPal Merchant ID** (Account Settings > Business information). If set as `PAYPAL_MERCHANT_ID`, a capture only counts if it was paid to you.

**Cloudflare** (Pages project for tokenwisemusic.com)
1. R2 > create bucket `tokenwise-blueprint-private`. Leave **public access off** (no r2.dev URL, no custom domain).
2. Upload the zip: `wrangler r2 object put tokenwise-blueprint-private/TokenWise_Blueprint.zip --file out/TokenWise_Blueprint.zip --remote` (or drag it in the dashboard).
3. Pages project > Settings > Bindings: R2 bucket binding `BLUEPRINT_FILES` → `tokenwise-blueprint-private` (Preview and Production).
4. Pages project > Settings > Variables and Secrets:
   - `PAYPAL_ENV` = `sandbox` (Preview) / `live` (Production, only after the sandbox test)
   - `PAYPAL_CLIENT_ID` = client id for that environment
   - `PAYPAL_CLIENT_SECRET` = **secret** (type: Secret)
   - `DOWNLOAD_SECRET` = **secret**, a long random string, e.g. from `openssl rand -hex 32`
   - optional `PAYPAL_MERCHANT_ID`
5. Also: a **support email** to add to the page and README.txt.

Never put the secrets in the HTML, in git, or in chat.

## Test before going live

1. `cd blueprint_release && npm test` (14 tests).
2. Deploy to a **Pages preview branch** with `PAYPAL_ENV=sandbox`, buy with the sandbox buyer account, confirm the download link works and the zip opens. Also try: cancelling the popup, opening `/api/blueprint/download` without a token (403), an expired link.
3. Switch Production to live credentials, do one real $15 purchase yourself, refund it in PayPal.

## Verified here (offline / local only)

- 14/14 tests: fixed $15.00 USD order body, TokenWise brand, server ignores any amount the browser sends, capture accepted only when COMPLETED + $15.00 USD + right product (+ payee), pending payments get no link, already-captured orders are read back, declined cards ask to retry, forged / tampered / expired links get 403, missing R2 object gives 503, no paid file under `pages/`, page shows $15 / Ableton Live 11 & 12 / Max for Live / Sold by TokenWise and no FL Studio or personal name.
- `wrangler pages functions build` compiles all four routes.
- `wrangler pages dev` (local Cloudflare runtime, simulated R2): config works, a signed link returns the exact zip bytes with `attachment` + `no-store`, a tampered link gets 403, the zip isn't reachable at any public path, create-order fails cleanly (502) when PayPal can't be reached.
- Not tested: a real PayPal sandbox payment (no credentials and PayPal isn't reachable from the build machine).

## Known limits (simple by design)

- Download links are stateless and work for 72 hours; a link can be shared within that window. For re-downloads after 72 h, look up the order in PayPal and send a new link (or add a small re-issue endpoint later).
- No PayPal webhook: the payment is captured and verified server-side while the buyer is on the page. If the buyer closes the page after approving but before capture, the order is not captured, so they are not charged.
- No emails are sent; PayPal's own receipt goes to the buyer.
