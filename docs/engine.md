# Engine notes

The compiler detects FAST-9 corners on progressively smaller grayscale images. It suppresses nearby corners and rotates a fixed 128-comparison BRIEF pattern using the local intensity centroid. Compilation and runtime share ying-core. The native CLI uses the image crate. The browser compiler consumes decoded canvas pixels.

## Target v1

All numbers are little endian. The 17-byte header contains ASCII YING, version byte 1, width, height and feature count as u32. Each 38-byte record contains three f32 values (x, y, pyramid scale), a 16-byte descriptor, a row-major 3×3 grayscale patch and a one-byte population count. Records are sorted by that count for bounded Hamming search. The reader validates record lengths, dimensions, feature limits, index order and finite coordinate ranges. Patches are stored for reference. Current optical flow uses successive live frames. There is no embedded photograph.

## Tracking

The engine reuses consecutive three-level pyramids, detector scratch storage, RGBA conversion output and point lists. Acquisition matches oriented descriptors using Hamming distance and a nearest-neighbor ratio. Two-point similarity and four-point homography hypotheses seed RANSAC. Refit inliers, decompose the calibrated plane and refine six pose parameters by minimizing reprojection error. Newly acquired poses seed additional points inside the projected plane. Tracking uses pyramidal Lucas–Kanade and rejects high patch errors. Fewer than six points trigger reacquisition. Pose smoothing uses a speed-adaptive One Euro style cutoff and quaternion slerp.

The worker selects SIMD through a validation probe. Pass `simd: false` for scalar. The camera schedules processing on newly presented video frames when supported. For unscaled, upright I420 or NV12 video it transfers a VideoFrame to the worker, reuses storage for copyTo and passes the 8-bit Y plane to Rust. Other formats, scaling and failed transfers use canvas RGBA readback. Standalone ImageData calls transfer the input buffer. wasm-bindgen copies bytes into linear memory. No JS view survives a memory growth. Each hit returns 27 doubles including ID, point count, height/width ratio, eight corner coordinates and sixteen matrix entries. Output and browser capture still allocate per frame. No claim of zero-copy capture.

The camera allows one in-flight frame and adapts the long edge between 640 and 960 pixels based on average latency and point count. Search cadence and point budget also change with load. Three renders separately on animation frames. Fixed intrinsics, repeated textures, motion blur, grazing angles, occlusion and accumulated flow drift can affect results. Face inference needs WebGL and worker OffscreenCanvas support. A-Frame integration is experimental.

## Dependency scope

Rust workspace dependencies are locked in Cargo.lock. nalgebra (Apache-2.0), wasm-bindgen (MIT OR Apache-2.0) and the Rust code implement runtime tracking. image (MIT OR Apache-2.0) decodes CLI input. Criterion (MIT OR Apache-2.0) is development only. Vite, Vitest and Three.js use MIT licenses. A-Frame (MIT) is supplied by the host. MediaPipe Tasks Vision (Apache-2.0) is pinned to a release candidate in the SDK workspace and bundled into the optional classic worker so its loader can use importScripts. The face setup script downloads Google's Face Landmarker float16 model version 1. Review model redistribution terms before publishing those optional files. OpenCV.js and the previous SDK are only used in local comparison pages. No production dependency on either.

The package tarball excludes the staged face model and face worker. The demo build copies public/face if present. Browser clients load those files only when face mode starts.
