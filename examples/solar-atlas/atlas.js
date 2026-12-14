import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Camera } from "arwithying";
import { surface } from "./surfaces.js";

const facts = [
  [
    "Mercury",
    "The smallest planet races around the Sun in just 88 Earth days. Its cratered surface records billions of years of impacts.",
  ],
  [
    "Venus",
    "Thick clouds hide a rocky surface. A dense carbon dioxide atmosphere makes Venus hotter than Mercury.",
  ],
  [
    "Earth",
    "Our home is the only world known to support life. Liquid water covers most of its surface.",
  ],
  [
    "Mars",
    "Iron minerals give Mars its rusty color. Its volcano Olympus Mons towers more than 20 km above the surrounding plains.",
  ],
  [
    "Jupiter",
    "The largest planet has no solid surface. Its Great Red Spot is a giant storm that has lasted for centuries.",
  ],
  [
    "Saturn",
    "Saturn’s rings are made of countless fragments of ice, rock and dust. Each piece follows its own orbit.",
  ],
  [
    "Uranus",
    "Uranus rotates almost on its side. Its unusual tilt produces seasons lasting about 21 Earth years each.",
  ],
  [
    "Neptune",
    "The outermost planet takes about 165 Earth years to circle the Sun. Powerful winds sweep its blue atmosphere.",
  ],
];
const $ = (s) => document.querySelector(s);
const stage = $("#sky"),
  message = $("[role=status]"),
  card = $("#card");
const defaultTilt = T.MathUtils.degToRad(75);
let orbitPhase = 0;
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
// Three sets inline display:block, which overrides the canvas hidden attribute.
renderer.domElement.style.removeProperty("display");
stage.append(renderer.domElement);
const scene = new T.Scene(),
  overview = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
overview.position.z = 100;
const anchor = new T.Group(),
  view = new T.Group(),
  plane = new T.Group(),
  paths = new T.Group();
scene.add(anchor, new T.HemisphereLight(0xfff3e0, 0xbca292, 2));
anchor.add(view);
view.add(plane);
plane.add(paths);
let focus = null,
  zoom = 1,
  tilt = defaultTilt,
  turn = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let runtime = null,
  width = 0,
  height = 0,
  pixels = 1;
const origin = new T.Vector3();
let targetScale = 1;
function resize() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  pixels = Math.min(width, height) / 25;
  overview.top = height / (2 * pixels);
  overview.bottom = -overview.top;
  overview.right = width / (2 * pixels);
  overview.left = -overview.right;
  overview.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resize).observe(stage);
resize();
const model = await new GLTFLoader()
  .loadAsync("./solar.glb")
  .then((g) => g.scene)
  .catch((error) => {
    message.textContent =
      "Could not load solar.glb. Serve this folder over HTTP or HTTPS.";
    throw error;
  });
