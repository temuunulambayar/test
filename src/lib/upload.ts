export const ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_MB = 25;

/** Checks the file's actual first bytes, not just its name. Returns an error message or null. */
export async function validateImage(f: File): Promise<string | null> {
  if (f.size === 0) return "This file is empty.";
  if (f.size > MAX_MB * 1048576) return `This file is ${(f.size / 1048576).toFixed(0)} MB. The limit is ${MAX_MB} MB.`;
  const b = new Uint8Array(await f.slice(0, 12).arrayBuffer());
  const s = String.fromCharCode(...b);
  const ok = (b[0] === 0xff && b[1] === 0xd8) || s.startsWith("\x89PNG") || (s.startsWith("RIFF") && s.slice(8) === "WEBP");
  if (!ok) return /heic|heif|mif1/i.test(s) ? "HEIC photos aren't supported. Export the photo as JPG first." : "Use a JPG, PNG or WEBP image.";
  const size = await createImageBitmap(f).then((i) => { const r = [i.width, i.height]; i.close(); return r; }).catch(() => null);
  if (!size) return "This image is damaged and can't be opened.";
  if (Math.min(...size) < 200) return `This image is ${size[0]} × ${size[1]} px. It needs at least 200 px on the short side.`;
  return null;
}
