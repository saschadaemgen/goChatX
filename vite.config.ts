import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import wasm from "vite-plugin-wasm";

export default defineConfig(({ mode }) => {
  // Widget production build: ES module with code-splitting for lazy chunks
  if (mode === "widget") {
    return {
      plugins: [wasm()],
      publicDir: "public-widget",
      build: {
        target: "es2020",
        minify: "esbuild",
        rollupOptions: {
          input: "src/gochatx.ts",
          output: {
            entryFileNames: "gochatx.js",
            chunkFileNames: "assets/[name]-[hash].js",
            assetFileNames: "assets/[name]-[hash][extname]",
          },
        },
      },
      optimizeDeps: {
        exclude: ["@matrix-org/matrix-sdk-crypto-wasm"],
      },
    };
  }

  // Default: Dev mode with Svelte test UI
  return {
    plugins: [svelte(), wasm()],
    build: {
      target: "es2020",
      minify: "esbuild",
      rollupOptions: {
        output: {
          assetFileNames: "assets/[name]-[hash][extname]",
        },
      },
    },
    optimizeDeps: {
      exclude: ["@matrix-org/matrix-sdk-crypto-wasm"],
    },
  };
});
