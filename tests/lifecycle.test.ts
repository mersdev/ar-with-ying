import { afterEach, expect, it, vi } from "vitest";
import { Camera, Tracker } from "arwithying";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const target = new Uint8Array([1]);
function mockCamera(getUserMedia: ReturnType<typeof vi.fn>) {
  const video = {
    style: {},
    pause: vi.fn(),
    play: vi.fn(),
    remove: vi.fn(),
    hasAttribute: () => false,
    srcObject: null,
  };
  vi.stubGlobal("document", {
    createElement: (name: string) =>
      name === "video"
        ? video
        : {
            getContext: () => ({
              drawImage: vi.fn(),
              getImageData: () => ({ data: new Uint8ClampedArray(4) }),
            }),
          },
  });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.spyOn(Tracker.prototype, "start").mockResolvedValue();
  const container = { prepend: vi.fn() } as unknown as HTMLElement;
  return new Camera({ container, targets: target });
}
it("releases the previous stream on switch and stops idempotently", async () => {
  const stop = vi.fn();
  const get = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
  const camera = mockCamera(get);
  await camera.start();
  await camera.switchCamera();
  expect(get.mock.calls.map(([o]) => o.video.facingMode)).toEqual([
    "environment",
    "user",
  ]);
  expect(stop).toHaveBeenCalledTimes(1);
  camera.stop();
  camera.stop();
  expect(stop).toHaveBeenCalledTimes(2);
  expect(camera.video.srcObject).toBeNull();
});
it("releases a late camera grant after cancellation", async () => {
  const permission = Promise.withResolvers<MediaStream>(),
    stop = vi.fn();
  const camera = mockCamera(vi.fn(() => permission.promise));
  const pending = camera.start();
  await Promise.resolve();
  camera.stop();
  permission.resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream);
  await pending;
  expect(stop).toHaveBeenCalledOnce();
  expect(camera.video.play).not.toHaveBeenCalled();
});
it("can restart after permission denial", async () => {
  const get = vi
    .fn()
    .mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"))
    .mockResolvedValue({ getTracks: () => [] });
  const camera = mockCamera(get);
  await expect(camera.start()).rejects.toMatchObject({
    name: "NotAllowedError",
  });
  await camera.start();
  expect(camera.video.play).toHaveBeenCalledOnce();
  camera.stop();
});
it("rejects concurrent frames and cancels a pending result without reviving a stopped worker", async () => {
  const terminate = vi.fn();
  vi.stubGlobal(
    "Worker",
    class {
      terminate = terminate;
      onmessage!: (e: object) => void;
      postMessage(data: { targets?: unknown }) {
        if (data.targets) this.onmessage({ data: {} });
      }
    },
  );
  const tracker = new Tracker({ targets: target });
  await tracker.start();
  const image = {
    width: 32,
    height: 32,
    data: new Uint8ClampedArray(4096),
  } as ImageData;
  const frame = tracker.process(image);
  await expect(tracker.process(image)).rejects.toThrow(/busy/);
  tracker.stop();
  await expect(frame).rejects.toThrow(/Stopped/);
  expect(terminate).toHaveBeenCalledOnce();
  await expect(new Tracker({ targets: [] }).start()).rejects.toThrow(
    /Missing target/,
  );
  expect(terminate).toHaveBeenCalledTimes(2);
});
it("requests one callback for new video frames and cancels it on stop", async () => {
  const camera = mockCamera(vi.fn().mockResolvedValue({ getTracks: () => [] }));
  const request = vi.fn(() => 42),
    cancel = vi.fn();
  Object.assign(camera.video, {
    requestVideoFrameCallback: request,
    cancelVideoFrameCallback: cancel,
  });
  await camera.start();
  expect(request).toHaveBeenCalledOnce();
  expect(requestAnimationFrame).not.toHaveBeenCalled();
  camera.stop();
  expect(cancel).toHaveBeenLastCalledWith(42);
});
it("releases an unmappable frame and retries through the canvas", async () => {
  const camera = mockCamera(vi.fn().mockResolvedValue({ getTracks: () => [] }));
  const release = vi.fn();
  vi.stubGlobal(
    "VideoFrame",
    class {
      format = "I420";
      visibleRect = { width: 480, height: 640 };
      displayWidth = 480;
      displayHeight = 640;
      close = release;
    },
  );
  Object.assign(camera.video, {
    readyState: 4,
    videoWidth: 480,
    videoHeight: 640,
    currentTime: 1,
  });
  const processFrame = vi
    .spyOn(Tracker.prototype, "process")
    .mockRejectedValueOnce(Error("copyTo failed"))
    .mockResolvedValue({
      width: 480,
      height: 640,
      latency: 10,
      hits: [],
      ms: 3,
    });
  await camera.start();
  const tick = vi.mocked(requestAnimationFrame).mock.calls[0][0];
  await tick(0);
  expect(release).toHaveBeenCalledOnce();
  expect(processFrame).toHaveBeenCalledTimes(2);
  expect(processFrame.mock.calls[1][0]).toHaveProperty("data");
  camera.video.currentTime++;
  await tick(1);
  expect(processFrame.mock.calls[2][0]).toHaveProperty("data");
  camera.stop();
});
