// Only known, public Vite outputs enter the cache. A changed shell gets a new cache.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const files = [
  "index.html",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "manifest.webmanifest",
];
for (const name of (await readdir("dist/assets")).sort()) {
  if (/\.(?:css|js|woff2|png|svg)$/.test(name)) files.push("assets/" + name);
}
const worker = await readFile("scripts/worker.js", "utf8");
const digest = createHash("sha256").update(worker);
for (const file of files)
  digest.update(file).update(await readFile("dist/" + file));
const key = "aapda-shell-" + digest.digest("hex").slice(0, 20);
const header =
  "const CACHE=" +
  JSON.stringify(key) +
  ", FILES=" +
  JSON.stringify(files.map((x) => "/" + x)) +
  ";\n";
await writeFile("dist/sw.js", header + worker);
