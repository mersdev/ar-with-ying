#!/bin/sh
# Stage local tests after build and pack. Do not serve this tree publicly.
set -eu
test -f dist/sdk/index.js
cp tests/packed.html tests/soak.html examples/test-card.png examples/card.png examples/card.ying dist/
if test -f .tools/card.mind; then
  mkdir -p dist/legacy
  cp .tools/package/dist/mindar-image.prod.js .tools/package/dist/controller-mGt1s8dJ.js .tools/package/dist/ui-fBadYuor.js dist/legacy/
  git show fb5db87:src/libs/one-euro-filter.js > dist/legacy/filter.js
  cp benchmarks/compare.mjs .tools/card.mind dist/
  echo '<!doctype html><title>Paired replay</title><body>Running<script type="module" src="./compare.mjs"></script>' > dist/compare.html
fi