function part(name) {
  const mesh = model.getObjectByName(name);
  mesh.geometry.computeBoundingSphere();
  const { radius } = mesh.geometry.boundingSphere;
  mesh.geometry.center();
  if (name !== "Rings") mesh.material = surface(name, mesh.material.color);
  return { mesh, radius };
}
const sun = part("Sun").mesh;
plane.add(sun);
const planets = facts.map(([name, description], i) => {
  const { mesh, radius } = part(name),
    distance = 2.35 + i * 1.16,
    body = new T.Group();
  body.add(mesh);
  if (name === "Saturn") body.add(part("Rings").mesh);
  plane.add(body);
  // A fine light edge keeps the orbit visible on dark camera backgrounds.
  const edge = new T.Mesh(
    new T.RingGeometry(distance, distance + 0.065, 160),
    new T.MeshBasicMaterial({
      color: 0xfff7e6,
      opacity: 0.65,
      transparent: true,
      depthWrite: false,
    }),
  );
  edge.rotation.x = -Math.PI / 2;
  paths.add(edge);
  const orbit = new T.EllipseCurve(0, 0, distance, distance)
    .getPoints(160)
    .map((p) => new T.Vector3(p.x, 0, p.y));
  const orbitLine = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(orbit),
    new T.LineBasicMaterial({
      color: 0x28384a,
      opacity: 0.55,
      transparent: true,
    }),
  );
  paths.add(orbitLine);
  const button = document.createElement("button");
  button.innerHTML = "<i></i>" + name;
  button.style.setProperty("--color", "#" + modelColor(i));
  $("nav").append(button);

  const planet = {
    name,
    description,
    body,
    mesh,
    distance,
    radius,
    arRadius: 0.6 + radius * 0.8,
    button,
    index: i,
    screen: new T.Vector3(),
  };
  button.onclick = () => {
    $("#picker").close();
    select(planet);
  };
  return planet;
});
function modelColor(i) {
  return [
    "baa692",
    "e7aa62",
    "52abef",
    "eb7045",
    "dba57b",
    "ebcf9b",
    "85dee7",
    "587fff",
  ][i];
}
function select(planet) {
  $("#quick").hidden = !planet;
  $("#summary").textContent = planet
    ? planet.name +
      " · " +
      planet.description.split(". ")[0].replace(/\.$/, "") +
      "."
    : "";
  focus = planet;
  zoom = 1;
  card.close();
  $("#back").hidden = $("#info").hidden = !planet;
  $("h1").hidden = !!planet;
  paths.visible = !planet;
  for (const p of planets) {
    p.button.setAttribute("aria-pressed", String(p === planet));
    p.body.visible = !planet || planet === p;
    p.body.scale.setScalar(planet ? 1 : p.arRadius / p.radius);
  }
  sun.visible = !planet;
  if (planet) {
    $("#info").textContent = planet.name;
    $("#info").setAttribute("aria-label", "About " + planet.name);
    $("#card h2").textContent = planet.name;
    $("#card p").textContent = planet.description;
  } else {
    view.scale.setScalar(1);
    view.position.setScalar(0);
    turn = 0;
    tilt = defaultTilt;
  }
}
$("#browse").onclick = () => $("#picker").showModal();
$("#info").onclick = () => card.showModal();
$("#back").onclick = $("#return-system").onclick = () => select(null);
function motion() {
  $("#pause path").setAttribute(
    "d",
    paused ? "M7 4l12 8-12 8z" : "M8 5v14m8-14v14",
  );
  $("#pause").setAttribute(
    "aria-label",
    paused ? "Resume motion" : "Pause motion",
  );
}
motion();
$("#pause").onclick = () => {
  paused = !paused;
  motion();
};
let lastTime = performance.now();
const dest = new T.Vector3();
function tick(now) {
  if (!anchor.visible) return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const k = 1 - Math.exp(-dt * 10);
  anchor.position.lerp(origin, k);
  anchor.scale.setScalar(T.MathUtils.lerp(anchor.scale.x, targetScale, k));
  plane.rotation.set(tilt, turn, 0, "XYZ");
  // Stagger the orbits so the nearest planets remain easy to tap.
  if (!paused) orbitPhase += dt * 0.09;
  for (const p of planets) {
    if (!paused && !(focus === p && pointers.size))
      p.mesh.rotation.y += dt * 0.22;
    const angle = orbitPhase + p.index * 2.4;
    p.body.position.set(
      Math.cos(angle) * p.distance,
      0,
      Math.sin(angle) * p.distance,
    );
    // Keep planet poles upright, independent of the orbit viewing angle.
    p.body.quaternion.copy(plane.quaternion).invert();
  }
  const radius = focus?.name === "Saturn" ? 1.12 : focus?.radius;
  const size = (focus ? 7.5 / radius : 1) * zoom;
  view.scale.setScalar(T.MathUtils.lerp(view.scale.x, size, k));
  // Follow the moving planet exactly while it spins in close-up.
  if (focus) {
    dest
      .copy(focus.body.position)
      .applyQuaternion(plane.quaternion)
      .multiplyScalar(-view.scale.x);
    view.position.copy(dest);
  }
  renderer.render(scene, overview);
}
select(null);

