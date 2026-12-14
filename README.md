# AR with Ying

Experimental WebAR engine for flat natural images and faces. A local Rust compiler produces compact `.ying` targets. Browser tracking runs in a worker, with optional Three.js and A-Frame adapters. Face mode uses a separate, self-hosted MediaPipe worker. No runtime service or cross-origin isolation is required.

**Validation status** Desktop Chrome, Android emulator and native replay checks pass. An Android phone recording showed successful tracking. Physical iPhone testing, extended phone runs and cross-device performance remain open. See [measurements and device protocol](docs/benchmarks.md).

## Solar Atlas and browser modules

[Follow the tutorial](https://mersdev.github.io/ar-with-ying/examples/tutorial/) · [Explore the planets](https://mersdev.github.io/ar-with-ying/examples/solar-atlas/) · [Example source](https://github.com/mersdev/ar-with-ying/tree/main/examples/solar-atlas)

Run `npm run site` after the setup below and serve dist with `npx vite preview`. The hosted SDK works without a bundler.

```js
import { Tracker } from "https://mersdev.github.io/ar-with-ying/sdk/index.js";
```

Install with `npm install arwithying` or use the versioned CDN path `https://cdn.jsdelivr.net/npm/arwithying@0.1.2/index.js`. Map three separately when using the Three adapter. Cross-origin image workers require permission for blob workers and module imports in your content security policy.

## Releases

GitHub Actions tests pull requests and deploys master to GitHub Pages. Bump packages/sdk/package.json and refresh the lockfile before publishing a matching GitHub release such as v0.1.1. The workflow publishes the built tarball with provenance. A manual run on master with publish checked also publishes it. The publish job uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with GitHub OIDC. Keep the npm publisher configured for `mersdev/ar-with-ying` and `release.yml`, with direct publishing enabled and the environment field empty. No npm secret is required.

## Run locally

Use Node 22.12+ and Rust/Cargo 1.92. On Apple Silicon the setup script downloads the matching Rust compiler, standard libraries, linker and wasm-bindgen CLI into the project. On other platforms supply the wasm32-unknown-unknown standard library and wasm-bindgen CLI 0.2.114.

```sh
mkdir -p .tools
export TMPDIR="$PWD/.tools" CARGO_HOME="$PWD/.tools/cargo" npm_config_cache="$PWD/.tools/npm"
sh scripts/setup-mac.sh  # Apple Silicon only
npm ci
npm run wasm
npm run face             # optional, downloads model and stages local assets
npm run dev
```

Open the studio on localhost. The built-in sample outlines the printed logo. Click the marker thumbnail to open it on another screen or print it. Choose **Start camera** to track it. **Replay recording** accepts a local video and uses the same processing path. Camera access requires localhost or trusted HTTPS. Serve the built `dist/` directory over HTTPS to test on phones.

## Upload a marker

In the tracking studio or Android demo, choose **Upload marker** and select a PNG, JPEG, or compiled .ying file. Images are compiled on this device at up to 1600 pixels along the long edge. Start the camera and point it at the same image. **Use sample** restores the default marker. **Replay sample** always uses the bundled photo and marker.

For a custom file input, await `loadMarker(file)` from `arwithying` and pass the returned Uint8Array as `targets` to ImageAR, Tracker, or Camera. The SDK validates .ying files before returning them.

## Make a target

Use `/apps/compiler/` to inspect feature coverage and download a file, or run

```sh
cargo run --release -p ying-cli -- examples/card.png poster.ying
```

Use an upright PNG or JPEG, 32–8192 pixels per dimension. Flatten transparency and bake EXIF orientation into pixels first. Browser color management and orientation handling can change the decoded input. Both compilers use the same Rust feature extractor. The format is described in [engine notes](docs/engine.md). Recompile old reference images from their originals.

## Use the SDK

Run `npm run build && npm run pack` in this workspace. The result is `dist/arwithying-0.1.1.tgz`. Install that tarball in an ESM project. The package includes JavaScript, declarations and both WASM variants. Use a static ESM server with import maps or configure Vite with `worker: { format: "es" }` and `optimizeDeps: { exclude: ["arwithying"] }`. Serve .wasm as application/wasm. Install Three.js separately for the Three adapter.

```ts
import { ImageAR } from "arwithying/three";
import { BoxGeometry, Mesh, MeshNormalMaterial } from "three";

const ar = new ImageAR({ container: document.body, targets: "/poster.ying" });
const anchor = ar.addAnchor(0);
anchor.group.add(new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new MeshNormalMaterial()));
anchor.on("found", () => console.log("Detected"));
anchor.on("lost", () => console.log("Lost"));
anchor.on("click", () => console.log("Tapped"));
await ar.start();
```

Give the container a nonzero height, for example `body { margin: 0; height: 100dvh }`. Pass an array of URLs or Uint8Arrays for simultaneous targets. IDs follow array order. The origin is the target center. Width is one unit, +Y points up, +Z points toward the viewer. Set `fov` to the vertical camera field of view in degrees when known. The default is 45°. Call `switchCamera()`, `stop()` or `dispose()` to switch, stop or release rendering resources. Dispose of your own models separately.

For face mode, run `npm run face` in this repository and serve its `public/face/` directory at `/face/` on the app origin, or pass a custom `faceAssets` directory. Image mode never requests those assets.

```ts
import { FaceAR } from "arwithying/three";

const face = new FaceAR({ container: document.body });
face.addAnchor(168).group.add(glasses);
face.addEventListener("frame", event => console.log((event as CustomEvent).detail.expressions));
await face.start();
```

Face mode tracks one face. Coordinates use approximate depth around one unit from the camera. Fit accessory scale to the preview. The 468-vertex mesh writes depth for occlusion. Set `face.mesh.material.colorWrite = true` and `wireframe = true` on that material to inspect it. The frame event includes normalized landmarks, category scores and the facial transformation matrix.

### Custom renderers

```ts
import { Tracker, compile } from "arwithying";

const bytes = await compile(referenceImageData);
const tracker = new Tracker({ targets: bytes });
await tracker.start();
const frame = await tracker.process(cameraImageData);
for (const hit of frame.hits) draw(hit.matrix, hit.corners);
tracker.stop();
```

Pass `{}` to Tracker for face mode. Each process call transfers ownership of the ImageData buffer. Await it before sending another frame. Matrices are column-major, in camera space. Corners are in input pixels from top left clockwise. The exported Camera class manages capture and emits frame and error events. Supply `recording: file` to loop a video instead.

### A-Frame

Call `register(AFRAME)` from `arwithying/aframe` before scene initialization. Use a transparent scene with a fixed camera and a direct child such as `<a-entity ying-target="src: /poster.ying; index: 0"><a-box scale="0.2 0.2 0.2"></a-box></a-entity>`. The image component owns one camera per instance. Use the Three or standalone API for multiple overlays sharing a camera.

## Checks

```sh
cargo test --workspace
cargo bench --bench tracking -- --quick
npm test
npm run build
npm run pack
node scripts/sizes.mjs
```

The original MIT notice is preserved in [LICENSE](LICENSE). Reference images, face triangle indices and historical benchmark fixtures originate from the previous SDK at fb5db87. MediaPipe software and the optional model retain their respective upstream terms. See [dependency notes](docs/engine.md).

### Android camera check

Run `npm run build:android` to produce an isolated image-only demo in `.tools/android/`. Serve only that directory over HTTPS, or forward a loopback server to a test emulator using `adb reverse tcp:5198 tcp:5198` and open http://localhost:5198/ in Android Chrome. Display examples/card.png on a second screen. Start the camera, tilt the target, hide it for three seconds and bring it back. Stop to read the summary. The demo keeps video on the device.

For a repeatable virtual camera, run `sh scripts/test-camera.sh` with FFmpeg installed. Start the emulator with `-camera-back "videofile:$PWD/.tools/occlusion.mp4" -camera-front "imagefile:$PWD/examples/card.png"`. For offline tracker tests, pipe raw grayscale video at 480×640 and 30 fps to `cargo run --release --example replay`. See [Android results](docs/android-validation.md).
