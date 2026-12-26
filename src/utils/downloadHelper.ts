/**
 * Safely triggers a browser file download for an image URL or data URL
 * without using window.open (which is restricted inside iframes).
 */
export async function downloadImageFile(src: string, filenameBase: string): Promise<void> {
  if (!src || typeof document === 'undefined') return;
  const safeName =
    filenameBase
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09ff_-]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'coc86-family-photo';
  const filename = safeName.endsWith('.jpg') || safeName.endsWith('.png') || safeName.endsWith('.webp')
    ? safeName
    : `${safeName}.jpg`;

  try {
    const res = await fetch(src);
    if (!res.ok) throw new Error('fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  } catch {
    const link = document.createElement('a');
    link.href = src;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}
