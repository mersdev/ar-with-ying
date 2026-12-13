import { Tracker, type Options, type Frame } from "../index.js";
export type CameraOptions = Options & {
  container: HTMLElement;
  recording?: Blob;
  facingMode?: "user" | "environment";
};
export class Camera extends EventTarget {
  readonly video = document.createElement("video");
  private tracker: Tracker;
  private id = 0;
  private generation = 0;
  private facing: string;
  private canvas = document.createElement("canvas");
  constructor(readonly options: CameraOptions) {
    super();
    this.facing =
      options.facingMode ?? ("targets" in options ? "environment" : "user");
    this.tracker = new Tracker(options);
    const v = this.video;
    v.muted = true;
    v.playsInline = true;
    v.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;object-fit:contain";
  }
  async start() {
    this.stop();
    const token = this.generation,
      v = this.video;
    try {
      await this.tracker.start();
      if (token !== this.generation) return;
      if (this.options.recording) {
        v.src = URL.createObjectURL(this.options.recording);
        v.loop = true;
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: this.facing },
        });
        if (token !== this.generation) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        v.srcObject = stream;
      }
      this.options.container.prepend(v);
      await v.play();
      let direct =
        "targets" in this.options && typeof VideoFrame !== "undefined";
      const c = this.canvas,
        ctx = c.getContext("2d", { willReadFrequently: true })!;
      let size = 960,
        budget = 80,
        avg = 16,
        count = 0,
        last = -1;
      const next = () => {
        if (token !== this.generation) return;
        this.id =
          typeof v.requestVideoFrameCallback === "function"
            ? v.requestVideoFrameCallback(tick)
            : requestAnimationFrame(tick);
      };
      const tick = async () => {
        if (token !== this.generation) return;
        if (v.readyState < 2 || last === v.currentTime) {
          next();
          return;
        }
        last = v.currentTime;
        try {
          const t = performance.now(),
            scale = Math.min(1, size / Math.max(v.videoWidth, v.videoHeight));
          const w = Math.round(v.videoWidth * scale),
            h = Math.round(v.videoHeight * scale);
          if (w !== c.width || h !== c.height) {
            c.width = w;
            c.height = h;
          }
          // Avoid full RGBA canvas readback for unscaled camera frames with a native Y plane.
          let raw: VideoFrame | undefined;
          if (direct && scale === 1) {
            try {
              const candidate = new VideoFrame(v, {
                timestamp: Math.round(t * 1000),
              });
              if (
                (candidate.format === "I420" || candidate.format === "NV12") &&
                candidate.visibleRect?.width === w &&
                candidate.visibleRect.height === h &&
                candidate.displayWidth === w &&
                candidate.displayHeight === h &&
                !("rotation" in candidate && candidate.rotation) &&
                !("flip" in candidate && candidate.flip)
              )
                raw = candidate;
              else {
                candidate.close();
                direct = false;
              }
            } catch {
              direct = false;
            }
          }
          let frame: Frame | undefined;
          if (raw) {
            try {
              frame = await this.tracker.process(raw, t, budget);
            } catch {
              // Some implementations expose VideoFrame but cannot transfer or map it.
              if (token !== this.generation) return;
              direct = false;
            } finally {
              raw.close();
            }
          }
          if (!frame) {
            ctx.drawImage(v, 0, 0, w, h);
            frame = await this.tracker.process(
              ctx.getImageData(0, 0, w, h),
              t,
              budget,
            );
          }
          if (token !== this.generation) return;
          avg = avg * 0.9 + frame.latency * 0.1;
          if (++count % 30 === 0) {
            const weak = frame.hits.some((hit) => hit.points < 10);
            budget = avg > 30 && !weak ? 48 : 80;
            if (avg > 35 && !weak) size = Math.max(640, size - 160);
            else if (avg < 14 || weak) size = Math.min(960, size + 160);
          }
          this.dispatchEvent(
            new CustomEvent<Frame>("frame", { detail: frame }),
          );
          next();
        } catch (e) {
          if (token === this.generation) {
            this.stop();
            this.dispatchEvent(new CustomEvent("error", { detail: e }));
          }
        }
      };
      next();
    } catch (e) {
      if (token === this.generation) this.stop();
      throw e;
    }
  }
  stop() {
    this.generation++;
    if (typeof this.video.cancelVideoFrameCallback === "function")
      this.video.cancelVideoFrameCallback(this.id);
    else cancelAnimationFrame(this.id);
    this.tracker.stop();
    (this.video.srcObject as MediaStream | null)
      ?.getTracks()
      .forEach((t) => t.stop());
    this.video.pause();
    if (this.video.hasAttribute("src")) {
      URL.revokeObjectURL(this.video.src);
      this.video.removeAttribute("src");
      this.video.load();
    }
    this.video.srcObject = null;
    this.video.remove();
  }
  switchCamera() {
    this.facing = this.facing === "user" ? "environment" : "user";
    return this.start();
  }
}
