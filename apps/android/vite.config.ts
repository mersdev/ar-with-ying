import { defineConfig } from "vite";
export default defineConfig({
  root: "apps/android",
  publicDir: false,
  worker: { format: "es" },
  build: { outDir: "../../.tools/android", emptyOutDir: true },
});
