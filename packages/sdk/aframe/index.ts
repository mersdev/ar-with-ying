import { Camera, type Frame } from "../index.js";
export function register(aframe: {
  registerComponent: (name: string, definition: object) => void;
}) {
  aframe.registerComponent("ying-target", {
    schema: { src: { type: "string" }, index: { type: "int", default: 0 } },
    init(this: any) {
      const scene = this.el.sceneEl,
        object = this.el.object3D;
      object.visible = false;
      object.matrixAutoUpdate = false;
      const camera = (this.camera = new Camera({
        container: scene,
        targets: this.data.src.split(",").map((url: string) => url.trim()),
      }));
      camera.addEventListener("frame", (e: Event) => {
        const f = (e as CustomEvent<Frame>).detail,
          hit = f.hits.find((h) => h.id === this.data.index);
        if (object.visible !== !!hit) this.el.emit(hit ? "found" : "lost");
        object.visible = !!hit;
        if (hit) {
          scene.camera.fov = 45;
          // Preserve the projection when the contained video is letterboxed.
          const aspect = scene.canvas.clientWidth / scene.canvas.clientHeight;
          scene.camera.aspect = aspect;
          scene.camera.zoom = Math.min(1, (aspect * f.height) / f.width);
          scene.camera.updateProjectionMatrix();
          object.matrix
            .fromArray(hit.matrix)
            .premultiply(scene.camera.matrixWorld);
          object.matrixWorldNeedsUpdate = true;
        }
      });
      camera
        .start()
        .catch((error: Error) => this.el.emit("ying-error", { error }));
    },
    remove(this: any) {
      this.camera.stop();
      this.el.object3D.matrixAutoUpdate = true;
      this.el.object3D.visible = true;
    },
  });
}
