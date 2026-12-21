# Blueprint paid page: Payhip setup (prepared, NOT published)

Checkout and delivery run on **Payhip**: the buyer clicks BUY NOW on tokenwisemusic.com/blueprint/, pays in Payhip's checkout (PayPal or card), and Payhip shows and emails the download link. Payhip hosts the zip, so there is no download server, no R2 bucket and no Cloudflare Function to set up. (The earlier PayPal + Cloudflare Functions version is still in git history if ever needed.)

Nothing has been published, charged or emailed.

## Files

```
blueprint_release/
  site/blueprint/index.html   the $15 page: replaces the waitlist page at /blueprint/
  package/README.txt          buyer README inside the zip
  tools/make_package.sh       builds out/TokenWise_Blueprint.zip (gitignored): this is what you upload to Payhip
  test/test_page.js           page checks (npm test)
```

## Steps (Pablo)

1. **Payhip account:** sign up at payhip.com (Free plan: no monthly fee, about 5% per sale plus the payment processor's fee; check current pricing). Name the store **TokenWise**.
2. **Get paid:** Payhip > Settings > Payment gateways. Connect **PayPal** (and optionally Stripe for direct card / Apple Pay). Money goes straight into those accounts, and the **account's business name is what buyers see on receipts and statements**, so connect a PayPal **Business** account named TokenWise, not a personal one. With PayPal alone, buyers can still pay by card through PayPal's guest checkout in most countries.
3. **Tax:** Payhip > Settings > Taxes. Turn on Payhip's EU and UK VAT handling. Check what Payhip covers for other countries you sell into.
4. **Product:** Add product > Digital product.
   - Name `TokenWise Blueprint`, price **$15.00 USD**
   - Upload `TokenWise_Blueprint.zip` (the frozen version once it exists; see RELEASE_CHECKLIST.md)
   - Description: reuse the page text; requirements "Ableton Live 11 & 12 with Max for Live"
   - Cover image: a frame from your Blueprint reel
5. **Link the page:** copy the product link, `https://payhip.com/b/XXXX`. In `site/blueprint/index.html`, replace `PRODUCT_CODE` with `XXXX` (it appears twice on one line; find-and-replace-all is safe). Until then the button shows COMING SOON.
6. **Publish the page:** put `site/blueprint/index.html` on the site at `/blueprint/` (adapt the nav/footer to match the live site). No settings, keys or Functions are needed on Cloudflare.
7. **Test once:** in Payhip create a **100% off coupon**, buy Blueprint through the live page with it, check the email arrives and the zip downloads and opens, then delete the coupon.
8. **Support email:** add a TokenWise contact to the page footer and `package/README.txt`.

Do not paste any account passwords or keys into chat.

## Verified here

- `npm test`: 5/5 page checks ($15, Ableton Live 11 & 12, Max for Live, Sold by TokenWise, no FL Studio / personal name / PayPal keys, product code consistent, paid file not in the site folder).
- Headless browser: with the placeholder, the button shows COMING SOON and has no link; with a code filled in, it shows BUY NOW · $15, links to `payhip.com/b/<code>` and loads Payhip's overlay script.
- Not tested: Payhip's overlay itself (payhip.com isn't reachable from the build machine). If the overlay doesn't load, the button still opens Payhip's checkout page.
