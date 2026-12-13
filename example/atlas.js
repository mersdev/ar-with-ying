import * as T from "three";
import { GLTFLoader } from "three/GLTFLoader";
import { Camera, loadMarker } from "arwithying";
import { surface, glow } from "./surfaces.js";

const facts = [
  [
    "Mercury",
    0.38,
    "The smallest planet races around the Sun in just 88 Earth days. Its cratered surface records billions of years of impacts.",
  ],
  [
    "Venus",
    2.18,
    "Thick clouds hide a rocky surface. A dense carbon dioxide atmosphere makes Venus hotter than Mercury.",
  ],
  [
    "Earth",
    3.62,
    "Our home is the only world known to support life. Liquid water covers most of its surface.",
  ],
  [
    "Mars",
    5.61,
    "Iron minerals give Mars its rusty color. Its volcano Olympus Mons towers more than 20 km above the surrounding plains.",
  ],
  [
    "Jupiter",
    0.92,
    "The largest planet has no solid surface. Its Great Red Spot is a giant storm that has lasted for centuries.",
  ],
  [
    "Saturn",
    3.95,
    "Saturn’s rings are made of countless fragments of ice, rock and dust. Each piece follows its own orbit.",
  ],
  [
    "Uranus",
    2.65,
    "Uranus rotates almost on its side. Its unusual tilt produces seasons lasting about 21 Earth years each.",
  ],
  [
    "Neptune",
    5.96,
    "The outermost planet takes about 165 Earth years to circle the Sun. Powerful winds sweep its blue atmosphere.",
  ],
];
const $ = (s) => document.querySelector(s);
const stage = $("#sky"),
  message = $("[role=status]"),
  card = $("#card");
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.append(renderer.domElement);
const scene = new T.Scene(),
  overview = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 200),
  liveCamera = new T.PerspectiveCamera(45, 1, 0.01, 100);
overview.position.z = 60;
const anchor = new T.Group(),
  view = new T.Group(),
  plane = new T.Group(),
  paths = new T.Group();
scene.add(anchor, new T.HemisphereLight(0xfff3e0, 0xbca292, 2));
anchor.add(view);
view.add(plane);
plane.add(paths);
const stars = new T.BufferGeometry(),
  coords = [];
for (let i = 0; i < 2800; i++)
  coords.push((Math.random() - 0.5) * 64, (Math.random() - 0.5) * 85, -30);
stars.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
const backdrop = new T.Points(
  stars,
  new T.PointsMaterial({
    size: 1.5,
    color: 0xc0ddff,
    opacity: 0.62,
    transparent: true,
  }),
);
scene.add(backdrop);

let focus = null,
  zoom = 1,
  tilt = 0.61,
  turn = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let runtime = null,
  width = 0,
  height = 0,
  half = 0,
  portrait = false;
