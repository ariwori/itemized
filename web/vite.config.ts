import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // The SDK's main module also imports ORT. Reuse the WASM file copied
        // for the OCR worker so the single binary embeds only one copy.
        assetFileNames: ({ names }) => names.includes("ort-wasm-simd-threaded.jsep.wasm")
          ? "ocr/runtime-1.24.3/ort-wasm-simd-threaded.jsep.wasm"
          : "assets/[name]-[hash][extname]",
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:8080",
      "/go": "http://localhost:8080",
      "/up": "http://localhost:8080",
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
  },
});