function nearest(x, y, limit = 32) {
  let picked = null;
  const rect = stage.getBoundingClientRect();
  for (const p of planets) {
    p.body.getWorldPosition(p.screen).project(overview);
    const d = Math.hypot(
      x - rect.left - ((p.screen.x + 1) * width) / 2,
      y - rect.top - ((1 - p.screen.y) * height) / 2,
    );
    if (d < limit) {
      picked = p;
      limit = d;
    }
  }
  return picked;
}
function magnify(factor) {
  if (!anchor.visible) return;
  zoom *= factor;
  zoom = T.MathUtils.clamp(zoom, focus ? 0.63 : 0.72, focus ? 1.8 : 3);
}
$("#in").onclick = () => magnify(1.25);
$("#out").onclick = () => magnify(0.8);
stage.onwheel = (e) => {
  e.preventDefault();
  magnify(Math.exp(-e.deltaY * 0.002));
};
const pointers = new Map();
let gesture = "tap";
let startedAt = 0;
const tapSlop = 8;
setTracking(false);
renderer.setAnimationLoop(tick);
const gap = () => {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
stage.onpointerdown = (e) => {
  if (!anchor.visible || e.target.closest("button")) return;
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
  // A pinch owns the gesture until every finger has lifted.
  gesture = pointers.size === 1 ? "tap" : "pinch";
  startedAt = e.timeStamp;
};
stage.onpointermove = (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (gesture === "pinch") {
    const before = pointers.size === 2 ? gap() : 0;
    p.set(e.clientX, e.clientY);
    if (pointers.size === 2 && before > 0) magnify(gap() / before);
  } else {
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (gesture === "tap" && Math.hypot(dx, dy) < tapSlop) return;
    gesture = "drag";
    if (focus) {
      focus.mesh.rotation.y += dx * 0.012;
      focus.mesh.rotation.x += dy * 0.012;
    } else {
      turn += dx * 0.009;
      tilt = T.MathUtils.clamp(tilt + dy * 0.008, Math.PI / 3, Math.PI / 2);
    }
    p.set(e.clientX, e.clientY);
  }
};
stage.onpointerup = (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (
    gesture === "tap" &&
    !focus &&
    e.button === 0 &&
    e.timeStamp - startedAt <= 350 &&
    Math.hypot(e.clientX - p.x, e.clientY - p.y) < tapSlop
  ) {
    const pick = nearest(e.clientX, e.clientY);
    if (pick) select(pick);
  }
};
stage.onlostpointercapture = stage.onpointercancel = (e) =>
  pointers.delete(e.pointerId);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("dialog[open]")) select(null);
});

function status(text) {
  if (message.textContent !== text) message.textContent = text;
}

function setTracking(found) {
  document.body.classList.toggle("scanning", !!runtime && !found);
  if (found || !runtime) $("#relocate").hidden = true;
  else if (anchor.visible) $("#relocate").hidden = false;
  anchor.visible = found;
  renderer.domElement.hidden = !found;
  for (const button of document.querySelectorAll("#tools button, nav button"))
    button.disabled = !found;
  if (!found) {
    renderer.clear();
    $("#picker").close();
    pointers.clear();
    select(null);
  } else {
    anchor.position.copy(origin);
    anchor.scale.setScalar(targetScale);
  }
}

function exitAR(text = "Camera off") {
  clearTimeout(lossTimer);
  runtime?.stop();
  runtime = null;
  $("#ar").textContent = "Start AR";
  setTracking(false);
  status(text);
}

// Follow the chart's center and apparent size, keeping the orbit plane readable
// even when the marker is tilted or the phone is turned sideways.
function followChart(frame, hit) {
  const [x, y, right, top, x2, y2, left, bottom] = hit.corners;
  const cover = Math.max(width / frame.width, height / frame.height);
  const edge = Math.max(
    Math.hypot(right - x, top - y),
    Math.hypot(left - x, bottom - y),
  );
  targetScale = T.MathUtils.clamp((edge * cover) / (19 * pixels), 0.8, 1);
  const radius = 11.7 * targetScale;
  const dx = (((x + right + x2 + left) / 4 - frame.width / 2) * cover) / pixels;
  const dy =
    ((frame.height / 2 - (y + top + y2 + bottom) / 4) * cover) / pixels;
  origin.set(
    T.MathUtils.clamp(dx, radius - overview.right, overview.right - radius),
    T.MathUtils.clamp(dy, radius - overview.top, overview.top - radius),
    0,
  );
  if (!anchor.visible) setTracking(true);
  status("Chart locked");
}

// Optical flow can follow unrelated features after the chart leaves the frame.
// Verify its printed pattern independently, allowing for exposure and small pose errors.
const charts = ["telescope", "marker"];
const samples = document
  .createElement("canvas")
  .getContext("2d", { willReadFrequently: true });
