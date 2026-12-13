import { onRequestPost } from "./functions/api/contact.js";
import { checkToken } from "./lib/token.js";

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

    if (url.pathname.startsWith("/private-downloads/")) {
      const ok = await checkToken(env.DOWNLOAD_SECRET, url.pathname, url.searchParams.get("t"));
      if (!ok)
        return new Response(
          "This download link has expired. Please request the document again from the Downloads page.",
          { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
        );
      const res = await env.ASSETS.fetch(request);
      const out = new Response(res.body, res);
      out.headers.set("Cache-Control", "private, no-store");
      out.headers.set("X-Robots-Tag", "noindex");
      out.headers.set("Content-Disposition", "attachment");
      return out;
    }

    return env.ASSETS.fetch(request);
  },
};
