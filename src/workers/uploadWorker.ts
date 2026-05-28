/* eslint-disable @typescript-eslint/no-explicit-any */
// Web Worker: heavy processing off main thread
self.onmessage = async (e: MessageEvent) => {
  const msg = e.data;
  if (msg.type === 'TERMINATE') {
    (self as any).postMessage({ type: 'TERMINATED', id: 'global' });
    (self as unknown as { close: () => void }).close();
    return;
  }
  if (msg.type === 'PROCESS_FILE') {
    const { file, id }: { file: File; id: string } = msg.payload;
    const startTime = performance.now();
    try {
      post('PROGRESS', { id, progress: 5, stage: 'Reading file...' });
      const buffer = await file.arrayBuffer();

      post('PROGRESS', { id, progress: 20, stage: 'Computing checksum...' });
      const checksum = await computeChecksum(new Uint8Array(buffer));

      post('PROGRESS', { id, progress: 40, stage: 'Splitting into chunks...' });
      const CHUNK_SIZE = 512 * 1024;
      const chunks = Math.ceil(buffer.byteLength / CHUNK_SIZE);
      await simulateChunkProcessing(chunks);

      post('PROGRESS', { id, progress: 65, stage: 'Extracting metadata...' });
      const metadata = extractMetadata(file);

      let thumbnail: string | undefined;
      if (file.type.startsWith('image/')) {
        post('PROGRESS', { id, progress: 80, stage: 'Generating thumbnail...' });
        thumbnail = await generateThumbnail(file);
      } else if (file.type.startsWith('video/')) {
        post('PROGRESS', { id, progress: 80, stage: 'Analyzing video...' });
        await delay(500);
      }

      post('PROGRESS', { id, progress: 90, stage: 'Uploading...' });
      await simulateUpload(file.size);
      post('PROGRESS', { id, progress: 100, stage: 'Complete!' });

      const duration = performance.now() - startTime;
      const result = { id, name: file.name, size: file.size, type: file.type, checksum, thumbnail, metadata, chunks };
      post('COMPLETE', { id, result, duration });
    } catch (err) {
      post('ERROR', { id, error: err instanceof Error ? err.message : 'Unknown error' });
    }
  }
};

function post(type: string, payload: object) {
  (self as any).postMessage({ type, ...payload });
}

function delay(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

async function computeChecksum(bytes: Uint8Array): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes.buffer as ArrayBuffer);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 16);
}

async function simulateChunkProcessing(chunks: number): Promise<void> {
  for (let i = 0; i < Math.min(chunks, 20); i++) {
    let x = 0;
    for (let j = 0; j < 50000; j++) x += Math.sqrt(j);
    if (i % 3 === 0) await delay(0);
  }
}

async function simulateUpload(fileSize: number): Promise<void> {
  const steps = 4;
  const ms = Math.min(300, fileSize / 50000);
  for (let i = 0; i < steps; i++) await delay(ms);
}

function extractMetadata(file: File): Record<string, string | number> {
  return {
    name: file.name, size: file.size, type: file.type,
    lastModified: file.lastModified,
    extension: file.name.split('.').pop() || 'unknown',
    sizeKB: Math.round(file.size / 1024),
    sizeMB: +(file.size / (1024 * 1024)).toFixed(2),
  };
}

async function generateThumbnail(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const blob = await fetch(url).then(r => r.blob());
    const bitmap = await createImageBitmap(blob, { resizeWidth: 120, resizeHeight: 90, resizeQuality: 'medium' });
    const canvas = new OffscreenCanvas(120, 90);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context');
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const outBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.7 });
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(outBlob);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
