set -eu
mkdir -p .tools
git show fb5db87:examples/image-tracking/assets/card-example/card.mind > .tools/card.mind
curl -fsSL https://registry.npmjs.org/mind-ar/-/mind-ar-1.2.5.tgz -o .tools/old.tgz
tar xzf .tools/old.tgz -C .tools
curl -fsSL https://docs.opencv.org/4.10.0/opencv.js -o .tools/opencv.js
curl -fsSL https://aframe.io/releases/1.7.1/aframe.min.js -o .tools/aframe.min.js
