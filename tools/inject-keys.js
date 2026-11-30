const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const KEYS = ["YANDEX_MAPS_KEY", "YANDEX_GEOCODER_KEY", "YANDEX_SUGGEST_KEY"].filter((k) => process.env[k]);

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return /^(node_modules|\.git|tools|docs)$/.test(e.name) || walk(p);
  if (!/\.(html|js)$/.test(e.name)) return;
  const s = fs.readFileSync(p, "utf8");
  const t = KEYS.reduce((a, k) => a.replaceAll(k, process.env[k]), s);
  if (t !== s) fs.writeFileSync(p, t);
});

walk(ROOT);
