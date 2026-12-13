import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const files = readdirSync("dist/assets");
for (const f of files.filter((f) => f.endsWith(".wasm")))
  console.log(f, gzipSync(readFileSync("dist/assets/" + f)).length);
const sdk = ["index", "camera/index", "image/engine", "image/worker"];
console.log(
  "SDK + worker, gzip bytes",
  sdk.reduce(
    (n, f) => n + gzipSync(readFileSync("dist/sdk/" + f + ".js")).length,
    0,
  ),
);
console.log(
  "all built demo assets, gzip bytes (both WASMs and fixture photos, excluding optional face runtime)",
  files.reduce(
    (n, f) => n + gzipSync(readFileSync("dist/assets/" + f)).length,
    0,
  ),
);
