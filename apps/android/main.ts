import { Camera, type Frame } from "arwithying";
import { markerPicker } from "../marker";
const stage = document.querySelector("main")!,
  intro = document.querySelector("article")!,
  canvas = document.querySelector("canvas")!,
  ctx = canvas.getContext("2d")!;
const status = document.querySelector("#state")!,
  output = document.querySelector("output")!;
const start = document.querySelector<HTMLButtonElement>("#start")!,
  flip = document.querySelector<HTMLButtonElement>("#flip")!,
  stop = document.querySelector<HTMLButtonElement>("#stop")!;
const selectedMarker = markerPicker(() => finish("Ready"));
const options = { container: stage, targets: selectedMarker() };
const camera = new Camera(options);
let generation = 0,
  started = 0,
  frames = 0,
  found = 0,
  losses = 0,
  locked = false,
  first = 0,
  windowStart = 0,
  count = 0,
  fps = 0,
  updated = 0;
const latencies: number[] = [];
function finish(message = "Stopped") {
  generation++;
  camera.stop();
  intro.hidden = false;
  canvas.width = 0;
  start.disabled = false;
  flip.disabled = stop.disabled = true;
  status.textContent = message;
  if (!frames) {
    output.textContent = message;
    return;
  }
  const ms = latencies.sort((a, b) => a - b)[
    Math.floor(latencies.length * 0.95)
  ];
  output.textContent = `${found}/${frames} frames tracked · ${losses} losses\nFirst lock ${first ? first + " ms" : "—"} · p95 ${Math.round(ms)} ms`;
}
function fail(e: unknown) {
  finish("Camera unavailable");
  output.textContent =
    e instanceof DOMException && e.name === "NotAllowedError"
      ? "Allow camera access in Chrome site settings and retry."
      : String(e);
}
async function begin(switching = false) {
  const token = ++generation;
  start.disabled = flip.disabled = true;
  stop.disabled = false;
  status.textContent = "Starting…";
  output.textContent = "Waiting for the camera…";
  frames = found = losses = first = count = fps = updated = 0;
  latencies.length = 0;
  locked = false;
  canvas.width = 0;
  try {
    if (!isSecureContext || !navigator.mediaDevices)
      throw Error("Open the HTTPS link in Chrome.");
    options.targets = selectedMarker();
    if (switching) await camera.switchCamera();
    else await camera.start();
    if (token !== generation) return;
    intro.hidden = true;
    started = windowStart = performance.now();
    flip.disabled = false;
    status.textContent = "Searching";
  } catch (e) {
    if (token === generation) fail(e);
  }
}
camera.addEventListener("frame", (event) => {
  const f = (event as CustomEvent<Frame>).detail,
    hit = f.hits[0],
    now = performance.now();
  frames++;
  count++;
  latencies.push(f.latency);
  if (now - windowStart >= 1000) {
    fps = Math.round((count * 1000) / (now - windowStart));
    windowStart = now;
    count = 0;
  }
  if (canvas.width !== f.width || canvas.height !== f.height) {
    canvas.width = f.width;
    canvas.height = f.height;
  }
  ctx.clearRect(0, 0, f.width, f.height);
  if (hit) {
    found++;
    if (!first) first = Math.round(now - started);
    ctx.beginPath();
    hit.corners.forEach((x, i, a) => {
      if (!(i % 2)) ctx.lineTo(x, a[i + 1]);
    });
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#002c25";
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#69ffae";
    ctx.stroke();
    ctx.fillStyle = "#69ffae";
    ctx.beginPath();
    ctx.arc(hit.corners[0], hit.corners[1], 7, 0, 2 * Math.PI);
    ctx.fill();
  } else if (locked) losses++;
  if (locked !== !!hit || now - updated > 250) {
    status.textContent = hit ? "Tracking" : "Searching";
    output.textContent = `${fps || "—"} fps · ${Math.round(f.latency)} ms · ${hit?.points ?? 0} points\n${f.width}×${f.height} · ${f.simd ? "SIMD" : "Scalar"} · ${losses} losses`;
    updated = now;
  }
  locked = !!hit;
});
camera.addEventListener("error", (e) => fail((e as CustomEvent).detail));
start.onclick = () => begin();
flip.onclick = () => begin(true);
stop.onclick = () => finish();
window.addEventListener("pagehide", () => finish());
