// Run against the packed ESM and the isolated legacy fixture.
import { OneEuroFilter } from "./legacy/filter.js";
import { Controller } from "./legacy/mindar-image.prod.js";
import { Tracker } from "./sdk/index.js";
const report = (r) => (document.body.innerText = JSON.stringify(r));
function project(m) {
  const f = 480 / Math.tan(Math.PI / 8);
  return [
    [0, 372],
    [674, 372],
    [674, 0],
    [0, 0],
  ].flatMap(([x, y]) => {
    const [a, b, z] = [0, 1, 2].map((k) => m[k] * x + m[k + 4] * y + m[k + 12]);
    return [270 - (f * a) / z, 480 + (f * b) / z];
  });
}
const ying = new Tracker({ targets: "./card.ying" });
async function run() {
  const legacy = new Controller({ inputWidth: 540, inputHeight: 960 });
  const filter = new OneEuroFilter({ minCutOff: 0.001, beta: 1000 });
  const photo = new Image();
  await Promise.all([
    legacy.addImageTargets("./card.mind"),
    ying.start(),
    new Promise((resolve, reject) => {
      photo.onload = resolve;
      photo.onerror = reject;
      photo.src = "./test-card.png";
    }),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 540;
  canvas.height = 960;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(photo, 0, 0, 540, 960);
  const image = ctx.getImageData(0, 0, 540, 960),
    source = image.data.slice();
  let seed = 118,
    pose;
  const samples = [[], []],
    elapsed = [[], []];
  for (let i = 0; i < 130; i++) {
    if (i >= 10) {
      for (let j = 0; j < source.length; j += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = (seed >>> 28) - 8;
        for (let k = 0; k < 3; k++) image.data[j + k] = source[j + k] + noise;
      }
      ctx.putImageData(image, 0, 0);
    }
    for (const index of i % 2 ? [1, 0] : [0, 1]) {
      const t = performance.now();
      let corners;
      if (index === 0) {
        pose = pose
          ? await legacy.trackUpdate(pose, await legacy.track(canvas, pose, 0))
          : (await legacy.match((await legacy.detect(canvas)).featurePoints, 0))
              .modelViewTransform;
        if (pose)
          corners = project(
            filter.filter((i * 1000) / 30, legacy._glModelViewMatrix(pose, 0)),
          );
      } else
        corners = (
          await ying.process(ctx.getImageData(0, 0, 540, 960), (i * 1000) / 30)
        ).hits[0]?.corners;
      if (i >= 10) {
        elapsed[index].push(performance.now() - t);
        if (corners) samples[index].push(corners);
      }
    }
    if (i % 20 === 0) report({ i });
  }
  report(
    samples.map((series, index) => {
      const mean = Array.from(
        { length: 8 },
        (_, k) => series.reduce((s, row) => s + row[k], 0) / series.length,
      );
      const variance =
        series
          .flatMap((row) => row.map((v, k) => (v - mean[k]) ** 2))
          .reduce((a, b) => a + b, 0) /
        (4 * series.length);
      const ms = elapsed[index].sort((a, b) => a - b);
      return {
        name: index ? "Ying" : "MindAR",
        hits: series.length,
        rms: Math.sqrt(variance),
        median: ms[60],
        p95: ms[114],
      };
    }),
  );
}
run()
  .catch((e) => report(String(e)))
  .finally(() => ying.stop());
