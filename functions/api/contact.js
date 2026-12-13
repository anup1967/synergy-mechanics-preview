// Cloudflare Pages Function: POST /api/contact
// Sends the website enquiry form to office@synergymechanics.com through Resend.
//
// Secrets / variables (Pages project > Settings > Variables and Secrets):
//   RESEND_API_KEY     (secret, required)  your Resend API key
//   TO_EMAIL           (optional)          defaults to office@synergymechanics.com
//   FROM_EMAIL         (optional)          defaults to enquiries@synergymechanics.com
//   TURNSTILE_SECRET   (optional)          turn on bot check if you add Cloudflare Turnstile

const MAX_FILE = 10 * 1024 * 1024; // 10 MB, same as the form
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];

// The form's field names may differ slightly; the first one found wins.
const NAMES = {
  name: ["name", "full_name", "fullName", "fullname"],
  company: ["company", "organisation", "organization"],
  email: ["email"],
  phone: ["phone", "telephone", "mobile"],
 category: ["interest", "category", "product_category", "productCategory"],
  application: ["application"],
  fluid: ["fluid", "material", "fluid_or_material", "fluidMaterial"],
  quantity: ["quantity", "qty"],
  message: ["message", "details", "requirement"],
  file: ["drawing", "file", "attachment"],
  products: ["products", "products[]", "product", "enquiry_products", "items"],
  honeypot: ["hp_field", "website", "url", "hp", "_gotcha", "botcheck", "company_website"],
};

const pick = (form, keys) => {
  for (const k of keys) {
    const v = form.get(k);
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
};
const pickAll = (form, keys) => {
  const out = [];
  for (const k of keys)
    for (const v of form.getAll(k))
      if (typeof v === "string" && v.trim())
        v.split(/[,\n]/).forEach((p) => p.trim() && out.push(p.trim()));
  return [...new Set(out)];
};
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const oneLine = (s, n = 120) => String(s).replace(/[\r\n]+/g, " ").slice(0, n);

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function onRequestPost({ request, env }) {
    let form;
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      const data = await request.json();
      form = new FormData();
      for (const [k, v] of Object.entries(data || {}))
        (Array.isArray(v) ? v : [v]).forEach((x) => {
          if (x !== null && x !== undefined && typeof x !== "object") form.append(k, String(x));
        });
    } else {
      form = await request.formData();
    }
  } catch (e) {
    console.error("Parse failed", request.headers.get("content-type"), String(e));
    return json({ ok: false, error: "Invalid submission." }, 400);
  }

  // Spam trap: bots fill the hidden field. Pretend success, send nothing.
  if (pick(form, NAMES.honeypot)) return json({ ok: true });

  // Optional Cloudflare Turnstile check
  if (env.TURNSTILE_SECRET) {
    const token = form.get("cf-turnstile-response") || "";
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: String(token),
        remoteip: request.headers.get("CF-Connecting-IP") || "",
      }),
    }).then((r) => r.json()).catch(() => ({ success: false }));
    if (!check.success) return json({ ok: false, error: "Bot check failed. Please try again." }, 400);
  }

  const d = {
    name: pick(form, NAMES.name).slice(0, 120),
    company: pick(form, NAMES.company).slice(0, 160),
    email: pick(form, NAMES.email).slice(0, 160),
    phone: pick(form, NAMES.phone).slice(0, 40),
    category: pick(form, NAMES.category).slice(0, 120),
    application: pick(form, NAMES.application).slice(0, 300),
    fluid: pick(form, NAMES.fluid).slice(0, 300),
    quantity: pick(form, NAMES.quantity).slice(0, 120),
    message: pick(form, NAMES.message).slice(0, 5000),
  };
  const products = pickAll(form, NAMES.products).slice(0, 30);

  if (!d.name || !d.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))
    return json({ ok: false, error: "Please fill in your name, a valid email and your message." }, 400);

  // Optional drawing
  const attachments = [];
  const file = NAMES.file.map((k) => form.get(k)).find((f) => f && typeof f === "object" && f.size > 0);
  if (file) {
    if (file.size > MAX_FILE || !OK_TYPES.includes(file.type))
      return json({ ok: false, error: "The drawing must be a JPG, PNG or WebP image up to 10 MB." }, 400);
    attachments.push({
      filename: oneLine(file.name || "drawing", 80).replace(/[^\w.\- ]/g, "_"),
      content: toBase64(await file.arrayBuffer()),
    });
  }

  const rows = [
    ["Name", d.name], ["Company", d.company], ["Email", d.email], ["Phone", d.phone],
    ["Product category", d.category],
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

  const text =
    rows.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nMessage:\n${d.message}\n`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `SYNERGY Mechanics Website <${env.FROM_EMAIL || "enquiries@synergymechanics.com"}>`,
      to: [env.TO_EMAIL || "office@synergymechanics.com"],
      reply_to: d.email,
      subject: oneLine(`Website enquiry: ${d.name}${d.company ? " (" + d.company + ")" : ""}`),
      html,
      text,
      ...(attachments.length ? { attachments } : {}),
    }),
  });

  if (!res.ok) {
    console.error("Resend error", res.status, await res.text());
    return json({ ok: false, error: "We could not send your enquiry. Please email office@synergymechanics.com." }, 502);
  }
  return json({ ok: true });
}

// Anything other than POST
export const onRequest = () => json({ ok: false, error: "Method not allowed." }, 405);
