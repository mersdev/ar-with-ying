import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
let face: FaceLandmarker;
self.onmessage = async ({ data: d }) => {
  try {
    if (d.face) {
      face = await FaceLandmarker.createFromOptions(
        await FilesetResolver.forVisionTasks(d.face),
        {
          baseOptions: { modelAssetPath: d.face + "/face_landmarker.task" },
          runningMode: "VIDEO",
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        },
      );
      self.postMessage({});
      return;
    }
    const start = performance.now(),
      { image, time, budget, focal } = d;
    if (face) {
      const result = face.detectForVideo(image, time);
      self.postMessage({
        landmarks: result.faceLandmarks[0],
        expressions: result.faceBlendshapes[0]?.categories,
        transform: result.facialTransformationMatrixes[0]?.data,
        ms: performance.now() - start,
      });
    }
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
