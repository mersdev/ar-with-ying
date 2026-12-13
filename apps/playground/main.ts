import { markerPicker } from "../marker";
import { Camera, Tracker, type Frame } from "arwithying";
import target from "../../examples/card.ying?url";
import photo from "../../examples/test-card.png";
import { triangles } from "../../packages/sdk/face/triangles";
const stage = document.querySelector("section")!,
  status = document.querySelector("p")!,
  canvas = document.createElement("canvas"),
  ctx = canvas.getContext("2d")!;
stage.append(canvas);
const selectedMarker = markerPicker(stop);
let current: Camera | Tracker | undefined;
const show = (e: unknown) => {
  status.textContent = String(e);
};
let startTime = 0,
  frames = 0,
  fps = 0;
function draw(f: Frame) {
  const now = performance.now();
  frames++;
  if (now - startTime >= 1000) {
    fps = Math.round((frames * 1000) / (now - startTime));
    frames = 0;
    startTime = now;
  }

  const { width: w, height: h } = f;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#15ffbf";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const hit of f.hits) {
    const a = hit.corners;
    ctx.moveTo(a[0], a[1]);
    for (let i = 2; i < 8; i += 2) ctx.lineTo(a[i], a[i + 1]);
    ctx.closePath();
  }
  if (f.landmarks) {
    ctx.lineWidth = 0.6;
    triangles.forEach((id, i) => {
      const p = f.landmarks![id];
      if (i % 3 === 0) ctx.moveTo(p.x * w, p.y * h);
      else ctx.lineTo(p.x * w, p.y * h);
      if (i % 3 === 2) ctx.closePath();
    });
  }
  ctx.stroke();
  const state = f.landmarks
    ? "Face · " + f.landmarks.length + " landmarks"
    : f.hits.length
      ? f.hits[0].points + " points"
      : "Searching";
  show(
    `${state} · ${w}×${h} · ${fps ? fps + " fps · " : ""}worker ${f.ms.toFixed(1)} ms · capture to result ${f.latency.toFixed(1)} ms`,
  );
}
function stop() {
  startTime = performance.now();
  frames = fps = 0;
  current?.stop();
  current = undefined;
  stage.querySelector("img")?.remove();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  show("Stopped");
}
async function start(mode: string) {
  stop();
  show("Starting…");
  if (mode === "sample") {
    const tracker = new Tracker({ targets: target });
    current = tracker;
    try {
      const image = new Image();
      image.style.cssText = "height:100%;width:100%;object-fit:contain";
      stage.prepend(image);
      await Promise.all([
        tracker.start(),
        new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
          image.src = photo;
        }),
      ]);
      if (current !== tracker) return;
      canvas.width = 540;
      canvas.height = 960;
      ctx.drawImage(image, 0, 0, 540, 960);
      const frame = await tracker.process(ctx.getImageData(0, 0, 540, 960));
      if (current === tracker) draw(frame);
    } finally {
      tracker.stop();
    }
    return;
  }

  const recording =
    mode === "recording"
      ? document.querySelector<HTMLInputElement>("#recording")!.files?.[0]
      : undefined;
  if (mode === "recording" && !recording) return;
  const camera = new Camera(
    mode === "face"
      ? { container: stage, faceAssets:new URL("./face",document.baseURI).href }
      : {
          container: stage,
          recording,
          targets: selectedMarker(),
        },
  );
  current = camera;
  camera.addEventListener("frame", (e) =>
    draw((e as CustomEvent<Frame>).detail),
  );
  camera.addEventListener("error", (e) => show((e as CustomEvent).detail));
  await camera.start();
}
for (const b of document.querySelectorAll<HTMLButtonElement>("nav button"))
  b.onclick = () => {
    if (b.id === "stop") stop();
    else if (b.id === "flip") {
      if (current instanceof Camera) current.switchCamera().catch(show);
    } else start(b.id).catch(show);
  };
document.querySelector<HTMLInputElement>("#recording")!.onchange = () =>
  start("recording").catch(show);
window.addEventListener("pagehide", stop);
start("sample").catch(show);
