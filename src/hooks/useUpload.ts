import { useState, useCallback, useRef } from 'react';
import type { UploadFile, ProcessedFile } from '../types';
import type { DebugLog } from '../types';

let idCounter = 0;
const genId = () => `file-${++idCounter}-${Date.now()}`;

type LogFn = (
  level: DebugLog['level'],
  message: string,
  thread: DebugLog['thread'],
  data?: unknown,
  fileId?: string
) => void;

// ─── Main-thread processing (blocks UI) ────────────────────────────────────
async function processOnMainThread(
  file: File,
  id: string,
  onProgress: (p: number, stage: string) => void
): Promise<{ result: ProcessedFile; duration: number }> {
  const startTime = performance.now();

  onProgress(5, 'Reading file...');
  const buffer = await file.arrayBuffer();

  onProgress(20, 'Computing checksum...');
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const checksum = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .substring(0, 16);

  onProgress(40, 'Splitting into chunks...');
  const CHUNK_SIZE = 512 * 1024;
  const chunks = Math.ceil(buffer.byteLength / CHUNK_SIZE);
  // CPU-intensive blocking loop (demonstrates main-thread blocking)
  for (let i = 0; i < Math.min(chunks, 20); i++) {
    let x = 0;
    for (let j = 0; j < 50000; j++) x += Math.sqrt(j);
  }

  onProgress(65, 'Extracting metadata...');
  const metadata: Record<string, string | number> = {
    name: file.name, size: file.size, type: file.type,
    lastModified: file.lastModified,
    extension: file.name.split('.').pop() || 'unknown',
    sizeKB: Math.round(file.size / 1024),
    sizeMB: +(file.size / (1024 * 1024)).toFixed(2),
  };

  let thumbnail: string | undefined;
  if (file.type.startsWith('image/')) {
    onProgress(80, 'Generating thumbnail...');
    thumbnail = await generateThumbMain(file);
  } else {
    onProgress(80, 'Analyzing...');
    await new Promise(r => setTimeout(r, 400));
  }

  onProgress(90, 'Uploading...');
  const steps = 4;
  const delay = Math.min(300, file.size / 50000);
  for (let i = 0; i < steps; i++) await new Promise(r => setTimeout(r, delay));

  onProgress(100, 'Complete!');
  const duration = performance.now() - startTime;
  return { result: { id, name: file.name, size: file.size, type: file.type, checksum, thumbnail, metadata, chunks }, duration };
}

async function generateThumbMain(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 120; canvas.height = 90;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, 120, 90);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Thumb failed')); };
    img.src = url;
  });
}

