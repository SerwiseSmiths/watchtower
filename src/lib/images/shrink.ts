/** nexus accepts JSON bodies up to 100 KB, so a photo straight from a phone is refused. */
const MAX_BASE64_LENGTH = 90_000;
const MAX_SIDE = 480; // nexus crops avatars to 400×400

/** Browser-only: re-encodes a picked image as a JPEG small enough to send to nexus as base64. */
export async function shrinkImage(file: File): Promise<{ base64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('This file could not be read as an image. Please use a JPG or PNG.');

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process this image.');
  ctx.fillStyle = '#FFFFFF'; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (base64.length <= MAX_BASE64_LENGTH) return { base64, mimeType: 'image/jpeg' };
  }
  throw new Error('This image is too large. Please choose a smaller one.');
}
