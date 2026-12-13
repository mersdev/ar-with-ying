import {
  BufferGeometry,
  BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  DoubleSide,
} from "three";
import {
  Camera,
  type CameraOptions,
  type ImageOptions,
  type FaceOptions,
  type Frame,
} from "../index.js";
import { triangles } from "../face/triangles.js";
class Anchor extends EventTarget {
  group = new Group();
  constructor() {
    super();
    this.group.visible = false;
    this.group.matrixAutoUpdate = false;
  }
  on(name: "found" | "lost" | "click", fn: () => void) {
    this.addEventListener(name, fn);
    return () => this.removeEventListener(name, fn);
  }
  update(matrix?: Matrix4) {
    if (matrix) this.group.matrix.copy(matrix);
    this.group.matrixWorldNeedsUpdate = true;
    if (this.group.visible !== !!matrix) {
      this.group.visible = !!matrix;
      this.dispatchEvent(new Event(matrix ? "found" : "lost"));
    }
  }
}
class AR extends Camera {
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly renderer = new WebGLRenderer({ alpha: true, antialias: true });
  protected anchors = new Map<number, Anchor>();
  private frame = 0;
  private projection = new Matrix4();
  constructor(opts: CameraOptions) {
    super(opts);
    this.camera = new PerspectiveCamera(opts.fov ?? 45, 1, 0.01, 100);
    if (getComputedStyle(opts.container).position === "static")
      opts.container.style.position = "relative";
    const canvas = this.renderer.domElement;
    canvas.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;object-fit:contain";
    this.addEventListener("frame", (e) => {
      const f = (e as CustomEvent<Frame>).detail;
      if (canvas.width !== f.width || canvas.height !== f.height) {
        this.renderer.setSize(f.width, f.height, false);
        this.camera.aspect = f.width / f.height;
        this.camera.updateProjectionMatrix();
      }
      this.applyFrame(f);
    });
    canvas.onclick = (e) => {
      const box = canvas.getBoundingClientRect(),
        scale = Math.min(box.width / canvas.width, box.height / canvas.height);
      const x =
          (2 * (e.clientX - box.left - box.width / 2)) / (scale * canvas.width),
        y =
          (-2 * (e.clientY - box.top - box.height / 2)) /
          (scale * canvas.height);
      for (const anchor of this.anchors.values()) {
        if (!anchor.group.visible) continue;
        this.projection
          .multiplyMatrices(this.camera.projectionMatrix, anchor.group.matrix)
          .invert();
        const a = new Vector3(x, y, -1).applyMatrix4(this.projection),
          b = new Vector3(x, y, 1).applyMatrix4(this.projection);
        a.lerp(b, a.z / (a.z - b.z));
        if (
          Math.abs(a.x) <= 0.5 &&
          Math.abs(a.y) <= 0.5 * (anchor.group.userData.aspect ?? 1)
        )
          anchor.dispatchEvent(new Event("click"));
      }
    };
  }
  protected applyFrame(f: Frame) {
    for (const [id, a] of this.anchors) {
      const hit = f.hits.find((h) => h.id === id);
      a.group.userData.aspect = hit?.aspect;
      a.update(hit ? new Matrix4().fromArray(hit.matrix) : undefined);
    }
  }
  addAnchor(id: number) {
    let a = this.anchors.get(id);
    if (!a) {
      a = new Anchor();
      this.anchors.set(id, a);
      this.scene.add(a.group);
    }
    return a;
  }
  async start() {
    await super.start();
    if (!this.video.isConnected) return;
    this.options.container.append(this.renderer.domElement);
    const render = () => {
      this.renderer.render(this.scene, this.camera);
      this.frame = requestAnimationFrame(render);
    };
    render();
  }
  stop() {
    super.stop();
    cancelAnimationFrame(this.frame);
    this.renderer.domElement.remove();
    for (const a of this.anchors.values()) a.update();
  }
  dispose() {
    this.stop();
    this.renderer.dispose();
  }
}
export class ImageAR extends AR {
  constructor(options: CameraOptions & ImageOptions) {
    super(options);
  }
}
export class FaceAR extends AR {
  readonly mesh = new Mesh(
    new BufferGeometry(),
    new MeshBasicMaterial({ side: DoubleSide, colorWrite: false }),
  );
  private rotation = new Quaternion();
  private positions = new BufferAttribute(new Float32Array(468 * 3), 3);
  private tracked = false;
  constructor(
    options: FaceOptions & {
      container: HTMLElement;
      facingMode?: "user" | "environment";
      fov?: number;
    },
  ) {
    super(options);
    this.mesh.geometry.setIndex(triangles);
    this.mesh.geometry.setAttribute("position", this.positions);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.visible = false;
    this.scene.add(this.mesh);
  }
  protected applyFrame(f: Frame) {
    const points = f.landmarks;
    this.mesh.visible = !!points;
    if (!points) {
      this.tracked = false;
      for (const a of this.anchors.values()) a.update();
      return;
    }
    const height = 2 * Math.tan((this.camera.fov * Math.PI) / 360),
      width = height * this.camera.aspect;
    if (f.transform) {
      const q = new Quaternion().setFromRotationMatrix(
        new Matrix4().extractRotation(new Matrix4().fromArray(f.transform)),
      );
      this.rotation.slerp(q, this.tracked ? 0.45 : 1);
    }
    const position = new Vector3(),
      previous = new Vector3();
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        depth = 1 + p.z * width;
      position.set(
        (p.x - 0.5) * width * depth,
        (0.5 - p.y) * height * depth,
        -depth,
      );
      if (i < 468) {
        if (this.tracked)
          position.lerp(previous.fromBufferAttribute(this.positions, i), 0.45);
        this.positions.setXYZ(i, position.x, position.y, position.z);
      }
      this.anchors
        .get(i)
        ?.update(
          new Matrix4()
            .makeRotationFromQuaternion(this.rotation)
            .setPosition(position),
        );
    }
    this.tracked = true;
    this.positions.needsUpdate = true;
  }
  stop() {
    super.stop();
    this.tracked = false;
    this.mesh.visible = false;
  }
  dispose() {
    super.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
