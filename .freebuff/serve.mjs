import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

Bun.serve({
  hostname: "127.0.0.1",
  port: 8788,
  fetch(req) {
    const url = new URL(req.url);
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    try {
      const body = fs.readFileSync(path.join(root, rel));
      return new Response(body, {
        headers: { "content-type": types[path.extname(rel)] || "application/octet-stream" },
      });
    } catch {
      return new Response("not found", { status: 404 });
    }
  },
});

fs.writeFileSync(".freebuff/serve.pid", String(process.pid));
console.log("serving http://127.0.0.1:8788 pid " + process.pid);
