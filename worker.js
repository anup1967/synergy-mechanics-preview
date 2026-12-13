import { onRequestPost } from "./functions/api/contact.js";

const json = (obj, status) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/contact") {
      if (request.method === "POST") return onRequestPost({ request, env });
      return json({ ok: false, error: "Method not allowed." }, 405);
    }
    return env.ASSETS.fetch(request);
  },
};
