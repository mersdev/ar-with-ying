# Android verification

## Phone recording

The 13.5-second Android Chrome screen recording supplied by the user shows a QR screen before the blue logo appears. At about 5 seconds the green outline locks and follows the logo as the phone moves back. The final display reads 266/324 updates tracked, zero losses after acquisition, first lock 2,053 ms after the camera started, p95 capture-to-result latency 39 ms. Initial time includes pointing at the QR code. The clip does not contain deliberate full occlusion or camera switching. The phone model and Chrome version were unavailable.

That build scheduled work on display refresh and checked video.currentTime. Its FPS may include duplicate video frames. The SDK now uses requestVideoFrameCallback where available, with the display callback as fallback. The new timing path needs another physical-device run.

An offline 30 Hz replay of the compressed, cropped camera area from seconds 3.4–12.1 found the target on frame 53 and tracked 208/261 frames, with one single-frame loss. This includes the overlay and resampling, so it cannot reproduce the original input. The private recording is excluded from this repository.

## Android 15 ARM64 emulator

Chrome 124.0.6367.219 on API 35, emulator 37.3.10, 720×1600 display. The local demo used a 480×640 simulated rear camera through ADB reverse. The image rotated with a complete blackout for three seconds in each 12-second cycle. No physical webcam was used.

| Check | Observed |
| --- | --- |
| First lock with target already visible | 73 ms |
| 14-second camera run | 173/221 frames, one expected loss, automatic recovery, 10 ms p95 |
| Camera permission, rear/front/rear switch, stop and restart | Passed |
| Packed compiler and two-target tracking | Two hits from the same compiled reference |
| Different sizes and rotations | All nine positive cases acquired, maximum corner error 11.5 px upside down, unrelated photo rejected |
| SIMD horizontal motion replay | 61/61 hits, 2.9 ms median, 0.8 ms median worker time |
| Scalar stationary replay | 61/61 hits, 2.8 ms median |
| Face fixture | 61/61 detections, 478 landmarks and 52 expression scores, 14.6 ms median |
| Three.js and A-Frame smoke pages | Image and face rendering passed, A-Frame reported found |

The virtual camera delivered about 16 processed frames/s. A physical 30 FPS result and 60 FPS rendering remain unverified. Simulated camera placement depends on the virtual scene and emulator version. The replay video is recorded from the virtual screen and remuxed at 30 fps. Use the counters for timing.

## Repeatable comparisons

After building and packing, run `sh scripts/baseline.sh`, then `sh scripts/check-pages.sh`. Serve dist locally with Vite preview. The staged comparison files are for local testing only. Rebuild before distribution. For geometry and renderer checks, use the dev server and /tests/geometry.html, /tests/render.html and /tests/aframe.html.

- /compare.html alternates processing order on identical noisy stationary frames. Each engine receives 10 warmups and 120 measured frames at simulated 30 Hz timestamps. Both include filtering and corner projection. RMS measures corner deviation from each engine's mean, not absolute ground truth. The emulator returned 120/120 hits for each. MindAR measured 0.200 px RMS and 5.3 ms median. Ying measured 0.025 px RMS and 2.0 ms median. Desktop Chrome timing varied, including a run with MindAR at 5.4 ms and Ying at 7.3 ms. These results do not establish a general mobile speedup.
- /soak.html runs 54,000 translated frames on desktop Chrome. The run took 395.5 seconds and tracked 54,000/54,000, with 9.7 ms p95 processing time and 3.02 px p95 top-left corner error against approximate bounds. WASM linear memory was 5,570,560 bytes after 500 frames and never exceeded that sample. This is an accelerated replay.

## Camera memory investigation

The first Android runs used canvas readback. The active Chrome renderer reached 209,191 KiB proportional set size (PSS) during repeated occlusion. Moving canvas readback to the worker still exceeded the memory goal. The camera now transfers supported unscaled VideoFrames and reads their luminance plane into reusable storage. Chrome's packed SDK check returned matching corners for RGBA, I420 and NV12. The SDK retains a canvas fallback for resizing, unsupported formats and transfer failures. The original memory peak may still occur on that fallback.

For the extended run, the emulator stayed on the camera page with the same virtual video looping. Samples were taken with adb shell dumpsys meminfo against the foreground sandboxed renderer PID every ten seconds. PSS apportions shared memory. RSS counts all resident pages including shared pages. Neither measures the entire browser, GPU or device. The run exercised the direct frame path. Fallback error handling was tested separately.

### Extended run result

The active renderer completed 1,813 seconds of sampling with 181 observations. PSS started at 35,327 KiB, peaked at 67,222 KiB (65.6 MiB), and ended at 65,526 KiB. The final renderer RSS was 215,320 KiB, including shared pages. This does not certify the whole-app 100 MB goal.

The camera summary showed 21,945 tracked frames out of 29,241 (75.05%), 152 losses and tracking restored at the end. The target was deliberately absent 25% of the time, for three seconds every 12 seconds. The count is consistent with the scheduled blackouts. First lock took 74 ms and p95 capture-to-result latency was 2 ms. Frame delivery was approximately 16 fps. The 30-minute run does not establish thermal stability on a real phone. The final build also passed a short camera and switch retest, the packed RGBA/I420/NV12 check and the Three.js render page on Android.
