export { loadMarker } from "./image/marker.js";
export { compile } from "./image/engine.js";
export type Hit = {
  id: number;
  points: number;
  aspect: number;
  corners: number[];
  matrix: number[];
};
export type Frame = {
  hits: Hit[];
  width: number;
  height: number;
  ms: number;
  simd?: boolean;
  bytes?: number;
  latency: number;
  landmarks?: { x: number; y: number; z: number }[];
  expressions?: { categoryName: string; score: number }[];
  transform?: number[];
};
export type ImageOptions = {
  targets: string | Uint8Array | (string | Uint8Array)[];
  simd?: boolean;
};
export type FaceOptions = { faceAssets?: string };
export type Options = (ImageOptions | FaceOptions) & { fov?: number };
export function decode(raw: Float64Array) {
  const hits: Hit[] = [];
  for (let i = 0; i + 27 <= raw.length; i += 27)
    hits.push({
      id: raw[i],
      points: raw[i + 1],
      aspect: raw[i + 2],
      corners: Array.from(raw.subarray(i + 3, i + 11)),
      matrix: Array.from(raw.subarray(i + 11, i + 27)),
    });
  return hits;
}
type Reply = Partial<Frame> & { raw?: Float64Array; error?: string };
function imageWorker() {
  // A worker entry must be same-origin. A tiny local module can import the CDN worker.
  if (
    typeof location !== "undefined" &&
    new URL(import.meta.url).origin !== location.origin
  ) {
    const url = new URL("./image/worker.ts", import.meta.url);
    const bootstrap = URL.createObjectURL(
      new Blob(["import " + JSON.stringify(url.href)], {
        type: "text/javascript",
      }),
    );
    try {
      return new Worker(bootstrap, { type: "module" });
    } finally {
      URL.revokeObjectURL(bootstrap);
    }
  }
  return new Worker(new URL("./image/worker.ts", import.meta.url), {
    type: "module",
  });
}

export class Tracker {
  private worker?: Worker;
  private pending?: { resolve: (v: Reply) => void; reject: (e: Error) => void };
  private ready = false;
  constructor(readonly options: Options) {}
  private send(data: object, transfer: Transferable[] = []) {
    return new Promise<Reply>((resolve, reject) => {
      if (!this.worker || this.pending) throw Error("Tracker stopped or busy");
      this.pending = { resolve, reject };
      try {
        this.worker.postMessage(data, transfer);
      } catch (e) {
        this.pending = undefined;
        reject(e);
      }
    });
  }
  async start() {
    this.stop();
    const w = (this.worker =
      "targets" in this.options
        ? imageWorker()
        : new Worker(
            new URL(
              (this.options.faceAssets ?? "/face").replace(/\/$/, "") +
                "/worker.js",
              location.href,
            ),
          ));
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (this.worker !== w) return;
      const p = this.pending;
      this.pending = undefined;
      if (data.error) p?.reject(Error(data.error));
      else p?.resolve(data);
    };
    w.onerror = (e) => {
      if (this.worker !== w) return;
      this.pending?.reject(Error(e.message));
      this.stop();
    };
    try {
      const o = this.options;
      if ("targets" in o) {
        const list = Array.isArray(o.targets) ? o.targets : [o.targets];
        if (!list.length) throw Error("Missing target");
        const targets = await Promise.all(
          list.map(async (x) => {
            if (typeof x !== "string") return x;
            const r = await fetch(x);
            if (!r.ok) throw Error("Cannot load " + x);
            return new Uint8Array(await r.arrayBuffer());
          }),
        );
        if (this.worker !== w) throw Error("Cancelled");
        await this.send({ targets, simd: o.simd });
      } else
        await this.send({
          face: new URL(o.faceAssets ?? "/face", location.href).href.replace(
            /\/$/,
            "",
          ),
        });
      if (this.worker !== w) throw Error("Cancelled");
      this.ready = true;
    } catch (e) {
      if (this.worker === w) this.stop();
      throw e;
    }
  }
  async process(
    image: ImageData | VideoFrame,
    time = performance.now(),
    budget = 80,
  ): Promise<Frame> {
    if (!this.ready) throw Error("Start tracker first");
    const video = "displayWidth" in image;
    const width = video ? image.displayWidth : image.width,
      height = video ? image.displayHeight : image.height;
    const focal =
      height / 2 / Math.tan(((this.options.fov ?? 45) * Math.PI) / 360);
    const d = await this.send({ image, time, budget, focal }, [
      video ? image : image.data.buffer,
    ]);
    if (d.ms === undefined) throw Error("Missing frame result");
    const { raw, ...rest } = d;
    return {
      ...rest,
      ms: d.ms,
      width,
      height,
      latency: performance.now() - time,
      hits: raw ? decode(raw) : [],
    };
  }
  stop() {
    this.worker?.terminate();
    this.worker = undefined;
    this.ready = false;
    this.pending?.reject(Error("Stopped"));
    this.pending = undefined;
  }
}
export { Camera, type CameraOptions } from "./camera/index.js";
