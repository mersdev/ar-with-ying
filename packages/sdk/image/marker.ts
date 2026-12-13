import { compile, load } from "./engine.js";

export async function loadMarker(file: File): Promise<Uint8Array> {
  if (/\.ying$/i.test(file.name)) {
    // The v1 reader accepts a 17-byte header and at most 4096 records.
    if (file.size > 17 + 4096 * 38) throw Error("Invalid .ying file.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { mod } = await load();
    const validator = new mod.Tracker();
    try {
      validator.add(bytes);
      return bytes;
    } finally {
      validator.free();
    }
  }

  if (
    !/\.(png|jpe?g)$/i.test(file.name) &&
    !/^image\/(png|jpeg)$/.test(file.type)
  ) {
    throw Error("Choose a PNG, JPEG or .ying file.");
  }
  const image = await createImageBitmap(file);
  try {
    const { width, height } = image;
    if (Math.min(width, height) < 32)
      throw Error("Marker must be at least 32 × 32 pixels.");
    // Bound the compilation cost for large phone photos.
    const scale = Math.min(1, 1600 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return compile(ctx.getImageData(0, 0, canvas.width, canvas.height));
  } finally {
    image.close();
  }
}
