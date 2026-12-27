import { withBase } from "../basePath";
import { downscaleImage } from "./imageResize";

export async function readProductText(files: File[], signal: AbortSignal): Promise<string[][]> {
  const { PaddleOCR } = await import("@paddleocr/paddleocr-js");
  if (signal.aborted) return [];
  const url = (path: string) => new URL(withBase(`/ocr/${path}`), window.location.href).href;
  const runner = await PaddleOCR.create({
    worker: true,
    initialize: false,
    textDetectionModelName: "PP-OCRv6_tiny_det",
    textRecognitionModelName: "PP-OCRv6_tiny_rec",
    textDetectionModelAsset: { url: url("PP-OCRv6_tiny_det.tar") },
    textRecognitionModelAsset: { url: url("PP-OCRv6_tiny_rec.tar") },
    ortOptions: { backend: "wasm", numThreads: 1, wasmPaths: url("runtime-1.24.3/") },
  });
  try {
    const lines: string[][] = [];
    for (const file of files) {
      if (signal.aborted) break;
      const resized = await downscaleImage(file, { maxEdge: 2048 });
      if (signal.aborted) break;
      const [result] = await runner.predict(resized);
      lines.push(result.items.filter((item) => item.score >= 0.55).map((item) => item.text));
    }
    return lines;
  } finally {
    await runner.dispose();
  }
}
