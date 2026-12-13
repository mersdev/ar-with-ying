import { compile } from "arwithying";
const input = document.querySelector("input")!,
  canvas = document.querySelector("canvas")!,
  status = document.querySelector("p[role]")!,
  link = document.querySelector("a[download]") as HTMLAnchorElement;
input.onchange = async () => {
  const file = input.files?.[0];
  if (!file) return;
  URL.revokeObjectURL(link.href);
  link.hidden = true;
  input.disabled = true;
  try {
    const image = await createImageBitmap(file);
    const w = (canvas.width = image.width),
      h = (canvas.height = image.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    image.close();
    const bytes = await compile(ctx.getImageData(0, 0, w, h));
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const cells = new Set<number>();
    ctx.fillStyle = "#02ffae";
    for (let i = 17; i < bytes.length; i += 38) {
      const x = view.getFloat32(i, true),
        y = view.getFloat32(i + 4, true);
      cells.add(Math.floor((x / w) * 4) + 4 * Math.floor((y / h) * 4));
      ctx.fillRect(x, y, 3, 3);
    }
    status.textContent = `${view.getUint32(13, true)} corners · ${cells.size}/16 regions · ${bytes.length} bytes. ${cells.size < 8 ? "Sparse coverage may cause jitter." : ""}`;
    link.href = URL.createObjectURL(new Blob([bytes.slice()]));
    link.hidden = false;
  } catch (e) {
    status.textContent = String(e);
  } finally {
    input.disabled = false;
  }
};
