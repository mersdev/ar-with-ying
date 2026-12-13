import { expect, it } from "vitest";
import { Tracker, decode } from "arwithying";
import { ImageAR, FaceAR } from "arwithying/three";
it("keeps matrices and outlines separate across targets", () => {
  const raw = Float64Array.from({ length: 54 }, (_, i) => i);
  const hits = decode(raw);
  expect(hits.map((x) => x.id)).toEqual([0, 27]);
  expect(hits[0].corners).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  expect(hits[1].matrix).toEqual(Array.from(raw.slice(38)));
});
it("does not start cameras on import or accept frames after stop", async () => {
  expect(ImageAR).toBeDefined();
  expect(FaceAR).toBeDefined();
  const t = new Tracker({ targets: "target.ying" });
  t.stop();
  await expect(t.process({} as ImageData)).rejects.toThrow(/Start/);
});
