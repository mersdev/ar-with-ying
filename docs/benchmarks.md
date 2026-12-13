# Desktop validation

For later emulator and phone runs see [Android verification](android-validation.md). This page describes the initial desktop baseline.

Apple Silicon Mac, Chrome, 540×960 canvas. The repository includes a single camera photograph of a printed logo. The eight approximate logo coordinates in benchmarks/run.ts are a visual estimate, not calibrated ground truth. The native and browser decoders resample differently. Motion is synthesized by translating the photo horizontally. No real mobile sequence was available.

| Run | Observation |
| --- | --- |
| Original 1.2.5, npm distribution | 35 ms setup, 3641 ms first detect/match, 609 ms first update, later updates mostly 2–3 ms |
| Ying SIMD, 61 stationary frames | 61 hits, 42.5 ms worker setup, 32.3 ms first frame, 1.4 ms median capture through canvas stroke submission |
| Ying SIMD, 61 translated frames | 61 hits, 5.6 ms median, 4.23 px mean corner distance |
| Ying scalar, 61 stationary frames | 61 hits, 5.3 ms median, 1.69 px mean corner distance |
| Ying SIMD, 3,000 stationary frames | 3,000 hits, 5.3 ms median, 2 ms worker median, WASM memory stabilized at 5,570,560 bytes |
| Approximate stationary corner distance | 1.70 px Ying, 2.45 px legacy using final pose and 45° vertical projection |
| Native Criterion, steady state | 0.296 ms per grayscale frame, 48 points |
| OpenCV.js 4.10, LK only | 1.9 ms median for 48 features, 9×9 windows, three levels |
| MediaPipe worker, square face fixture | 4/4 frames, 478 landmarks, 52 scores, 11.2 ms median inference |
| Three.js smoke test | Both adapters rendered, found and lost events passed |
| Encoded still photo, H.264 at 24 fps | 60/60 frames through the video capture path |

These timings come from separate desktop runs. Browser scheduling and warm-up account for substantial variation. The legacy loop excludes capture and drawing. The Ying loop includes canvas readback, message transfer, grayscale, WASM, return and outline submission. Neither measures display scanout. No latency or jitter improvement percentage can be inferred. Heap snapshots were about 8.5 MB legacy and 2.8 MB Ying at the end of the long run. Chrome's main-thread heap omits worker, graphics and other process memory. Total device memory is unmeasured.

The old controller, entry and UI concatenated gzip stream measured 374,589 bytes. The new WASM variants are approximately 38 KB gzip each, with one loaded per session. The tracker, camera and worker JS together measure about 3.6 KB gzip before generated bindings. The target is 39,841 bytes versus the prior 256,972-byte file. The full demo asset directory including both variants and both fixture photos is about 2.11 MB compressed, excluding optional face assets. The initial studio page loads roughly 1.82 MB including the sample photo, target, worker and one WASM variant. The optional local face directory is about 23 MB uncompressed including both variants. Run node scripts/sizes.mjs after building and packing for exact component sizes.

## Reproduce

Run the README setup and checks. With the dev server running, use OpenCLI to open the following pages and read the report after completion.

- /benchmarks/ for stationary frames. Add ?motion, ?scalar, ?frames=3000 or ?face&frames=4.
- /tests/render.html for WebGL image and face adapter checks.
- Run sh scripts/baseline.sh to stage isolated reference files. Open /benchmarks/legacy.html and /benchmarks/opencv.html. The /tests/aframe.html smoke check emitted found with A-Frame 1.7.1 and a simulated camera stream. The legacy fixture comes from Git history. Never deploy the development server or .tools.
- After packing, copy tests/packed.html, examples/card.png and examples/test-card.png to dist/. Run npm exec vite preview and open /packed.html for the browser compiler and two-target SDK check. Rebuild to clear test files.

## Phone release gate

Use trusted HTTPS on physical Safari/iPhone and Chrome/Android devices. Display the reference on a second screen. Record startup excluding permission, acquire and reacquire time, per-frame latency percentiles, tracking and render FPS, stationary corner RMS jitter and whole-process peak memory. Repeat the same camera path and lighting on the baseline. Test rotation, perspective, occlusion, fast motion, a distractor scene, camera switching, stopping and restarting, face mesh and accessory occlusion. Run for at least 30 minutes and inspect thermal throttling and memory growth. Save the same recording for both engines.

Provisional goals are under 500 KB compressed WASM, 50 KB wrapper, 10 ms tracking compute and 300 ms warm startup, 30 tracking FPS, 60 rendering FPS on capable devices and under 100 MB total memory. The 50% jitter and 30% latency improvements remain unverified. Do not treat this build as a production release.
