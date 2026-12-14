import { cpSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { build } from "esbuild";

const read = (path) => readFileSync(path, "utf8");
const sdk = JSON.parse(read("dist/sdk/package.json"));
const rewrite = (path, transform) => writeFileSync(path, transform(read(path)));
renameSync("dist/index.html", "dist/studio.html");
rewrite("dist/studio.html", (html) =>
  html
    .replace('href="/apps/compiler/"', 'href="./apps/compiler/"')
    .replace('href="/examples/tutorial/"', 'href="./examples/tutorial/"')
    .replace('href="/benchmarks/"', 'href="./benchmarks/"'),
);
rewrite("dist/apps/compiler/index.html", (html) =>
  html.replace('href="/"', 'href="../../studio.html"'),
);
cpSync("examples", "dist/examples", { recursive: true });
cpSync("node_modules/three/LICENSE", "dist/vendor/three-LICENSE.txt");
cpSync(
  "node_modules/three/build/three.module.min.js",
  "dist/vendor/three.module.js",
);
cpSync(
  "node_modules/three/build/three.core.min.js",
  "dist/vendor/three.core.min.js",
);
await build({
  entryPoints: ["node_modules/three/examples/jsm/loaders/GLTFLoader.js"],
  outfile: "dist/vendor/GLTFLoader.js",
  bundle: true,
  format: "esm",
  external: ["three"],
  minify: true,
});
rewrite("dist/examples/solar-atlas/index.html", (html) =>
  html
    .replace(
      "https://mersdev.github.io/ar-with-ying/sdk/index.js",
      "../../sdk/index.js",
    )
    .replace(
      "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
      "../../vendor/three.module.js",
    )
    .replace(
      "https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/loaders/GLTFLoader.js",
      "../../vendor/GLTFLoader.js",
    ),
);
writeFileSync(
  "dist/index.html",
  `<!doctype html><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AR with Ying</title>
  <script>
    const mobile = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
    location.replace(mobile && !location.hash
      ? "./examples/solar-atlas/?view=ar&chart=cameraOnly1"
      : "./examples/tutorial/" + location.hash);
  </script>
  <a href="./examples/tutorial/">Tutorial</a>`,
);
