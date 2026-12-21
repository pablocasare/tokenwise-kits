// node --test test/test_page.js
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(ROOT, "site", "blueprint", "index.html"), "utf8");

test("page: $15, Ableton Live 11 & 12 with Max for Live, sold by TokenWise", () => {
  assert.match(html, /\$15/);
  assert.match(html, /Ableton Live 11 &amp; 12/);
  assert.match(html, /Max for Live/);
  assert.match(html, /Sold by TokenWise/);
});

test("page: no FL Studio, no personal name, no PayPal SDK or keys left over", () => {
  assert.ok(!/FL Studio/i.test(html));
  assert.ok(!/Pablo/i.test(html));
  assert.ok(!/paypal\.com\/sdk|client-id|SECRET/i.test(html));
});

test("page: Payhip button uses one product code in both places", () => {
  const href = /href="https:\/\/payhip\.com\/b\/([A-Za-z0-9_]+)"/.exec(html);
  const data = /data-product="([A-Za-z0-9_]+)"/.exec(html);
  assert.ok(href && data);
  assert.equal(href[1], data[1]);
});

test("page: filling in the code with find-and-replace-all doesn't break the placeholder check", () => {
  const filled = html.split("PRODUCT_CODE").join("AbCd1");
  assert.ok(filled.includes('"PRODUCT" + "_CODE"'));
});

test("the paid file is not in the site folder", () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
  assert.ok(!walk(path.join(ROOT, "site")).some((f) => /\.(zip|amxd)$/i.test(f) || f.endsWith("blueprint.js")));
});
