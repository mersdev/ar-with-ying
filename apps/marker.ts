import { loadMarker } from "arwithying";
import sample from "../examples/card.ying?url";
import reference from "../examples/card.png";

export function markerPicker(onChange: () => void) {
  document.querySelector(".picker")!.innerHTML = `
    <a id="reference" target="_blank" rel="noopener" aria-label="View marker in a new tab">
      <img id="marker-preview" alt="Selected marker">
    </a>
    <label>Upload marker
      <input id="marker" type="file" accept=".ying,.png,.jpg,.jpeg,image/png,image/jpeg">
    </label>
    <button type="button" id="reset" hidden>Use sample</button>
    <span id="marker-name" role="status"></span>
  `;
  const input = document.querySelector<HTMLInputElement>("#marker")!;
  const reset = document.querySelector<HTMLButtonElement>("#reset")!;
  const label = document.querySelector<HTMLElement>("#marker-name")!;
  const preview = document.querySelector<HTMLImageElement>("#marker-preview")!;
  const link = document.querySelector<HTMLAnchorElement>("#reference")!;
  let target: string | Uint8Array = sample;
  let url: string | undefined;
  let name = "Sample marker";

  function select(file?: File, bytes?: Uint8Array) {
    if (url) URL.revokeObjectURL(url);
    url =
      file && !/\.ying$/i.test(file.name)
        ? URL.createObjectURL(file)
        : undefined;
    target = bytes ?? sample;
    const source = file ? url : reference;
    link.hidden = !source;
    preview.hidden = !source;
    if (source) preview.src = link.href = source;
    name = file?.name ?? "Sample marker";
    label.textContent = name;
    reset.hidden = !file;
  }

  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    onChange();
    input.disabled = reset.disabled = true;
    label.textContent = "Preparing marker…";
    try {
      select(file, await loadMarker(file));
    } catch (error) {
      label.textContent = `${name} · ${error instanceof Error ? error.message : error}`;
    } finally {
      input.disabled = reset.disabled = false;
    }
  };
  reset.onclick = () => {
    onChange();
    select();
  };
  select();
  return () => {
    if (input.disabled)
      throw Error("Wait for the marker to finish processing.");
    return target;
  };
}
