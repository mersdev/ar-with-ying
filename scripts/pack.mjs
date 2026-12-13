import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
const dir = "dist/sdk";
const read = (p) => readFileSync(p, "utf8");
const pkg = JSON.parse(read("packages/sdk/package.json"));
execFileSync("tsc", ["--project", "packages/sdk", "--outDir", dir], {
  stdio: "inherit",
});
for (const key in pkg.exports)
  pkg.exports[key] = pkg.exports[key].replace(".ts", ".js");
writeFileSync(dir + "/package.json", JSON.stringify(pkg, null, 2));
writeFileSync(
  dir + "/index.js",
  read(dir + "/index.js").replaceAll("image/worker.ts", "image/worker.js"),
);
for (const name of ["LICENSE", "README.md"]) cpSync(name, dir + "/" + name);
cpSync("packages/sdk/wasm", dir + "/wasm", { recursive: true });
execFileSync("npm", ["pack", "./" + dir, "--pack-destination", "dist"], {
  stdio: "inherit",
});
