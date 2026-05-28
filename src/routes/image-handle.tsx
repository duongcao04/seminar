import { createFileRoute } from '@tanstack/react-router';
import { useRef, useState, useCallback } from 'react';
import { ImageCard, type Operation, type ImageItem, type PixelStore } from '../components/ImageCard';
import { useWorkerPool } from '../hooks/useWorkerPool';

export const Route = createFileRoute('/image-handle')({
  component: ImageHandlePage,
});

const uid = () => Math.random().toString(36).slice(2, 8);

function ImageHandlePage() {
  const [images, setImages] = useState<ImageItem[]>([]);

  const origPixels = useRef<PixelStore>(new Map());
  const currPixels = useRef<PixelStore>(new Map());

  // ── Patch helper ───────────────────────────────────────────────────────────

  const patchImage = useCallback((id: string, patch: Partial<ImageItem>) => {
    setImages(prev => prev.map(img => img.id === id ? { ...img, ...patch } : img));
  }, []);

  // ── Worker pool ────────────────────────────────────────────────────────────
  // Pool size = hardwareConcurrency - 1 (leave 1 core for UI thread)

  const pool = useWorkerPool({
    onQueued: (id, pos) =>
      patchImage(id, { status: 'queued', statusMsg: `In queue — position ${pos}` }),

    onStart: (id) =>
      patchImage(id, { status: 'processing', statusMsg: 'Running on worker…' }),

    onStatus: (id, message) =>
      patchImage(id, { statusMsg: message }),

    onDone: (id, data, w, h, op, ms) => {
      currPixels.current.set(id, { pixels: data, w, h });
      setImages(prev => prev.map(img => img.id !== id ? img : {
        ...img,
        status: 'done', activeOp: null, elapsedMs: ms,
        displayW: w, displayH: h,
        displayVersion: img.displayVersion + 1,
        statusMsg: `Done: ${op} — ${ms}ms`,
      }));
    },

    onError: (id) =>
      patchImage(id, { status: 'ready', activeOp: null, statusMsg: 'Error — try again' }),

    onCancel: (id) =>
      patchImage(id, { status: 'terminated', activeOp: null, statusMsg: '✕ Cancelled' }),
  });

  // ── Load file(s) ───────────────────────────────────────────────────────────

  const loadFile = useCallback((file: File) => {
    const id  = uid();
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const MAX_W = 560, MAX_H = 400;
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > MAX_W) { h = Math.floor(h * MAX_W / w); w = MAX_W; }
      if (h > MAX_H) { w = Math.floor(w * MAX_H / h); h = MAX_H; }

      const off = document.createElement('canvas');
      off.width = w; off.height = h;
      const ctx = off.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      const pixels = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);

      origPixels.current.set(id, { pixels: new Uint8ClampedArray(pixels), w, h });
      currPixels.current.set(id, { pixels, w, h });

      setImages(prev => [...prev, {
        id, name: file.name, displayW: w, displayH: h,
        status: 'ready', statusMsg: `Ready — ${w}×${h}px`,
        activeOp: null, elapsedMs: null, displayVersion: 1,
      }]);

      console.log(`[ImageHandle] Loaded "${file.name}" id=${id} ${w}×${h}px`);
      URL.revokeObjectURL(url);
    };

    img.src = url;
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    Array.from(e.target.files ?? []).forEach(loadFile);
    e.target.value = '';
  };

  // ── Process ────────────────────────────────────────────────────────────────

  const processImage = useCallback((id: string, operation: Operation) => {
    const orig = origPixels.current.get(id);
    if (!orig) return;
    patchImage(id, { activeOp: operation });
    // Copy pixels before sending — preserves origPixels for future resets
    pool.enqueue(id, operation, new Uint8ClampedArray(orig.pixels), orig.w, orig.h);
  }, [pool, patchImage]);

  // ── Reset ──────────────────────────────────────────────────────────────────

  const resetImage = useCallback((id: string) => {
    const orig = origPixels.current.get(id);
    if (!orig) return;
    currPixels.current.set(id, { pixels: new Uint8ClampedArray(orig.pixels), w: orig.w, h: orig.h });
    setImages(prev => prev.map(img => img.id !== id ? img : {
      ...img,
      status: 'ready', activeOp: null, elapsedMs: null,
      displayW: orig.w, displayH: orig.h,
      displayVersion: img.displayVersion + 1,
      statusMsg: `Reset to original — ${orig.w}×${orig.h}px`,
    }));
    console.log(`[ImageHandle] Reset id=${id}`);
  }, []);

  // ── Derived counts ─────────────────────────────────────────────────────────

  const processingCount = images.filter(i => i.status === 'processing').length;
  const queuedCount     = images.filter(i => i.status === 'queued').length;
  const doneCount       = images.filter(i => i.status === 'done').length;
  const cancelledCount  = images.filter(i => i.status === 'terminated').length;
  const activeCount     = processingCount + queuedCount;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div style={{
      minHeight: '100vh', background: '#020617', color: '#f1f5f9',
      fontFamily: "'IBM Plex Mono', 'Fira Code', monospace",
      display: 'flex', flexDirection: 'column',
    }}>

      {/* ── Header ── */}
      <header style={{
        borderBottom: '1px solid #1e293b', padding: '12px 24px',
        background: '#0a0f1e', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
      }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>🖼️ Image Handle</div>
          <div style={{ fontSize: 10, color: '#475569', letterSpacing: 1 }}>
            WORKER POOL · {pool.poolSize} CORES
          </div>
        </div>

        <label style={{
          marginLeft: 16,
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: '#1e3a5f', border: '1px solid #3b82f6', borderRadius: 8,
          padding: '8px 16px', cursor: 'pointer', fontSize: 12, color: '#93c5fd',
        }}>
          📁 Upload images
          <input type="file" accept="image/*" multiple onChange={handleUpload} style={{ display: 'none' }} />
        </label>

        {/* Terminate All — visible when anything is running or queued */}
        {activeCount > 0 && (
          <button onClick={pool.terminateAll} style={{
            background: '#7f1d1d', border: '1px solid #ef4444', borderRadius: 8,
            color: '#fca5a5', fontSize: 12, padding: '8px 16px',
            cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700,
            animation: 'pulse 1s ease-in-out infinite alternate',
          }}>
            ✕ Terminate All ({activeCount})
          </button>
        )}

        {images.length > 0 && (
          <div style={{ marginLeft: 'auto', fontSize: 11, color: '#475569', display: 'flex', gap: 12 }}>
            {processingCount > 0 && <span style={{ color: '#a78bfa' }}>⚙ {processingCount}/{pool.poolSize} running</span>}
            {queuedCount    > 0 && <span style={{ color: '#fbbf24' }}>⏳ {queuedCount} queued</span>}
            {doneCount      > 0 && <span style={{ color: '#4ade80' }}>✔ {doneCount} done</span>}
            {cancelledCount > 0 && <span style={{ color: '#f87171' }}>✕ {cancelledCount} cancelled</span>}
          </div>
        )}
      </header>

      {/* ── Grid ── */}
      <div style={{ flex: 1, padding: 20, overflowY: 'auto' }}>
        {images.length === 0 ? (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: 300, color: '#334155', fontSize: 13,
            flexDirection: 'column', gap: 8,
          }}>
            <div style={{ fontSize: 32 }}>🖼️</div>
            Upload images to get started
            <span style={{ fontSize: 11, color: '#1e293b' }}>
              Pool: {pool.poolSize} concurrent workers (based on your CPU)
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            {images.map(item => (
              <ImageCard
                key={item.id}
                item={item}
                currPixels={currPixels}
                onProcess={processImage}
                onTerminate={pool.terminateOne}
                onReset={resetImage}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Status bar ── */}
      <div style={{
        borderTop: '1px solid #1e293b', padding: '7px 20px',
        background: '#0a0f1e', display: 'flex', alignItems: 'center', gap: 10,
        fontSize: 11, minHeight: 34,
      }}>
        {activeCount > 0 && (
          <div style={{
            width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
            background: '#8b5cf6', animation: 'pulse 0.9s ease-in-out infinite alternate',
          }} />
        )}
        <span style={{ color: activeCount > 0 ? '#a78bfa' : '#475569' }}>
          {images.length === 0
            ? `Pool ready — ${pool.poolSize} worker slots (navigator.hardwareConcurrency = ${navigator.hardwareConcurrency ?? 'unknown'})`
            : `${processingCount}/${pool.poolSize} slots used — ${queuedCount} queued — ${doneCount} done — ${cancelledCount} cancelled`}
        </span>
      </div>

      <style>{`
        @keyframes spin  { to { transform: rotate(360deg) } }
        @keyframes pulse { from { opacity: 0.3 } to { opacity: 1 } }
        ::-webkit-scrollbar { width: 6px }
        ::-webkit-scrollbar-track { background: #0f172a }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px }
      `}</style>
    </div>
  );
}
