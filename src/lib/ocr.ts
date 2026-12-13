// Reads text from a receipt photo, entirely in the browser (Tesseract compiled to WebAssembly).
// Nothing is uploaded anywhere.

/** Shrinks big phone photos and boosts contrast, which makes OCR both faster and more accurate. */
async function prepareImage(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.filter = 'grayscale(1) contrast(1.4)';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export async function readReceiptText(
  file: File,
  onProgress: (fraction: number, status: string) => void,
): Promise<string> {
  onProgress(0, 'Getting the photo ready');
  const image = await prepareImage(file);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => onProgress(m.progress ?? 0, m.status),
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
