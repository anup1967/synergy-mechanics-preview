import { makeToken } from "../../lib/token.js";
// Cloudflare Pages Function: POST /api/contact
// Receives the site's JSON enquiry and emails it to the office through Resend.
// Secrets: RESEND_API_KEY (required). Optional: TO_EMAIL, FROM_EMAIL, TURNSTILE_SECRET.
const MAX_FILE = 10 * 1024 * 1024;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
const LABELS = {
  custom: "Custom order",
  "synsil-silicone-tubing": "SynSil silicone tubing",
  "synsil-hoses": "SynSil silicone hoses",
  "gaskets-fittings": "Sanitary gaskets and fittings",
  "custom-assemblies": "Custom assemblies and molded products",
  "sanisure-tubing": "SaniSure tubing",
  "sanisure-systems": "SaniSure single-use systems",
  "sanisure-mixed4sure": "Mixed4Sure",
  "sanisure-one2fill": "One2Fill",
  "sanisure-one2sample": "One2Sample",
  "sanisure-fill4sure": "Fill4Sure",
  "sanisure-rc40": "RC-40",
  other: "Something else",
};
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const oneLine = (s, n = 120) => String(s).replace(/[\r\n]+/g, " ").slice(0, n);
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export async function onRequestPost({ request, env }) {
  let b;
  try {
    b = await request.json();
  } catch (e) {
    console.error("Parse failed", request.headers.get("content-type"), String(e));
    return json({ ok: false, error: "Invalid submission." }, 400);
  }
  if (!b || typeof b !== "object") return json({ ok: false, error: "Invalid submission." }, 400);

  // Spam trap: bots fill the hidden field. Pretend success, send nothing.
  if (str(b.hp, 200)) return json({ ok: true });

  // Optional Cloudflare Turnstile check (only when the secret is set)
  if (env.TURNSTILE_SECRET) {
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: String(b.turnstile || ""),
        remoteip: request.headers.get("CF-Connecting-IP") || "",
      }),
    }).then((r) => r.json()).catch(() => ({ success: false }));
    if (!check.success) return json({ ok: false, error: "Bot check failed. Please try again." }, 400);
  }

  const d = {
    name: str(b.name, 120),
    company: str(b.company, 160),
    email: str(b.email, 200),
    phone: str(b.phone, 40),
    interest: str(b.interest, 80),
    application: str(b.application, 300),
    fluid: str(b.fluid, 300),
    quantity: str(b.quantity, 120),
    message: str(b.message, 5000),
  };
  const products = (Array.isArray(b.products) ? b.products : [])
    .filter((p) => typeof p === "string")
    .slice(0, 30)
    .map((p) => LABELS[p] || p);

  if (!d.name || !d.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))
    return json({ ok: false, error: "Please fill in your name, a valid email and your message." }, 400);

  // Optional drawing: {name, type, data (base64)}
  const attachments = [];
  const a = b.attachment;
  if (a && typeof a === "object" && typeof a.data === "string" && a.data) {
    const approxBytes = Math.floor((a.data.length * 3) / 4);
    if (approxBytes > MAX_FILE || !OK_TYPES.includes(String(a.type || "").toLowerCase()))
      return json({ ok: false, error: "The drawing must be a JPG, PNG or WebP image up to 10 MB." }, 400);
    attachments.push({
      filename: oneLine(a.name || "drawing", 80).replace(/[^\w.\- ]/g, "_"),
      content: a.data,
    });
  }

  const rows = [
    ["Name", d.name], ["Company", d.company], ["Email", d.email], ["Phone", d.phone],
    ["Product category", LABELS[d.interest] || d.interest],
    ["Products added to enquiry", products.join(", ")],
    ["Application", d.application], ["Fluid / material", d.fluid], ["Quantity", d.quantity],
  ].filter(([, v]) => v);

  const html =
    `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">` +
    `<h2 style="margin:0 0 12px">New website enquiry</h2>` +
    `<table cellpadding="6" style="border-collapse:collapse">` +
    rows.map(([k, v]) => `<tr><td style="color:#555;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("") +
    `</table><h3 style="margin:16px 0 6px">Message</h3>` +
    `<p style="white-space:pre-wrap">${esc(d.message)}</p>` +
    (attachments.length ? `<p style="color:#555">Drawing attached.</p>` : "") +
    `<p style="color:#888;font-size:12px">Reply to this email to answer the sender directly.</p></div>`;

  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nMessage:\n${d.message}\n`;
  if (!env.RESEND_API_KEY)
    return json({ ok: false, error: "RESEND_API_KEY is not set on this Worker." }, 500);

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `SYNERGY Mechanics Website <${env.FROM_EMAIL || "enquiries@synergymechanics.com"}>`,
      to: [env.TO_EMAIL || "enquiry@synergymechanics.com"],
      reply_to: d.email,
      subject: oneLine(`Website enquiry: ${d.name}${d.company ? " (" + d.company + ")" : ""}`),
      html,
      text,
      ...(attachments.length ? { attachments } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error("Resend error", res.status, detail);
    return json({ ok: false, error: "Resend " + res.status + ": " + detail.slice(0, 200) }, 502);
  }
    const out = { ok: true };
  const path = "/private-downloads/synergy-brochure.pdf";
  // only hand out a link when the brochure file is actually on the site
  let brochureOnSite = false;
  if (b.brochure === true && env.DOWNLOAD_SECRET && env.ASSETS) {
    try { const r = await env.ASSETS.fetch(new Request(new URL(path, request.url))); brochureOnSite = r.ok && (r.headers.get("content-type") || "").includes("pdf"); } catch (e) {}
  }
  if (brochureOnSite) {
    out.downloadUrl = `${path}?t=${await makeToken(env.DOWNLOAD_SECRET, path)}`;
  }
  return json(out);
}

export const onRequest = () => json({ ok: false, error: "Method not allowed." }, 405);
