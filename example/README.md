# Solar Atlas

[Open the viewer](https://mersdev.github.io/ar-with-ying/example/) or serve this folder over HTTPS or localhost. The source import map uses hosted modules. To use your local SDK, run `npm run wasm`, `npm run site` and `npx vite preview` at the repository root and open /example/.

Use a second screen or print marker.png. Select Start AR and point at the whole picture. Upload replaces the marker until reload. Without a camera you can still drag, pinch, scroll, pause, and select planets. Escape returns to the overview.

Edit the orbit and planet information in atlas.js and materials in surfaces.js. Preserve mesh names when editing solar.forma. Rebuild from the repository root with

```sh
forma eval --strict --scene --out example/solar.glb example/solar.forma
cargo run --release -p ying-cli -- example/marker.png example/marker.ying
```

The illustration was generated using [this prompt](marker-prompt.md). The planets are stylized and their relative sizes, distances and motion are exaggerated for visibility.