function resize() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  portrait = width <= 760 || height > width;
  half = Math.max(8.7, (12.3 * height) / width);
  overview.top = half;
  overview.bottom = -half;
  overview.right = (half * width) / height;
  overview.left = -overview.right;
  overview.updateProjectionMatrix();
  if (!runtime) renderer.setSize(width, height, false);
}
addEventListener("resize", resize);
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
  const { center, radius } = mesh.geometry.boundingSphere;
  const distance = center.length();
  mesh.geometry.center();
  if (name !== "Rings") mesh.material = surface(name, mesh.material.color);
  return { mesh, distance, radius };
}
const sun = part("Sun").mesh;
plane.add(sun, glow());
const planets = facts.map(([name, angle, description], i) => {
  const { mesh, distance, radius } = part(name),
    body = new T.Group();
  body.add(mesh);
  if (name === "Saturn") body.add(part("Rings").mesh);
  plane.add(body);
  const orbit = new T.EllipseCurve(0, 0, distance, distance)
    .getPoints(160)
    .map((p) => new T.Vector3(p.x, 0, p.y));
  paths.add(
    new T.LineLoop(
      new T.BufferGeometry().setFromPoints(orbit),
      new T.LineBasicMaterial({
        color: 0x95bde7,
        opacity: 0.32,
        transparent: true,
      }),
    ),
  );
  const button = document.createElement("button"),
    label = document.createElement("button");
  label.textContent = name;
  label.tabIndex = -1;
  button.innerHTML = "<i></i>" + name;
  button.style.setProperty("--color", "#" + modelColor(i));
  $("nav").append(button);
  $("#labels").append(label);
  const planet = {
    name,
    angle,
    description,
    body,
    mesh,
    distance,
    radius,
    button,
    label,
    index: i,
    screen: new T.Vector3(),
  };
  button.onclick = label.onclick = () => select(planet);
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
  focus = planet;
  zoom = 1;
  card.hidden = !planet;
  $("#intro").hidden = !!planet;
  $("#labels").hidden = !!planet;
  paths.visible = !planet;
  for (const p of planets) {
    p.button.setAttribute("aria-pressed", String(p === planet));
    p.body.visible = !planet || planet === p;
  }
  sun.visible = !planet;
  plane.children.find((o) => o.isSprite).visible = !planet;
  if (planet) {
    $("#number").textContent = "PLANET 0" + (planet.index + 1) + "  /  08";
    $("#card h2").textContent = planet.name;
    $("#card p").textContent = planet.description;
  } else {
    turn = 0;
    tilt = 0.61;
  }
}
$("#back").onclick = () => select(null);
function motion() {
  $("#pause").textContent = paused ? "▶" : "Ⅱ";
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
const dest = new T.Vector3(),
  center = new T.Vector3();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const camera = runtime ? liveCamera : overview;
  plane.rotation.set(runtime ? Math.PI / 2 : tilt, turn, 0, "XYZ");
  for (const p of planets) {
    if (!paused && !focus)
      p.angle += (dt * 0.18) / Math.pow(p.distance / 1.7, 1.5);
    if (!paused) p.mesh.rotation.y += dt * 0.19;
    p.body.position.set(
      Math.cos(p.angle) * p.distance,
      0,
      Math.sin(p.angle) * p.distance,
    );
  }
  const extent = Math.min(half, overview.right);
  const radius = focus?.name === "Saturn" ? 1.12 : focus?.radius;
  const size = focus
    ? (runtime ? 0.28 : extent * (portrait ? 0.36 : 0.43)) / radius
    : runtime
      ? 1 / 23
      : 1;
  const k = 1 - Math.exp(-dt * 7);
  view.scale.setScalar(T.MathUtils.lerp(view.scale.x, size * zoom, k));
  dest.set(0, 0, 0);
  if (focus) {
    center
      .copy(focus.body.position)
      .applyQuaternion(plane.quaternion)
      .multiplyScalar(-size * zoom);
    dest.copy(center);
    if (!runtime) {
      if (portrait) dest.y += half * 0.32;
      else dest.x -= overview.right * 0.36;
    }
  }
  view.position.lerp(dest, k);
  renderer.render(scene, camera);
  if (!runtime && !focus) {
    for (const p of planets) {
      p.body.getWorldPosition(p.screen).project(camera);
      const x = ((p.screen.x + 1) * width) / 2,
        y = ((1 - p.screen.y) * height) / 2;
      p.label.style.left = x + "px";
      p.label.style.top =
        y + (p.radius * view.scale.x * height) / (2 * half) + 2 + "px";
      p.label.hidden = x < 12 || x > width - 12 || y < 60 || y > height - 120;
    }
  }
  requestAnimationFrame(tick);
}
select(null);
message.textContent = "Drag to orbit · scroll or pinch to zoom";
requestAnimationFrame(tick);

function nearest(x, y, limit) {
  let picked = null;
  const camera = runtime ? liveCamera : overview;
  const ratio = runtime ? camera.aspect : width / height;
  const w = Math.min(width, height * ratio),
    h = w / ratio;
  for (const p of planets) {
    p.body.getWorldPosition(p.screen).project(camera);
    const d = Math.hypot(
      x - width / 2 - (p.screen.x * w) / 2,
      y - height / 2 + (p.screen.y * h) / 2,
    );
    if (d < limit) {
      picked = p;
      limit = d;
    }
  }
  return picked;
}
function magnify(factor, x = width / 2, y = height / 2) {
  zoom *= factor;
  if (focus && zoom < 0.62) {
    select(null);
    return;
  }
  if (!focus && factor > 1 && zoom > 1.3) {
    const pick = nearest(x, y, Math.max(55, width * 0.12));
    if (pick) {
      select(pick);
      return;
    }
  }
  zoom = T.MathUtils.clamp(zoom, focus ? 0.63 : 0.72, focus ? 1.8 : 3);
}
$("#in").onclick = () => magnify(1.25);
$("#out").onclick = () => magnify(0.8);
stage.onwheel = (e) => {
  e.preventDefault();
  magnify(Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
};
const pointers = new Map();
let drag = false;
const gap = () => {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
stage.onpointerdown = (e) => {
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
  drag = pointers.size > 1;
};
stage.onpointermove = (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 2) {
    const before = gap();
    p.set(e.clientX, e.clientY);
    const [a, b] = pointers.values();
    if (before > 0) magnify(gap() / before, (a.x + b.x) / 2, (a.y + b.y) / 2);
  } else {
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!drag && Math.hypot(dx, dy) < 4) return;
    drag = true;
    if (focus) {
      focus.mesh.rotation.y += dx * 0.012;
      focus.mesh.rotation.x += dy * 0.012;
    } else {
      turn += dx * 0.009;
      tilt = T.MathUtils.clamp(tilt + dy * 0.008, 0.18, 1.45);
    }
    p.set(e.clientX, e.clientY);
  }
};
stage.onpointerup = (e) => {
  pointers.delete(e.pointerId);
  if (!drag && !focus && anchor.visible) {
    const pick = nearest(e.clientX, e.clientY, 36);
    if (pick) select(pick);
  }
};
stage.onpointercancel = (e) => pointers.delete(e.pointerId);
addEventListener("keydown", (e) => {
  if (e.key === "Escape") select(null);
});

function exitAR(text = "Drag to orbit · scroll or pinch to zoom") {
  runtime?.stop();
  runtime = null;
  anchor.matrixAutoUpdate = true;
  anchor.matrix.identity();
  anchor.visible = true;
  backdrop.visible = true;
  document.body.classList.remove("live");
  $("#ar").textContent = "Start AR";
  select(null);
  resize();
  view.scale.setScalar(1);
  view.position.setScalar(0);
  message.textContent = text;
}
$("#ar").onclick = async () => {
  if (runtime) {
    exitAR();
    return;
  }
  if (!navigator.mediaDevices) {
    message.textContent = "Camera requires HTTPS or localhost.";
    return;
  }
  try {
    message.textContent = "Starting camera…";
    const camera = (runtime = new Camera({
      container: stage,
      targets: customMarker ?? "./marker.ying",
    }));
    select(null);
    anchor.matrixAutoUpdate = false;
    anchor.visible = false;
    backdrop.visible = false;
    view.scale.setScalar(1 / 23);
    view.position.setScalar(0);
    document.body.classList.add("live");
    $("#ar").textContent = "Exit AR";
    camera.addEventListener("frame", ({ detail: f }) => {
      if (runtime !== camera) return;
      if (liveCamera.aspect !== f.width / f.height) {
        liveCamera.aspect = f.width / f.height;
        liveCamera.updateProjectionMatrix();
      }
      if (
        renderer.domElement.width !==
        Math.floor(f.width * renderer.getPixelRatio())
      )
        renderer.setSize(f.width, f.height, false);
      const hit = f.hits[0];
      anchor.visible = !!hit;
      if (hit) {
        anchor.matrix.fromArray(hit.matrix);
        anchor.matrixWorldNeedsUpdate = true;
      }
      message.textContent = hit
        ? "Marker locked · select a planet"
        : "Point the camera at the full marker";
    });
    camera.addEventListener("error", (e) => exitAR(String(e.detail)));
    await camera.start();
  } catch (e) {
    exitAR("Camera unavailable. Check camera access and retry.");
  }
};
let customMarker;
$("#custom").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (runtime) exitAR();
  $("#ar").disabled = true;
  try {
    customMarker = await loadMarker(file);
    message.textContent = file.name + " ready · start AR";
  } catch (err) {
    message.textContent = String(err);
  } finally {
    $("#ar").disabled = false;
    e.target.value = "";
  }
};
addEventListener("pagehide", () => exitAR());