// ─── Hook ───────────────────────────────────────────────────────────────────
export function useUpload(addLog: LogFn) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const workersRef = useRef<Map<string, Worker>>(new Map());

  const updateFile = useCallback((id: string, patch: Partial<UploadFile>) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, ...patch } : f));
  }, []);

  // ── Worker upload ──────────────────────────────────────────────────────────
  const uploadWithWorker = useCallback((file: File) => {
    const id = genId();
    addLog('worker', `[WORKER] Spawning new Worker for "${file.name}"`, 'main', null, id);

    const worker = new Worker(new URL('../workers/uploadWorker.ts', import.meta.url), { type: 'module' });
    workersRef.current.set(id, worker);

    const uploadFile: UploadFile = {
      id, file, status: 'processing', progress: 0, stage: 'Queued',
      mode: 'worker', startTime: Date.now(), workerRef: worker,
    };
    setFiles(prev => [...prev, uploadFile]);

    addLog('info', `[WORKER] postMessage PROCESS_FILE → worker thread`, 'main', { fileName: file.name, size: file.size }, id);

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'PROGRESS') {
        addLog('worker', `[WORKER←] PROGRESS ${msg.progress}% — ${msg.stage}`, 'worker', null, id);
        updateFile(id, { progress: msg.progress, stage: msg.stage });
      } else if (msg.type === 'COMPLETE') {
        addLog('success', `[WORKER←] COMPLETE in ${msg.duration.toFixed(0)}ms`, 'worker', msg.result, id);
        updateFile(id, { status: 'complete', progress: 100, result: msg.result, duration: msg.duration });
        worker.terminate();
        workersRef.current.delete(id);
        addLog('info', `[WORKER] Worker terminated after completion`, 'main', null, id);
      } else if (msg.type === 'ERROR') {
        addLog('error', `[WORKER←] ERROR: ${msg.error}`, 'worker', null, id);
        updateFile(id, { status: 'error', error: msg.error });
        worker.terminate();
        workersRef.current.delete(id);
      } else if (msg.type === 'TERMINATED') {
        addLog('warn', `[WORKER←] Worker acknowledged TERMINATE`, 'worker', null, id);
      }
    };

    worker.onerror = (err) => {
      addLog('error', `[WORKER] Runtime error: ${err.message}`, 'worker', null, id);
      updateFile(id, { status: 'error', error: err.message });
      workersRef.current.delete(id);
    };

    worker.postMessage({ type: 'PROCESS_FILE', payload: { file, id } });
    addLog('info', `[WORKER] Message dispatched, main thread is FREE`, 'main', null, id);
  }, [addLog, updateFile]);

  // ── Main-thread upload ─────────────────────────────────────────────────────
  const uploadOnMainThread = useCallback(async (file: File) => {
    const id = genId();
    addLog('warn', `[MAIN] Processing "${file.name}" on MAIN THREAD — UI may freeze!`, 'main', null, id);

    const uploadFile: UploadFile = {
      id, file, status: 'processing', progress: 0, stage: 'Queued',
      mode: 'main', startTime: Date.now(),
    };
    setFiles(prev => [...prev, uploadFile]);

    try {
      const { result, duration } = await processOnMainThread(
        file, id,
        (progress, stage) => {
          addLog('info', `[MAIN] Progress ${progress}% — ${stage}`, 'main', null, id);
          updateFile(id, { progress, stage });
        }
      );
      addLog('success', `[MAIN] Complete in ${duration.toFixed(0)}ms (BLOCKED main thread the whole time)`, 'main', result, id);
      updateFile(id, { status: 'complete', progress: 100, result, duration });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown';
      addLog('error', `[MAIN] Error: ${msg}`, 'main', null, id);
      updateFile(id, { status: 'error', error: msg });
    }
  }, [addLog, updateFile]);

  // ── Terminate a specific worker ────────────────────────────────────────────
  const terminateWorker = useCallback((id: string) => {
    const worker = workersRef.current.get(id);
    if (worker) {
      addLog('warn', `[TERMINATE] Force-terminating worker for file ${id}`, 'main', null, id);
      worker.postMessage({ type: 'TERMINATE' });
      setTimeout(() => {
        worker.terminate();
        workersRef.current.delete(id);
        addLog('warn', `[TERMINATE] Worker.terminate() called — thread killed`, 'main', null, id);
      }, 200);
      updateFile(id, { status: 'terminated', stage: 'Terminated by user' });
    }
  }, [addLog, updateFile]);

  // ── Terminate ALL workers ──────────────────────────────────────────────────
  const terminateAll = useCallback(() => {
    addLog('warn', `[TERMINATE ALL] Killing ${workersRef.current.size} active workers`, 'main');
    workersRef.current.forEach((worker, id) => {
      worker.terminate();
      updateFile(id, { status: 'terminated', stage: 'Terminated' });
    });
    workersRef.current.clear();
  }, [addLog, updateFile]);

  const removeFile = useCallback((id: string) => {
    const worker = workersRef.current.get(id);
    if (worker) { worker.terminate(); workersRef.current.delete(id); }
    setFiles(prev => prev.filter(f => f.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    workersRef.current.forEach(w => w.terminate());
    workersRef.current.clear();
    setFiles([]);
  }, []);

  return { files, uploadWithWorker, uploadOnMainThread, terminateWorker, terminateAll, removeFile, clearAll };
}
