import { useRef, useCallback } from 'react';
import type { Operation } from '../components/ImageCard';

// ─── Pool size ────────────────────────────────────────────────────────────────
//
// navigator.hardwareConcurrency = số logical CPU cores (bao gồm hyperthreading).
// Ví dụ: máy 4 core / 8 thread → hardwareConcurrency = 8.
//
// Chiến lược: để lại 1 core cho main thread (UI), dùng phần còn lại cho workers.
// Tối thiểu 1 để tránh trường hợp hardwareConcurrency = 1 (mobile cũ).
// Nếu browser không hỗ trợ (undefined) → fallback về 3.
//
export function getPoolSize(): number {
  return Math.max(1, (navigator.hardwareConcurrency ?? 4) - 1);
}

// ─── Callbacks ────────────────────────────────────────────────────────────────

export interface PoolCallbacks {
  onQueued:  (id: string, position: number) => void; // task vào hàng chờ
  onStart:   (id: string) => void;                   // worker bắt đầu chạy
  onStatus:  (id: string, message: string) => void;  // worker gửi progress
  onDone:    (id: string, data: Uint8ClampedArray, w: number, h: number, op: Operation, ms: number) => void;
  onError:   (id: string) => void;
  onCancel:  (id: string) => void;                   // bị terminate hoặc remove khỏi queue
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useWorkerPool(callbacks: PoolCallbacks) {
  const poolSize = getPoolSize();

  // Tất cả mutable state dùng ref để tránh stale closure
  const cbRef      = useRef(callbacks);
  cbRef.current = callbacks; // luôn fresh, không cần deps

  const runningRef = useRef(new Map<string, { worker: Worker; startTime: number }>());
  const queueRef   = useRef<Array<{ id: string; operation: Operation; pixels: Uint8ClampedArray; width: number; height: number }>>([]);

  // startTaskRef dùng ref để worker callback có thể gọi đệ quy mà không bị stale
  const startTaskRef = useRef<(task: typeof queueRef.current[number]) => void>(null!);

  startTaskRef.current = (task) => {
    const { id, operation, pixels, width, height } = task;

    const worker = new Worker(
      new URL('../workers/imageWorker.ts', import.meta.url),
      { type: 'module' },
    );
    const startTime = Date.now();
    runningRef.current.set(id, { worker, startTime });

    console.log(
      `[Pool] ▶ Start: ${operation} id=${id}` +
      ` — slots ${runningRef.current.size}/${poolSize}` +
      ` — queue remaining: ${queueRef.current.length}`
    );
    cbRef.current.onStart(id);

    worker.onmessage = (e) => {
      const msg = e.data;

      if (msg.type === 'STATUS') {
        cbRef.current.onStatus(id, msg.message);
        return;
      }

      if (msg.type === 'DONE') {
        const ms = Date.now() - startTime;
        runningRef.current.delete(id);
        worker.terminate();

        console.log(`[Pool] ✔ Done: ${msg.operation} id=${id} — ${ms}ms — queue: ${queueRef.current.length}`);
        cbRef.current.onDone(id, msg.data, msg.width, msg.height, msg.operation, ms);

        // Slot freed → nhả task tiếp theo từ hàng chờ
        const next = queueRef.current.shift();
        if (next) startTaskRef.current(next);
      }
    };

    worker.onerror = (err) => {
      console.error(`[Pool] ✖ Error id=${id}:`, err.message);
      runningRef.current.delete(id);
      worker.terminate();
      cbRef.current.onError(id);
      const next = queueRef.current.shift();
      if (next) startTaskRef.current(next);
    };

    worker.postMessage({ type: 'PROCESS', id, operation, data: pixels, width, height });
  };

  // ── enqueue ──────────────────────────────────────────────────────────────
  // Nếu pool còn slot → chạy ngay. Nếu đầy → xếp vào hàng chờ.
  // Nếu task cùng id đã tồn tại (running hoặc queued) → huỷ cái cũ trước.

  const enqueue = useCallback((
    id: string, operation: Operation,
    pixels: Uint8ClampedArray, width: number, height: number,
  ) => {
    // Huỷ task cũ cùng id nếu đang running
    const existing = runningRef.current.get(id);
    if (existing) {
      existing.worker.terminate();
      runningRef.current.delete(id);
      console.log(`[Pool] Replaced running task id=${id}`);
    }
    // Xoá khỏi queue nếu đang chờ
    queueRef.current = queueRef.current.filter(t => t.id !== id);

    const task = { id, operation, pixels, width, height };

    if (runningRef.current.size < poolSize) {
      startTaskRef.current(task);
    } else {
      queueRef.current.push(task);
      const pos = queueRef.current.length;
      console.log(`[Pool] ⏳ Queued: ${operation} id=${id} — pos ${pos} (pool full: ${poolSize} workers)`);
      cbRef.current.onQueued(id, pos);
    }
  }, [poolSize]);

  // ── terminateOne ─────────────────────────────────────────────────────────
  // Huỷ một task — dù đang chạy hay đang chờ trong queue

  const terminateOne = useCallback((id: string) => {
    const entry = runningRef.current.get(id);
    if (entry) {
      entry.worker.terminate();
      runningRef.current.delete(id);
      cbRef.current.onCancel(id);
      // Slot freed → chạy task tiếp theo
      const next = queueRef.current.shift();
      if (next) {
        console.log(`[Pool] Slot freed after cancel — promoting queued: ${next.id}`);
        startTaskRef.current(next);
      }
      console.log(`[Pool] ✕ Cancelled running id=${id}`);
    } else {
      const idx = queueRef.current.findIndex(t => t.id === id);
      if (idx !== -1) {
        queueRef.current.splice(idx, 1);
        cbRef.current.onCancel(id);
        console.log(`[Pool] ✕ Removed from queue id=${id}`);
      }
    }
  }, []);

  // ── terminateAll ─────────────────────────────────────────────────────────

  const terminateAll = useCallback(() => {
    const runningIds = [...runningRef.current.keys()];
    const queuedIds  = queueRef.current.map(t => t.id);

    runningRef.current.forEach(({ worker }) => worker.terminate());
    runningRef.current.clear();
    queueRef.current = [];

    [...runningIds, ...queuedIds].forEach(id => cbRef.current.onCancel(id));
    console.log(`[Pool] ✕ Terminate all — ${runningIds.length} running, ${queuedIds.length} queued cleared`);
  }, []);

  return { enqueue, terminateOne, terminateAll, poolSize };
}
