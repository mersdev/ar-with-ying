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
  $("#quick").textContent = planet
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
$("#back").onclick = () => select(null);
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
function magnify(factor, x, y) {
  if (!anchor.visible) return;
  if (!focus && zoom * factor >= 1.5) {
    const rect = stage.getBoundingClientRect();
    select(
      nearest(x ?? rect.left + width / 2, y ?? rect.top + height / 2, Infinity),
    );
    return;
  }
  zoom *= factor;
  if (focus && zoom < 0.62) {
    select(null);
    return;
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
setTracking(false);
renderer.setAnimationLoop(tick);
const gap = () => {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
stage.onpointerdown = (e) => {
  if (!anchor.visible) return;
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
      tilt = T.MathUtils.clamp(tilt + dy * 0.008, Math.PI / 3, Math.PI / 2);
    }
    p.set(e.clientX, e.clientY);
  }
};
stage.onpointerup = (e) => {
  if (!pointers.delete(e.pointerId)) return;
  if (!drag && !focus) {
    const pick = nearest(e.clientX, e.clientY);
    if (pick) select(pick);
  }
};
stage.onpointercancel = (e) => pointers.delete(e.pointerId);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("dialog[open]")) select(null);
});

function status(text) {
  if (message.textContent !== text) message.textContent = text;
}

function setTracking(found) {
  anchor.visible = found;
  renderer.domElement.hidden = !found;
  for (const button of document.querySelectorAll("#tools button, nav button"))
    button.disabled = !found;
  if (!found) {
    pointers.clear();
    select(null);
  } else {
    anchor.position.copy(origin);
    anchor.scale.setScalar(targetScale);
  }
}

function exitAR(text = "Camera off") {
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
    targets: ["./telescope.ying", "./marker.ying"],
  });
  runtime = camera;
  $("#ar").textContent = "Exit AR";
  status("Starting camera…");
  let lastSeen = -Infinity;
  camera.addEventListener("frame", ({ detail: frame }) => {
    if (runtime !== camera) return;
    const hit = frame.hits[0];
    const now = performance.now();
    if (hit) {
      lastSeen = now;
      followChart(frame, hit);
    } else if (now - lastSeen > 240) {
      if (anchor.visible) setTracking(false);
      status("Point at the chart");
    }
  });
  camera.addEventListener("error", () => {
    if (runtime === camera) exitAR("Camera interrupted");
  });
  try {
    await camera.start();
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
