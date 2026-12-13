// prettier-ignore
const simdProbe = Uint8Array.of(
  0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,
  10,10,1,8,0,65,0,253,15,253,98,11
);

export async function load(simd = true) {
  // A module returning a 128-bit vector. Unsupported browsers load only scalar WASM.
  const supported = simd && WebAssembly.validate(simdProbe);
  const mod = supported
    ? await import("../wasm/simd/ying_wasm.js")
    : await import("../wasm/scalar/ying_wasm.js");
  const { memory } = await mod.default();
  return { mod, memory, supported };
}
function gray(image: ImageData) {
  const buffer = new Uint8Array(image.width * image.height);
  const p = image.data;
  for (let i = 0, j = 0; i < p.length; i += 4, j++)
    buffer[j] = (54 * p[i] + 183 * p[i + 1] + 19 * p[i + 2]) >> 8;
  return buffer;
}
export async function compile(image: ImageData) {
  const { mod } = await load();
  return mod.compile(image.width, image.height, gray(image));
}
