// Shrinks phone photos before upload (Vercel caps request bodies at 4.5 MB) and encodes them for JSON.

export function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export async function prepare(file) {
  if (!file.type.startsWith("image/")) return { blob: file, type: file.type || "application/pdf", name: file.name };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    if (blob) return { blob, type: "image/jpeg", name: file.name.replace(/\.\w+$/, "") + ".jpg" };
  } catch {
    // send the original
  }
  return { blob: file, type: file.type, name: file.name };
}