function sample(image, width, height) {
  samples.canvas.width = width;
  samples.canvas.height = height;
  samples.imageSmoothingQuality = "high";
  samples.drawImage(image, 0, 0, width, height);
  return samples.getImageData(0, 0, width, height).data;
}
const references = new Map();
for (const [id, name] of charts.entries()) {
  const image = new Image();
  image.onload = () => references.set(id, sample(image, 32, 32));
  image.src = "./" + name + ".png";
}
function matchesChart(video, frame, hit) {
  const ref = references.get(hit.id);
  if (!ref || video.readyState < 2) return false;
  const [x, y, b, c, d, e, f, g] = hit.corners;
  // The tracker sees the whole sensor, including areas cropped out by object-fit: cover.
  const cover = Math.max(width / frame.width, height / frame.height);
  const cropX = (frame.width - width / cover) / 2;
  const cropY = (frame.height - height / cover) / 2;
  if (
    hit.corners.some((value, i) => {
      const crop = i % 2 ? cropY : cropX;
      const size = i % 2 ? frame.height : frame.width;
      return value < crop || value > size - crop;
    })
  )
    return false;
  const span = Math.hypot(b - x, c - y);
  if (span < 48) return false;
  const w = Math.ceil((frame.width * 32) / span);
  const h = Math.ceil((frame.height * 32) / span);
  const pixels = sample(video, w, h);
  // Project the reference grid into the camera quadrilateral.
  const det = (b - d) * (g - e) - (f - d) * (c - e);
  if (!det) return false;
  const rx = x - b + d - f,
    ry = y - c + e - g;
  const u = (rx * (g - e) - ry * (f - d)) / det;
  const v = (ry * (b - d) - rx * (c - e)) / det;
  const grid = [];
  for (let j = 1; j < 31; j++)
    for (let i = 1; i < 31; i++) {
      const a = (i + 0.5) / 32,
        t = (j + 0.5) / 32,
        z = 1 + u * a + v * t;
      const col = Math.floor(
        ((x * (1 - a - t) + b * (1 + u) * a + f * (1 + v) * t) * w) /
          (frame.width * z),
      );
      const row = Math.floor(
        ((y * (1 - a - t) + c * (1 + u) * a + g * (1 + v) * t) * h) /
          (frame.height * z),
      );
      if (col >= 2 && row >= 2 && col < w - 2 && row < h - 2)
        grid.push([ref[4 * (j * 32 + i) + 1], 4 * (row * w + col) + 1]);
    }
  const n = grid.length;
  if (n < 540) return false;
  // Normalized correlation of the green channel over the visible chart.
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      let sum = 0,
        total = 0,
        aa = 0,
        bb = 0,
        ab = 0;
      const offset = 4 * (dy * w + dx);
      for (const [a, index] of grid) {
        const b = pixels[index + offset];
        sum += a;
        total += b;
        aa += a * a;
        bb += b * b;
        ab += a * b;
      }
      const variance = n * bb - total * total;
      if (
        variance > 16 * n * n &&
        n * ab - sum * total > 0.32 * Math.sqrt((n * aa - sum * sum) * variance)
      )
        return true;
    }
  return false;
}

let lossTimer;
$("#ar").onclick = async () => {
  if (runtime) {
    exitAR();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    status("Camera unavailable");
    return;
  }
  const camera = new Camera({
    container: stage,
    targets: charts.map((name) => "./" + name + ".ying"),
  });
  runtime = camera;
  $("#ar").textContent = "Exit AR";
  status("Starting camera…");
  let previous;
  function lost() {
    clearTimeout(lossTimer);
    previous = undefined;
    if (anchor.visible) setTracking(false);
    status("Point at the chart");
  }
  camera.addEventListener("frame", ({ detail: frame }) => {
    if (runtime !== camera) return;
    const hit = frame.hits.find((candidate) =>
      matchesChart(camera.video, frame, candidate),
    );
    if (!hit) return lost();
    if (previous !== hit.id && anchor.visible) lost();
    if (previous === hit.id) {
      clearTimeout(lossTimer);
      lossTimer = setTimeout(lost, 240);
      followChart(frame, hit);
    }
    previous = hit.id;
  });
  camera.addEventListener("error", () => {
    if (runtime === camera) exitAR("Camera interrupted");
  });
  try {
    await camera.start();
    if (runtime === camera && !anchor.visible) setTracking(false);
  } catch (error) {
    if (runtime === camera)
      exitAR(
        error.name === "NotAllowedError"
          ? "Allow camera access"
          : "Camera unavailable",
      );
  }
};
addEventListener("pagehide", () => exitAR());
