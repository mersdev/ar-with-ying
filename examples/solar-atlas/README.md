# Solar Atlas

[Open the viewer](https://mersdev.github.io/ar-with-ying/examples/solar-atlas/) or serve this folder over HTTPS or localhost. The import map uses the published npm package. To use your local SDK, run `npm run wasm`, `npm run site` and `npx vite preview` at the repository root and open /examples/solar-atlas/.

Open the page on a desktop to see the QR code and marker together. Scan the code with a phone, choose Start AR, and point the camera at the telescope chart. The previous compass chart is also recognized. Without a camera you can still drag, pinch, scroll, pause, and select planets. Escape returns to the overview.

Edit the orbit and planet information in atlas.js and materials in surfaces.js. Preserve mesh names when editing solar.forma. Rebuild from the repository root with

```sh
forma eval --strict --scene --out examples/solar-atlas/solar.glb examples/solar-atlas/solar.forma
cargo run --release -p ying-cli -- examples/solar-atlas/telescope.png examples/solar-atlas/telescope.ying
```

The illustration was generated using [this prompt](marker-prompt.md). The planets are stylized and their relative sizes, distances and motion are exaggerated for visibility.
