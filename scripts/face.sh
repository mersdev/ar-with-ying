set -eu
mkdir -p public/face
cp node_modules/@mediapipe/tasks-vision/wasm/vision_wasm* public/face/
curl -fsSL https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -o public/face/face_landmarker.task
node_modules/.bin/esbuild packages/sdk/face/worker.ts --bundle --format=iife --outfile=public/face/worker.js
