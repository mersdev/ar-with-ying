import { Tracker } from "arwithying";
import target from "../examples/card.ying?url";
import photo from "../examples/test-card.png";
const c = document.querySelector("canvas")!,
  ctx = c.getContext("2d", { willReadFrequently: true })!,
  report = document.querySelector("pre")!;
async function run() {
  const q = new URLSearchParams(location.search);
  const image = new Image();
  image.src = q.has("face")
    ? (await import("../examples/face1.jpeg")).default
    : photo;
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
  });
  if (q.has("face"))
    c.height = Math.round((c.width * image.height) / image.width);
  const tracker = new Tracker(
    q.has("face") ? {} : { targets: target, simd: !q.has("scalar") },
  );
  const now = () => performance.now(),
    start = now();
  await tracker.start();
  const init = now() - start,
    latency: number[] = [],
    cpu: number[] = [],
    memory: number[] = [],
    errors: number[] = [];

  // Approximate logo bounds in the original camera photo.
  const expected = [157, 512, 361, 509, 365, 622, 153, 624];
  let found = 0;
  for (let i = 0; i < Number(q.get("frames") || 61); i++) {
    const x = q.has("motion") ? Math.round(14 * Math.sin(i / 6)) : 0;
    const t = now();
    ctx.clearRect(0, 0, 540, c.height);
    ctx.drawImage(image, x, 0, 540, c.height);
    const f = await tracker.process(ctx.getImageData(0, 0, 540, c.height), t);
    const hit = f.hits[0];
    if (f.landmarks) found++;
    if (hit) {
      found++;
      ctx.beginPath();
      hit.corners.forEach((v, j, a) => {
        if (j % 2 === 0) {
          ctx.lineTo(v, a[j + 1]);
          errors.push(
            Math.hypot(v - expected[j] - x, a[j + 1] - expected[j + 1]),
          );
        }
      });
      ctx.closePath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#0f8";
      ctx.stroke();
    }
    latency.push(now() - t);
    cpu.push(f.ms);
    if (i % 30 === 0) memory.push(f.bytes ?? 0);
    if (i % 30 === 0 || i + 1 === Number(q.get("frames") || 61)) {
      const median = (a: number[]) =>
        a.slice(1).sort((a, b) => a - b)[Math.floor((a.length - 1) / 2)];
      report.textContent = JSON.stringify(
        {
          landmarks: f.landmarks?.length,
          expressions: f.expressions?.length,
          init,
          first: latency[0],
          found,
          frames: i + 1,
          median: median(latency),
          worker: median(cpu),
          simd: f.simd,
          memory,
          heap: (performance as any).memory?.usedJSHeapSize,
          cornerMean: errors.reduce((s, v) => s + v, 0) / errors.length,
          outline: hit?.corners,
        },
        null,
        2,
      );
    }
  }
  tracker.stop();
}
run().catch((e) => (report.textContent = String(e)));
