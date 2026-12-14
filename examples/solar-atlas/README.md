# Solar Atlas

[Open the viewer](https://mersdev.github.io/ar-with-ying/examples/solar-atlas/) or serve this folder over HTTPS or localhost. The import map uses the published npm package. To use your local SDK, run `npm run wasm`, `npm run site` and `npx vite preview` at the repository root and open /examples/solar-atlas/.

Open the page on a desktop to see the QR code and marker together. On mobile, allow camera access and point at the telescope chart or the older compass chart. The system appears at a 75° angle only while the chart is tracked. Pinch to zoom the solar system or the selected planet. Tap a planet for a quick description. Drag to rotate and tap its name for more facts. Use Planets for the full list and tutorial.

Edit the orbit and planet information in atlas.js and materials in surfaces.js. Preserve mesh names when editing solar.forma. Rebuild from the repository root with

```sh
forma eval --strict --scene --out examples/solar-atlas/solar.glb examples/solar-atlas/solar.forma
cargo run --release -p ying-cli -- examples/solar-atlas/telescope.png examples/solar-atlas/telescope.ying
```

The illustration was generated using [this prompt](marker-prompt.md). The planets are stylized and their relative sizes, distances and motion are exaggerated for visibility.
