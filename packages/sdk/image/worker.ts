import { load } from "./engine.js";
import type { Tracker } from "../wasm/scalar/ying_wasm.js";
let tracker: Tracker,
  memory: WebAssembly.Memory,
  simd = false;

let pixels = new Uint8Array(0);
self.onmessage = async ({ data: d }) => {
  try {
    if (d.targets) {
      const engine = await load(d.simd);
      simd = engine.supported;
      memory = engine.memory;
      tracker = new engine.mod.Tracker();
      for (const bytes of d.targets) tracker.add(bytes);
      self.postMessage({ simd });
      return;
    }
    const start = performance.now(),
      { image, time, budget, focal } = d;
    const video = "displayWidth" in image;
    const w = video ? image.displayWidth : image.width,
      h = video ? image.displayHeight : image.height;
    let input: Uint8Array;
    if (video) {
      try {
        if (image.format !== "I420" && image.format !== "NV12")
          throw Error("Expected an 8-bit Y plane");
        const size = image.allocationSize();
        if (pixels.length !== size) pixels = new Uint8Array(size);
        const [y] = await image.copyTo(pixels);
        if (y.stride !== w || image.visibleRect?.height !== h)
          throw Error("Unexpected Y plane dimensions");
        input = pixels.subarray(y.offset, y.offset + w * h);
      } finally {
        image.close();
      }
    } else
      input = new Uint8Array(
        image.data.buffer,
        image.data.byteOffset,
        image.data.byteLength,
      );
    const raw = tracker.process(w, h, input, time, budget, focal);
    self.postMessage(
      {
        raw,
        simd,
        bytes: memory.buffer.byteLength,
        ms: performance.now() - start,
      },
      { transfer: [raw.buffer] },
    );
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
