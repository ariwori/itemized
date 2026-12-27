import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const target = new URL("../public/ocr/runtime-1.24.3/", import.meta.url);
await mkdir(target, { recursive: true });
for (const extension of ["mjs", "wasm"]) {
  const file = `ort-wasm-simd-threaded.jsep.${extension}`;
  await copyFile(require.resolve(`onnxruntime-web/${file}`), new URL(file, target));
}
