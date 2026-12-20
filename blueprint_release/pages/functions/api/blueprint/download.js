// GET /api/blueprint/download?token=... -> the zip from the PRIVATE R2 bucket (binding BLUEPRINT_FILES).
// Without a valid, unexpired token signed after a confirmed payment, nothing is served.
import { PRODUCT } from "../../../lib/product.js";
import { verifyToken } from "../../../lib/token.js";

function text(msg, status) {
  return new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestGet({ request, env }) {
  if (!env.DOWNLOAD_SECRET || !env.BLUEPRINT_FILES) return text("Downloads are not available right now.", 503);
  const token = new URL(request.url).searchParams.get("token");
  const payload = await verifyToken(env.DOWNLOAD_SECRET, token);
  if (!payload) return text("This download link is invalid or has expired. Contact TokenWise with your PayPal receipt for a new one.", 403);
  const obj = await env.BLUEPRINT_FILES.get(PRODUCT.file);
  if (!obj) {
    console.error("download: object missing in R2", PRODUCT.file);
    return text("Download temporarily unavailable. Please try again shortly.", 503);
  }
  return new Response(obj.body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="' + PRODUCT.downloadName + '"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex"
    }
  });
}
