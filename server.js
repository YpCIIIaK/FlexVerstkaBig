const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;

const env = {};
try {
  fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([\w.]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith("#")) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  });
} catch (e) {}

const PORT = Number(env.PORT || 8080);
const API_URL = (env.API_URL || "https://api.ktng.bybyte.dev/site").replace(/\/$/, "");
const SITE_KEY = env.SITE_KEY || "";
const KEYS = ["YANDEX_MAPS_KEY", "YANDEX_GEOCODER_KEY", "YANDEX_SUGGEST_KEY"];

if (!SITE_KEY) console.warn("SITE_KEY is empty: fill it in .env");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

const proxy = (req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", async () => {
    const headers = { Accept: "application/json", "X-Site-Key": SITE_KEY };
    ["content-type", "authorization", "accept-language"].forEach((h) => {
      if (req.headers[h]) headers[h] = req.headers[h];
    });
    try {
      const r = await fetch(API_URL + req.url, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
      });
      const body = Buffer.from(await r.arrayBuffer());
      console.log(req.method, req.url, r.status);
      res.writeHead(r.status, { "Content-Type": r.headers.get("content-type") || "application/json" });
      res.end(body);
    } catch (e) {
      console.error(req.method, req.url, e.message);
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ detail: "API недоступно", code: "PROXY_ERROR" }));
    }
  });
};

const serveFile = (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  else if (!path.extname(p) && fs.existsSync(path.join(ROOT, p + ".html"))) p += ".html";
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || path.basename(file).startsWith(".")) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": TYPES[".html"] });
      return fs.createReadStream(path.join(ROOT, "404.html")).pipe(res);
    }
    const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (range && !file.endsWith(".html")) {
      const size = data.length;
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
      return res.end(data.subarray(start, end + 1));
    }
    res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes" });
    res.end(/\.(html|js)$/.test(file) ? KEYS.reduce((t, k) => env[k] ? t.replaceAll(k, env[k]) : t, data.toString()) : data);
  });
};

http
  .createServer((req, res) => {
    if (req.url.startsWith("/api/")) return proxy(req, res);
    serveFile(req, res);
  })
  .listen(PORT, () => console.log(`http://localhost:${PORT}/login.html -> ${API_URL}`));
