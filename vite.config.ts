import { defineConfig } from "vite";
export default defineConfig({
  worker: { format: "es" },
  build: {
    rollupOptions: {
      input: [
        "index.html",
        "apps/compiler/index.html",
        "benchmarks/index.html",
      ],
    },
  },
});
