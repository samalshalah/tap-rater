/**
 * Browser only: turns any photo (phone, camera or website image) into a JPEG of at most 2400 px, which also drops
 * location and camera details. `minSide` rejects images too small for Google (250 px).
 */
export async function preparePhoto(file: Blob, minSide = 0): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("This file isn't a photo we can read.")); img.src = url; });
    if (Math.min(image.naturalWidth, image.naturalHeight) < minSide) throw new Error(`This photo is too small for Google (under ${minSide} pixels on one side).`);
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d"); if (!context) throw new Error("Could not prepare this photo.");
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare this photo.")), "image/jpeg", 0.88));
  } finally { URL.revokeObjectURL(url); }
}
